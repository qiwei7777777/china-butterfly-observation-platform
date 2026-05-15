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

export async function buildFirstBatchDataset(options?: { strict?: boolean }) {
  const strict = options?.strict ?? false;
  ensureDataDirs();

  const startedAt = new Date().toISOString();
  const errorSummary: string[] = [];
  const generatedFiles: string[] = [];

  let criticalError: Error | null = null;

  const regions = await buildRegions();
  generatedFiles.push(regions.file);

  const occurrence = await fetchGbifOccurrenceRaw({ strict });
  generatedFiles.push(occurrence.file);

  const gbif = await fetchGbifSpeciesRaw({ strict });
  generatedFiles.push(gbif.file);

  const col = await fetchColTaxaRaw({ strict });
  generatedFiles.push(col.file);

  const taxaNormalized = await normalizeTaxa({ strict });
  generatedFiles.push(...taxaNormalized.generatedFiles);

  const distributionNormalized = await normalizeDistribution({ strict });
  generatedFiles.push(...distributionNormalized.generatedFiles);

  const csvStats = validateGeneratedCsv(strict);

  if (taxaNormalized.acceptedSpeciesCount < 100 || taxaNormalized.acceptedSpeciesCount > 300) {
    const message = `accepted species 数量不在 100~300 范围：${taxaNormalized.acceptedSpeciesCount}`;
    errorSummary.push(message);
    if (strict) {
      criticalError = new Error(message);
    }
  }

  if (taxaNormalized.familyCount < 5) {
    const message = `蝶科数量不足 5：${taxaNormalized.familyCount}`;
    errorSummary.push(message);
    if (strict) {
      criticalError = new Error(message);
    }
  }

  if (taxaNormalized.genusCount < 20 || taxaNormalized.genusCount > 50) {
    const message = `属数量不在 20~50 范围：${taxaNormalized.genusCount}`;
    errorSummary.push(message);
    if (strict) {
      criticalError = new Error(message);
    }
  }

  const report = {
    startedAt,
    endedAt: new Date().toISOString(),
    strict,
    dataSources: ["Catalogue of Life API", "GBIF Species API", "GBIF Occurrence API"],
    stage: "数据库原型数据建设阶段-第一批",
    summary: {
      regions: csvStats.regionsRows,
      taxa: csvStats.taxaRows,
      acceptedSpecies: taxaNormalized.acceptedSpeciesCount,
      synonyms: taxaNormalized.synonymCount,
      vernacularNames: csvStats.vernacularRows,
      distribution: csvStats.distributionRows,
      familyCount: taxaNormalized.familyCount,
      genusCount: taxaNormalized.genusCount,
      mappedProvinceCount: distributionNormalized.mappedProvinceCount
    },
    fetchStats: {
      gbifOccurrence: {
        count: occurrence.count,
        failed: occurrence.failed,
        familySummary: occurrence.familySummary
      },
      gbifSpecies: {
        count: gbif.count,
        acceptedCount: gbif.acceptedCount,
        synonymCount: gbif.synonymCount,
        failed: gbif.failed,
        selectedGenera: gbif.selectedGenera
      },
      colTaxa: {
        count: col.count,
        queried: col.queried,
        failed: col.failed
      }
    },
    quality: {
      taxaValidationErrors: taxaNormalized.validationErrorCount,
      distributionValidationErrors: distributionNormalized.validationErrorCount,
      droppedDistributionRows: distributionNormalized.droppedCount,
      strictMode: strict
    },
    generatedFiles: uniquePaths([
      ...generatedFiles,
      "data/generated/regions.csv",
      "data/generated/taxa.csv",
      "data/generated/vernacular_names.csv",
      "data/generated/distribution.csv"
    ]),
    errorSummary
  };

  writeJson("data/reports/build-report.json", report);
  console.log("[build-first-batch-dataset] 完成，报告已输出 data/reports/build-report.json");
  console.log(JSON.stringify(report.summary, null, 2));

  if (criticalError) {
    throw criticalError;
  }

  return report;
}

function validateGeneratedCsv(strict: boolean) {
  const csvs = [
    { file: "data/generated/regions.csv", headers: REQUIRED_HEADERS.regions, key: "regionsRows" as const },
    { file: "data/generated/taxa.csv", headers: REQUIRED_HEADERS.taxa, key: "taxaRows" as const },
    { file: "data/generated/vernacular_names.csv", headers: REQUIRED_HEADERS.vernacular, key: "vernacularRows" as const },
    { file: "data/generated/distribution.csv", headers: REQUIRED_HEADERS.distribution, key: "distributionRows" as const }
  ];

  const stats = {
    regionsRows: 0,
    taxaRows: 0,
    vernacularRows: 0,
    distributionRows: 0
  };

  for (const item of csvs) {
    const absolute = path.resolve(process.cwd(), item.file);
    if (!fs.existsSync(absolute)) {
      throw new Error(`缺少生成文件: ${item.file}`);
    }

    const rows = parseCsv(item.file);
    ensureHeaders(rows, item.headers);

    if (rows.length === 0 && strict) {
      throw new Error(`生成文件为空: ${item.file}`);
    }

    stats[item.key] = rows.length;
  }

  return stats;
}

function uniquePaths(paths: string[]) {
  return Array.from(new Set(paths));
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await buildFirstBatchDataset({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
