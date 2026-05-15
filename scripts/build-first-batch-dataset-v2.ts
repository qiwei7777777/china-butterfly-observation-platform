import fs from "node:fs";
import path from "node:path";

import { fetchGbifOccurrenceRaw } from "./fetch-gbif-occurrence";
import { fetchGbifSpeciesRaw } from "./fetch-gbif-species";
import { fetchColTaxaRaw } from "./fetch-col-taxa";
import { normalizeTaxa } from "./normalize-taxa";
import { normalizeDistribution } from "./normalize-distribution";
import { buildRegions } from "./build-regions";
import { ensureDataDirs, isDirectRun, parseBuildOptions, writeJson } from "./dataset-utils";
import { ensureHeaders, parseCsv } from "./csv";

const REQUIRED_HEADERS = {
  regions: ["regionName", "regionCode", "regionLevel", "parentRegionName"],
  taxa: ["scientificName", "canonicalName", "chineseName", "authorship", "taxonRank", "taxonomicStatus", "family", "genus", "source"],
  vernacular: ["scientificName", "languageCode", "vernacularName", "isPreferred", "source"],
  distribution: ["scientificName", "regionName", "distributionStatus", "source", "notes"]
};

export async function buildFirstBatchDatasetV2(options?: { strict?: boolean }) {
  const strict = options?.strict ?? false;
  ensureDataDirs();

  const baseline = readCurrentBaseline();
  const startedAt = new Date().toISOString();
  const generatedFiles: string[] = [];

  const regions = await buildRegions();
  generatedFiles.push(regions.file);

  const occurrence = await fetchGbifOccurrenceRaw({ strict, maxPerFamily: 1800 });
  generatedFiles.push(occurrence.file);

  const gbif = await fetchGbifSpeciesRaw({
    strict,
    maxAcceptedSpecies: 650,
    minAcceptedSpecies: 500,
    maxGenera: 160,
    minOccurrenceCount: 2
  });
  generatedFiles.push(gbif.file);

  const col = await fetchColTaxaRaw({ strict, maxQueries: 650 });
  generatedFiles.push(col.file);

  const taxaNormalized = await normalizeTaxa({
    strict,
    minAcceptedSpecies: 500,
    maxAcceptedSpecies: 650,
    maxSynonymRows: 420,
    minOccurrenceCount: 2
  });
  generatedFiles.push(...taxaNormalized.generatedFiles);

  const distributionNormalized = await normalizeDistribution({ strict });
  generatedFiles.push(...distributionNormalized.generatedFiles);

  const csvStats = validateGeneratedCsv();
  const reviewCounts = readReviewCounts();

  const report = {
    startedAt,
    endedAt: new Date().toISOString(),
    strict,
    stage: "第一批数据清洗增强 V2",
    dataSources: ["Catalogue of Life API", "GBIF Species API", "GBIF Occurrence API"],
    baseline,
    summary: {
      regions: csvStats.regionsRows,
      taxa: csvStats.taxaRows,
      acceptedSpecies: taxaNormalized.acceptedSpeciesCount,
      synonyms: taxaNormalized.synonymCount,
      vernacularNames: csvStats.vernacularRows,
      distribution: csvStats.distributionRows,
      familyCount: taxaNormalized.familyCount,
      genusCount: taxaNormalized.genusCount,
      mappedProvinceCount: distributionNormalized.mappedProvinceCount,
      chineseNameGapCount: reviewCounts.chineseNameGapCount,
      taxaReviewNeededCount: reviewCounts.taxaReviewNeededCount,
      nonChinaTaxaCandidateCount: reviewCounts.nonChinaTaxaCandidateCount,
      unmatchedDistributionTaxaCount: reviewCounts.unmatchedDistributionTaxaCount,
      unmappedRegionAliasCount: reviewCounts.unmappedRegionAliasCount,
      outsideChinaDistributionCount: reviewCounts.outsideChinaDistributionCount
    },
    comparison: {
      acceptedSpecies: {
        from: baseline.acceptedSpecies,
        to: taxaNormalized.acceptedSpeciesCount,
        delta: taxaNormalized.acceptedSpeciesCount - baseline.acceptedSpecies
      },
      distribution: {
        from: baseline.distribution,
        to: distributionNormalized.distributionCount,
        delta: distributionNormalized.distributionCount - baseline.distribution
      },
      droppedDistributionRows: {
        from: baseline.droppedDistributionRows,
        to: distributionNormalized.droppedCount,
        delta: distributionNormalized.droppedCount - baseline.droppedDistributionRows
      },
      mappedProvinceCount: {
        from: baseline.mappedProvinceCount,
        to: distributionNormalized.mappedProvinceCount,
        delta: distributionNormalized.mappedProvinceCount - baseline.mappedProvinceCount
      }
    },
    resolvedIssues: [
      "accepted species 不再固定截断 200 条，改为按中国 occurrence 支撑扩容",
      "CoL 仅保留精确学名命中，减少误引入明显非中国种",
      "distribution 改为 canonicalName + synonym -> accepted 多级匹配",
      "地区别名集中配置，香港/澳门/自治区英文别名可映射到省级行政区",
      "outside-china 与中国境内映射失败已拆分为独立报告"
    ],
    stillNeedsReview: [
      "低 occurrence 支撑或仅单省命中的 accepted species 仍需人工复核",
      "中文名仍主要依赖 GBIF/CoL，缺口较大，需要后续补录流程",
      "outside-china stateProvince 记录需要结合原始标本和坐标进一步清洗"
    ],
    fetchStats: {
      gbifOccurrence: occurrence,
      gbifSpecies: gbif,
      colTaxa: col
    },
    quality: {
      taxaValidationErrors: taxaNormalized.validationErrorCount,
      distributionValidationErrors: distributionNormalized.validationErrorCount,
      droppedDistributionRows: distributionNormalized.droppedCount
    },
    generatedFiles: Array.from(new Set(generatedFiles))
  };

  writeJson("data/reports/build-report-v2.json", report);
  console.log("[build-first-batch-dataset-v2] 完成，报告已输出 data/reports/build-report-v2.json");
  console.log(JSON.stringify(report.comparison, null, 2));

  return report;
}

function validateGeneratedCsv() {
  const csvs = [
    { file: "data/generated/regions.csv", headers: REQUIRED_HEADERS.regions, key: "regionsRows" as const },
    { file: "data/generated/taxa.csv", headers: REQUIRED_HEADERS.taxa, key: "taxaRows" as const },
    { file: "data/generated/vernacular_names.csv", headers: REQUIRED_HEADERS.vernacular, key: "vernacularRows" as const },
    { file: "data/generated/distribution.csv", headers: REQUIRED_HEADERS.distribution, key: "distributionRows" as const }
  ];

  const stats = { regionsRows: 0, taxaRows: 0, vernacularRows: 0, distributionRows: 0 };
  for (const item of csvs) {
    const absolute = path.resolve(process.cwd(), item.file);
    if (!fs.existsSync(absolute)) {
      throw new Error(`缺少生成文件: ${item.file}`);
    }
    const rows = parseCsv(item.file);
    ensureHeaders(rows, item.headers);
    stats[item.key] = rows.length;
  }
  return stats;
}

function readCurrentBaseline() {
  const taxa = safeCsv("data/generated/taxa.csv");
  const distribution = safeCsv("data/generated/distribution.csv");
  const buildReport = safeJson("data/reports/build-report.json");

  return {
    acceptedSpecies: taxa.filter((row) => row.taxonomicStatus === "accepted").length,
    distribution: distribution.length,
    mappedProvinceCount: new Set(distribution.map((row) => row.regionName)).size,
    droppedDistributionRows: Number(buildReport?.quality?.droppedDistributionRows ?? 3564)
  };
}

function readReviewCounts() {
  return {
    chineseNameGapCount: Number(safeJson("data/reports/chinese_name_gaps.json")?.count ?? 0),
    taxaReviewNeededCount: Number(safeJson("data/reports/taxa_review_needed.json")?.count ?? 0),
    nonChinaTaxaCandidateCount: Number(safeJson("data/reports/non_china_taxa_candidates.json")?.count ?? 0),
    unmatchedDistributionTaxaCount: Number(safeJson("data/reports/unmatched_distribution_taxa.json")?.count ?? 0),
    unmappedRegionAliasCount: Number(safeJson("data/reports/unmapped_region_aliases.json")?.count ?? 0),
    outsideChinaDistributionCount: Number(safeJson("data/reports/outside_china_distribution_rows.json")?.count ?? 0)
  };
}

function safeCsv(filePath: string) {
  try {
    return parseCsv(filePath);
  } catch {
    return [] as Array<Record<string, string>>;
  }
}

function safeJson(filePath: string) {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), filePath), "utf8")) as Record<string, any>;
  } catch {
    return null;
  }
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await buildFirstBatchDatasetV2({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
