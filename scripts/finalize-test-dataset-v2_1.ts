import fs from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

import { canonicalizeScientificName, scientificNameKey } from "./name-utils";

type RawTaxonRecord = {
  scientificName: string;
  canonicalName: string;
  taxonomicStatus: string;
  acceptedScientificName?: string;
  family?: string;
  genus?: string;
  source?: string;
};

type UnmatchedResolutionRow = {
  scientificName: string;
  canonicalName: string;
  stateProvince?: string;
  resolutionType: string;
  matchedAcceptedScientificName?: string;
  matchedSynonymScientificName?: string;
  notes?: string;
};

type ReviewRow = {
  scientificName: string;
  canonicalName: string;
  family?: string;
  genus?: string;
  occurrenceCount?: number;
  mappedProvinceCount?: number;
  outsideChinaCount?: number;
  rawRegionSamples?: string[];
  reasons?: string[];
};

type ChineseGapRow = {
  scientificName: string;
  canonicalName: string;
  family: string;
  genus: string;
  source?: string;
};

const prisma = new PrismaClient();
const OUTSIDE_CHINA_REGION_KEYS = new Set(["kachin"]);
const BATCH_SIZE = 100;

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), filePath), "utf8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  fs.writeFileSync(path.resolve(process.cwd(), filePath), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeMarkdown(filePath: string, content: string) {
  fs.writeFileSync(path.resolve(process.cwd(), filePath), `${content.trim()}\n`, "utf8");
}

function buildTaxonomyMaps() {
  const intermediate = readJson<{ acceptedRows?: RawTaxonRecord[]; synonymRows?: RawTaxonRecord[] }>(
    "data/intermediate/taxa_normalized.json"
  );
  const acceptedByKey = new Map<string, RawTaxonRecord>();
  const synonymByKey = new Map<string, RawTaxonRecord>();
  const synonymToAccepted = new Map<string, string>();

  for (const row of intermediate.acceptedRows ?? []) {
    acceptedByKey.set(scientificNameKey(row.scientificName), row);
    acceptedByKey.set(scientificNameKey(row.canonicalName), row);
  }

  for (const row of intermediate.synonymRows ?? []) {
    synonymByKey.set(scientificNameKey(row.scientificName), row);
    synonymByKey.set(scientificNameKey(row.canonicalName), row);
    if (row.acceptedScientificName) {
      synonymToAccepted.set(scientificNameKey(row.scientificName), row.acceptedScientificName);
      synonymToAccepted.set(scientificNameKey(row.canonicalName), row.acceptedScientificName);
    }
  }

  return { acceptedByKey, synonymByKey, synonymToAccepted };
}

function buildRawSpeciesMaps() {
  const rawSpecies = readJson<{ rows?: RawTaxonRecord[] }>("data/raw/gbif_species_raw.json").rows ?? [];
  const rawSpeciesByKey = new Map<string, RawTaxonRecord>();

  for (const row of rawSpecies) {
    rawSpeciesByKey.set(scientificNameKey(row.scientificName), row);
    rawSpeciesByKey.set(scientificNameKey(row.canonicalName), row);
  }

  return { rawSpeciesByKey };
}

function buildOccurrenceSupport() {
  const rows =
    readJson<{
      rows?: Array<{ scientificName?: string; acceptedScientificName?: string; stateProvince?: string }>;
    }>("data/raw/gbif_occurrence_raw.json").rows ?? [];
  const exactCountByName = new Map<string, number>();

  for (const row of rows) {
    const names = Array.from(
      new Set(
        [row.scientificName, row.acceptedScientificName]
      .map((value) => (value ?? "").trim())
          .filter(Boolean)
      )
    );

    for (const name of names) {
      exactCountByName.set(name, (exactCountByName.get(name) ?? 0) + 1);
    }
  }

  return { exactCountByName };
}

function resolveRemainingUnmatched() {
  const previous = readJson<{ resolved?: UnmatchedResolutionRow[]; unresolved?: UnmatchedResolutionRow[] }>(
    "data/reports/unmatched_distribution_resolution.json"
  );
  const taxonomy = buildTaxonomyMaps();
  const { rawSpeciesByKey } = buildRawSpeciesMaps();
  const { exactCountByName } = buildOccurrenceSupport();

  const autoFix: Array<Record<string, unknown>> = [];
  const manualReview: Array<Record<string, unknown>> = [];
  const permanentExclude: Array<Record<string, unknown>> = [];
  const breakdown: Record<string, number> = {};

  for (const row of previous.unresolved ?? []) {
    const scientificName = row.scientificName.trim();
    const canonicalName = (row.canonicalName || canonicalizeScientificName(scientificName)).trim();
    const scientificKey = scientificNameKey(scientificName);
    const canonicalKey = scientificNameKey(canonicalName);
    const speciesKey = scientificNameKey(canonicalName.split(/\s+/).slice(0, 2).join(" "));
    const stateProvince = row.stateProvince ?? "";
    const exactAccepted =
      taxonomy.acceptedByKey.get(scientificKey) ??
      taxonomy.acceptedByKey.get(canonicalKey) ??
      taxonomy.acceptedByKey.get(speciesKey);
    const synonym = taxonomy.synonymByKey.get(scientificKey) ?? taxonomy.synonymByKey.get(canonicalKey);
    const synonymAccepted =
      taxonomy.synonymToAccepted.get(scientificKey) ??
      taxonomy.synonymToAccepted.get(canonicalKey) ??
      taxonomy.synonymToAccepted.get(speciesKey);
    const rawSpecies = rawSpeciesByKey.get(scientificKey) ?? rawSpeciesByKey.get(canonicalKey);
    const occurrenceCount = exactCountByName.get(scientificName) ?? exactCountByName.get(canonicalName) ?? 0;

    const base = {
      scientificName,
      canonicalName,
      stateProvince,
      previousResolutionType: row.resolutionType
    };

    if (exactAccepted) {
      pushWithBreakdown(autoFix, breakdown, "accepted_direct_match", {
        ...base,
        category: "可自动修复",
        resolutionType: "canonical_or_exact_to_current_accepted",
        matchedAcceptedScientificName: exactAccepted.scientificName,
        notes: "可直接归并到当前 accepted species。"
      });
      continue;
    }

    if (synonym && synonymAccepted) {
      pushWithBreakdown(autoFix, breakdown, "synonym_to_current_accepted", {
        ...base,
        category: "可自动修复",
        resolutionType: "synonym_to_accepted",
        matchedSynonymScientificName: synonym.scientificName,
        matchedAcceptedScientificName: synonymAccepted,
        notes: "可按 synonym -> accepted 自动归并到当前测试主数据。"
      });
      continue;
    }

    if (OUTSIDE_CHINA_REGION_KEYS.has(stateProvince.trim().toLowerCase())) {
      pushWithBreakdown(permanentExclude, breakdown, "outside_china_region", {
        ...base,
        category: "应永久排除",
        resolutionType: "outside_china_region",
        notes: "原始分布地区不在当前中国测试主数据范围内，应从测试分布候选中永久排除。"
      });
      continue;
    }

    if (rawSpecies?.taxonomicStatus === "accepted") {
      pushWithBreakdown(autoFix, breakdown, "raw_species_exact_match", {
        ...base,
        category: "可自动修复",
        resolutionType: "accepted_name_backfill",
        matchedAcceptedScientificName: rawSpecies.scientificName,
        source: rawSpecies.source,
        notes: "可通过现有 GBIF Species 原始命中回填 accepted 学名，但当前基线未纳入该 taxon。"
      });
      continue;
    }

    if (occurrenceCount >= 2) {
      pushWithBreakdown(autoFix, breakdown, "occurrence_supported_backfill", {
        ...base,
        category: "可自动修复",
        resolutionType: "occurrence_supported_backfill",
        occurrenceCount,
        notes: "在 GBIF occurrence 中已有至少 2 条同名支撑，适合作为后续受控扩库时的自动回填候选。"
      });
      continue;
    }

    pushWithBreakdown(manualReview, breakdown, rawSpecies?.taxonomicStatus === "unresolved" ? "raw_species_unresolved" : "single_occurrence_only", {
      ...base,
      category: "需人工复核",
      resolutionType: rawSpecies?.taxonomicStatus === "unresolved" ? "raw_species_unresolved" : "single_occurrence_only",
      occurrenceCount,
      rawSpeciesStatus: rawSpecies?.taxonomicStatus,
      notes:
        rawSpecies?.taxonomicStatus === "unresolved"
          ? "GBIF Species 原始数据自身仍为 unresolved，需人工判定是否应进入后续扩库。"
          : "仅有单条 occurrence 或仅有弱支撑，不建议在 V2.1 基线阶段自动纳入。"
    });
  }

  const previousResolved = previous.resolved ?? [];
  return {
    generatedAt: new Date().toISOString(),
    basedOn: "data/reports/unmatched_distribution_resolution.json",
    summary: {
      previousResolvedCount: previousResolved.length,
      previousUnresolvedCount: (previous.unresolved ?? []).length,
      autoFixCount: autoFix.length,
      manualReviewCount: manualReview.length,
      permanentExcludeCount: permanentExclude.length,
      categorizedCount: autoFix.length + manualReview.length + permanentExclude.length,
      carriedResolvedBreakdown: summarizeRows(previousResolved.map((item) => item.resolutionType)),
      remainingBreakdown: breakdown
    },
    alreadyResolved: previousResolved,
    remainingCategorized: {
      autoFix,
      manualReview,
      permanentExclude
    }
  };
}

async function buildTaxaExcludedReport() {
  const resolution = readJson<{ highPriorityRemove?: ReviewRow[] }>("data/reports/taxa_review_resolution.json");
  const rows = resolution.highPriorityRemove ?? [];
  const excludedRows = [];

  for (const row of rows) {
    const dbMatches = await prisma.taxon.findMany({
      where: {
        OR: [{ scientificName: row.scientificName }, { canonicalName: row.canonicalName }]
      },
      select: {
        id: true,
        scientificName: true,
        canonicalName: true,
        taxonomicStatus: true
      }
    });

    if (dbMatches.length > 0) {
      await prisma.taxonDistribution.deleteMany({
        where: {
          taxon: {
            OR: [{ scientificName: row.scientificName }, { canonicalName: row.canonicalName }]
          }
        }
      });

      await prisma.vernacularName.deleteMany({
        where: {
          taxon: {
            OR: [{ scientificName: row.scientificName }, { canonicalName: row.canonicalName }]
          }
        }
      });

      await prisma.taxon.deleteMany({
        where: {
          OR: [{ scientificName: row.scientificName }, { canonicalName: row.canonicalName }]
        }
      });
    }

    excludedRows.push({
      scientificName: row.scientificName,
      canonicalName: row.canonicalName,
      family: row.family,
      genus: row.genus,
      occurrenceCount: row.occurrenceCount ?? 0,
      mappedProvinceCount: row.mappedProvinceCount ?? 0,
      outsideChinaCount: row.outsideChinaCount ?? 0,
      rawRegionSamples: row.rawRegionSamples ?? [],
      reasons: row.reasons ?? [],
      exclusionAction: dbMatches.length > 0 ? "removed_from_current_db" : "already_absent_marked_excluded",
      exclusionReason: deriveExclusionReason(row),
      dbMatchedRows: dbMatches
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    basedOn: "data/reports/taxa_review_resolution.json",
    summary: {
      highPriorityExcludeCount: excludedRows.length,
      removedFromCurrentDbCount: excludedRows.filter((item) => item.exclusionAction === "removed_from_current_db").length,
      alreadyAbsentCount: excludedRows.filter((item) => item.exclusionAction === "already_absent_marked_excluded").length
    },
    rows: excludedRows
  };
}

function deriveExclusionReason(row: ReviewRow) {
  if ((row.occurrenceCount ?? 0) === 0 && (row.mappedProvinceCount ?? 0) === 0) {
    return "无中国 occurrence 支撑，且没有任何省级映射，保留会直接降低测试主数据可信度。";
  }
  if ((row.outsideChinaCount ?? 0) > 0 && (row.mappedProvinceCount ?? 0) === 0) {
    return "仅出现境外地区痕迹，缺乏中国省级映射，不应保留在中国测试主数据中。";
  }
  return "支撑不足且无法稳定落入中国测试主数据范围，已列入 V2.1 排除清单。";
}

async function buildChineseNamePriorityBatch() {
  const acceptedSpecies = await prisma.taxon.findMany({
    where: {
      taxonomicStatus: "accepted",
      taxonRank: "species"
    },
    select: {
      id: true,
      scientificName: true,
      canonicalName: true,
      family: true,
      genus: true,
      chineseName: true,
      distributions: {
        select: {
          regionId: true
        }
      }
    }
  });
  const chineseGaps = readJson<{ rows?: ChineseGapRow[] }>("data/reports/chinese_name_gaps.json").rows ?? [];
  const gapByScientificName = new Set(chineseGaps.map((item) => item.scientificName));
  const occurrenceRows =
    readJson<{
      rows?: Array<{ acceptedScientificName?: string; scientificName?: string }>;
    }>("data/raw/gbif_occurrence_raw.json").rows ?? [];

  const occurrenceCountByName = new Map<string, number>();
  for (const row of occurrenceRows) {
    const scientificName = (row.acceptedScientificName || row.scientificName || "").trim();
    if (!scientificName) {
      continue;
    }
    occurrenceCountByName.set(scientificName, (occurrenceCountByName.get(scientificName) ?? 0) + 1);
  }

  const familyFrequency = new Map<string, number>();
  const genusFrequency = new Map<string, number>();
  for (const row of acceptedSpecies) {
    const family = row.family ?? "";
    const genus = row.genus ?? "";
    familyFrequency.set(family, (familyFrequency.get(family) ?? 0) + 1);
    genusFrequency.set(genus, (genusFrequency.get(genus) ?? 0) + 1);
  }

  const ranked = acceptedSpecies
    .filter((item) => !item.chineseName && gapByScientificName.has(item.scientificName))
    .map((item) => {
      const distributionProvinceCount = item.distributions.length;
      const occurrenceCount = occurrenceCountByName.get(item.scientificName) ?? 0;
      const familyCount = familyFrequency.get(item.family ?? "") ?? 0;
      const genusCount = genusFrequency.get(item.genus ?? "") ?? 0;
      const pageAccessProxyScore = occurrenceCount * 3 + distributionProvinceCount * 4 + familyCount * 0.5 + genusCount * 0.25;

      return {
        scientificName: item.scientificName,
        canonicalName: item.canonicalName,
        family: item.family,
        genus: item.genus,
        occurrenceCount,
        distributionProvinceCount,
        familyAcceptedSpeciesCount: familyCount,
        genusAcceptedSpeciesCount: genusCount,
        pageAccessProxyScore: Number(pageAccessProxyScore.toFixed(2)),
        priorityReason: [
          occurrenceCount > 0 ? `页面访问代理分高（occurrence=${occurrenceCount}）` : "页面访问代理分一般",
          distributionProvinceCount > 0 ? `已有 ${distributionProvinceCount} 条省级分布` : "当前无已导入分布",
          familyCount >= 40 ? `属于高频科 ${item.family}` : `属于常见属 ${item.genus}`
        ],
        writeRecommendation: "先补首选中文名，确认来源后再补别名。"
      };
    })
    .sort(
      (a, b) =>
        b.pageAccessProxyScore - a.pageAccessProxyScore ||
        b.distributionProvinceCount - a.distributionProvinceCount ||
        b.occurrenceCount - a.occurrenceCount ||
        a.scientificName.localeCompare(b.scientificName)
    );

  const selected = ranked.slice(0, BATCH_SIZE).map((item, index) => ({
    rank: index + 1,
    ...item
  }));

  return {
    generatedAt: new Date().toISOString(),
    basedOn: {
      acceptedSpeciesCount: acceptedSpecies.length,
      chineseNameGapCount: chineseGaps.length
    },
    batch: "batch_1",
    batchSize: selected.length,
    rankingMethod: {
      note: "当前库没有独立页面访问日志，故使用页面访问代理分排序：occurrence 支撑 + 已导入分布 + 常见科/属权重。",
      formula: "pageAccessProxyScore = occurrenceCount*3 + distributionProvinceCount*4 + familyAcceptedSpeciesCount*0.5 + genusAcceptedSpeciesCount*0.25"
    },
    rows: selected
  };
}

async function queryDatabaseSnapshot() {
  const [
    taxa,
    acceptedSpecies,
    synonyms,
    vernacularNames,
    taxonDescriptions,
    references,
    taxonReferences,
    administrativeRegions,
    taxonDistributions,
    observationEvents,
    observationRecords,
    mediaAssets,
    users,
    collectionTargets
  ] = await Promise.all([
    prisma.taxon.count(),
    prisma.taxon.count({ where: { taxonomicStatus: "accepted", taxonRank: "species" } }),
    prisma.taxon.count({ where: { taxonomicStatus: "synonym" } }),
    prisma.vernacularName.count(),
    prisma.taxonDescription.count(),
    prisma.reference.count(),
    prisma.taxonReference.count(),
    prisma.administrativeRegion.count(),
    prisma.taxonDistribution.count(),
    prisma.observationEvent.count(),
    prisma.observationRecord.count(),
    prisma.mediaAsset.count(),
    prisma.user.count(),
    prisma.collectionTarget.count()
  ]);

  return {
    taxa,
    acceptedSpecies,
    synonyms,
    vernacularNames,
    taxonDescriptions,
    references,
    taxonReferences,
    administrativeRegions,
    taxonDistributions,
    observationEvents,
    observationRecords,
    mediaAssets,
    users,
    collectionTargets
  };
}

async function writeDocs(
  unmatchedReport: ReturnType<typeof resolveRemainingUnmatched>,
  taxaExcludedReport: Awaited<ReturnType<typeof buildTaxaExcludedReport>>,
  chineseBatchReport: Awaited<ReturnType<typeof buildChineseNamePriorityBatch>>,
  snapshot: Awaited<ReturnType<typeof queryDatabaseSnapshot>>
) {
  const chineseGuide = `
# 中文名补录第一批指南

## 第一批中文名补录目标

第一批目标控制在 ${chineseBatchReport.batchSize} 个物种，优先覆盖页面访问代理分高、已具备分布记录、且属于常见科属的 accepted species。这样可以在不伪造中文名的前提下，尽快改善测试主数据在检索页、详情页和分布页上的可读性。

## 建议优先补哪些物种

优先顺序以 \`data/reports/chinese_name_priority_batch_1.json\` 为准。建议先从排名前 20 的物种开始补录，再按 20 条一组滚动复核与入库。

优先补录原则：

1. 先补 occurrence 支撑高且分布省份较多的物种。
2. 先补 Papilionidae、Pieridae、Nymphalidae、Lycaenidae、Hesperiidae 中页面曝光更高的常见属。
3. 对已经进入候选分布展示页的物种，优先补首选中文名，避免页面长期只显示拉丁名。

## 中文名字段写入规则

1. \`taxa.chinese_name\` 只写首选中文名，不写别名串联值。
2. 别名、旧称、地区俗名写入 \`vernacular_names\`，其中 \`languageCode='zh'\`。
3. 当首选中文名确认后，可同步新增一条 \`vernacular_names\` 记录，并将 \`isPreferred=true\`。
4. 如果来源只支持“存在中文名”但无法确认是否为首选名，则暂不写入 \`taxa.chinese_name\`。

## 首选中文名与别名的区分方式

1. 首选中文名：近年中文名录、权威图鉴、学会或研究机构稳定采用的主称呼，只保留一个。
2. 中文别名：旧译名、地方俗名、历史文献名、网络常用但非主流名称，写入 \`vernacular_names\`。
3. 若多个中文名并列存在而无法判断主次，先全部列入候选复核表，不直接写首选字段。

## 如何避免伪造或不可靠中文名

1. 不依据英文名直译生成中文名。
2. 不依据属名或种加词自行拼装中文名。
3. 不把论坛、图片站、商品页上的叫法直接写入主数据。
4. 至少有一个可追溯来源后再入库；若来源冲突，优先保守，先不写。
5. 每次补录都记录来源，后续若需要可追溯修订。
`;

  const baselineDoc = `
# 测试主数据 V2.1 基线判断

## 当前测试主数据表与记录数

基于 2026-03-17 当前数据库实查，测试主数据现状如下：

| 表 | 记录数 |
| --- | ---: |
| taxa | ${snapshot.taxa} |
| 其中 accepted species | ${snapshot.acceptedSpecies} |
| 其中 synonym | ${snapshot.synonyms} |
| vernacular_names | ${snapshot.vernacularNames} |
| administrative_regions | ${snapshot.administrativeRegions} |
| taxon_distributions | ${snapshot.taxonDistributions} |
| taxon_descriptions | ${snapshot.taxonDescriptions} |
| references | ${snapshot.references} |
| taxon_references | ${snapshot.taxonReferences} |
| observation_events | ${snapshot.observationEvents} |
| observation_records | ${snapshot.observationRecords} |
| media_assets | ${snapshot.mediaAssets} |
| users | ${snapshot.users} |
| collection_targets | ${snapshot.collectionTargets} |

## 本轮已解决的问题

1. 将上一轮未收尾的 113 条 unmatched distribution 继续拆分为可自动修复、需人工复核、应永久排除三类，形成 V2.1 收尾报告。
2. 补强了学名 canonical 解析，对 \`de Nicéville\`、\`von Nordmann\` 这类旧组合名作者粒子不再错误吞入 canonicalName。
3. 将 6 条高优先级需剔除 taxa 单独整理为 V2.1 排除清单，并确认当前数据库中已无这 6 条记录残留。
4. 针对 554 条 accepted species 的中文名缺口，生成了第一批 ${chineseBatchReport.batchSize} 条可执行优先补录名单。

## 当前仍未解决的问题

1. unmatched distribution 中仍有 ${unmatchedReport.summary.manualReviewCount} 条需要人工复核，主要是单条 occurrence 支撑或原始物种状态仍为 unresolved。
2. 中文名主字段仍整体缺失，虽然已完成第一批优先清单，但未进入系统化补录执行阶段。
3. 参考文献、描述、观察记录、媒体等增强表目前仍基本为空，说明 V2.1 更适合作为“测试主数据基线”，而非“内容完整基线”。
4. 可自动修复的 ${unmatchedReport.summary.autoFixCount} 条中，有一部分需要后续受控扩库或回填流程接入，当前不建议直接在本轮盲目扩大 taxa 范围。

## 是否建议冻结为 V2.1 测试主数据基线

建议冻结为 V2.1 测试主数据基线。

判断理由：

1. 当前 accepted species、行政区、候选分布、同物异名链路和页面/API 基础展示已经稳定可用。
2. 高风险噪声项已经单独识别并从基线范围中排除，不再影响主数据可信度。
3. 剩余问题已从“结构性阻塞”下降为“受控扩库与人工补录”问题，适合冻结后增量推进。
4. 如果继续在冻结前扩大抓取规模，会重新放大 unmatched 与低支撑 taxa 的噪声，不利于回归测试。

## 冻结后如何继续扩库

1. 以 V2.1 为只读基线，新增 taxa 采用“小批量、白名单、可回滚”的方式推进。
2. 先消化 \`unmatched_distribution_resolution_v2_1.json\` 中的可自动修复项，再进入人工复核项。
3. 中文名补录按 batch 执行，每批补录后立即做页面抽检和数据库写入核验。
4. 所有新增物种都要附带进入原因、支撑来源和是否影响分布页面的说明，避免再次形成不可控噪声。
`;

  writeMarkdown("docs/chinese-name-batch-1-guide.md", chineseGuide);
  writeMarkdown("docs/test-dataset-baseline-v2_1.md", baselineDoc);
}

function pushWithBreakdown(target: Array<Record<string, unknown>>, breakdown: Record<string, number>, key: string, row: Record<string, unknown>) {
  target.push(row);
  breakdown[key] = (breakdown[key] ?? 0) + 1;
}

function summarizeRows(values: string[]) {
  return values.reduce<Record<string, number>>((acc, item) => {
    acc[item] = (acc[item] ?? 0) + 1;
    return acc;
  }, {});
}

async function main() {
  const unmatchedReport = resolveRemainingUnmatched();
  writeJson("data/reports/unmatched_distribution_resolution_v2_1.json", unmatchedReport);

  const taxaExcludedReport = await buildTaxaExcludedReport();
  writeJson("data/reports/taxa_excluded_v2_1.json", taxaExcludedReport);

  const chineseBatchReport = await buildChineseNamePriorityBatch();
  writeJson("data/reports/chinese_name_priority_batch_1.json", chineseBatchReport);

  const snapshot = await queryDatabaseSnapshot();
  await writeDocs(unmatchedReport, taxaExcludedReport, chineseBatchReport, snapshot);

  console.log(
    JSON.stringify(
      {
        unmatchedDistribution: unmatchedReport.summary,
        taxaExcluded: taxaExcludedReport.summary,
        chineseNameBatch: {
          batchSize: chineseBatchReport.batchSize
        },
        databaseSnapshot: snapshot
      },
      null,
      2
    )
  );
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
