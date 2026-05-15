import fs from "node:fs";

import { createRegionAliasMap, isOutsideChinaRegionAlias, normalizeRegionKey } from "./config/region-aliases";
import { addIssue, createBuildContext, ensureDataDirs, isDirectRun, parseBuildOptions, readJson, writeCsv, writeJson } from "./dataset-utils";
import type { RawOccurrenceRecord, RawTaxonRecord, TaxaCsvRecord, VernacularCsvRecord } from "./dataset-types";
import { canonicalizeScientificName, mergeSources, normalizeText, scientificNameKey } from "./name-utils";

type TaxaNormalizeResult = {
  taxaCount: number;
  acceptedSpeciesCount: number;
  synonymCount: number;
  vernacularCount: number;
  familyCount: number;
  genusCount: number;
  validationErrorCount: number;
  generatedFiles: string[];
};

type OccurrenceSupport = {
  occurrenceCount: number;
  mappedProvinceCount: number;
  aliasMatchCount: number;
  outsideChinaCount: number;
  unmappedRegionCount: number;
  provinceNames: string[];
  rawRegionSamples: string[];
};

const TARGET_FAMILIES = new Set(["Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Hesperiidae"]);
const TAXON_RANKS = new Set(["species", "subspecies"]);
const TAXON_STATUS = new Set(["accepted", "synonym", "misapplied", "unresolved"]);

export async function normalizeTaxa(options?: {
  strict?: boolean;
  colPath?: string;
  gbifPath?: string;
  occurrencePath?: string;
  outputTaxaPath?: string;
  outputVernacularPath?: string;
  minAcceptedSpecies?: number;
  maxAcceptedSpecies?: number;
  maxSynonymRows?: number;
  minOccurrenceCount?: number;
}) {
  const strict = options?.strict ?? false;
  const colPath = options?.colPath ?? "data/raw/col_taxa_raw.json";
  const gbifPath = options?.gbifPath ?? "data/raw/gbif_species_raw.json";
  const occurrencePath = options?.occurrencePath ?? "data/raw/gbif_occurrence_raw.json";
  const outputTaxaPath = options?.outputTaxaPath ?? "data/generated/taxa.csv";
  const outputVernacularPath = options?.outputVernacularPath ?? "data/generated/vernacular_names.csv";
  const minAcceptedSpecies = Math.max(100, options?.minAcceptedSpecies ?? 120);
  const maxAcceptedSpecies = Math.max(minAcceptedSpecies, options?.maxAcceptedSpecies ?? 220);
  const maxSynonymRows = Math.max(50, options?.maxSynonymRows ?? 240);
  const minOccurrenceCount = Math.max(1, options?.minOccurrenceCount ?? 1);

  ensureDataDirs();
  const context = createBuildContext(strict);
  const validationErrors: string[] = [];
  const dropped: Array<Record<string, unknown>> = [];

  const gbifRows = loadRawRows(context, "normalize-taxa", gbifPath);
  const colRows = loadRawRows(context, "normalize-taxa", colPath);
  const occurrenceRows = loadOccurrenceRows(context, occurrencePath);
  const occurrenceSupport = buildOccurrenceSupport(occurrenceRows);

  const mergedAccepted = new Map<string, RawTaxonRecord>();
  const mergedSynonyms = new Map<string, RawTaxonRecord>();

  for (const item of [...gbifRows, ...colRows]) {
    const normalized = normalizeRawTaxon(item);
    if (!normalized) {
      dropped.push({ reason: "原始分类记录不完整", scientificName: normalizeText(item.scientificName), source: item.source });
      continue;
    }

    if (!TARGET_FAMILIES.has(normalized.family!)) {
      dropped.push({ reason: "不在目标蝶科", scientificName: normalized.scientificName, source: normalized.source, family: normalized.family });
      continue;
    }

    const key = `${scientificNameKey(normalized.canonicalName || normalized.scientificName)}__${normalized.taxonomicStatus}`;
    const targetMap = normalized.taxonomicStatus === "accepted" ? mergedAccepted : mergedSynonyms;
    const existing = targetMap.get(key);
    targetMap.set(key, existing ? mergeRawTaxon(existing, normalized) : normalized);
  }

  const reviewNeeded: Array<Record<string, unknown>> = [];
  const nonChinaCandidates: Array<Record<string, unknown>> = [];
  const acceptedCandidates = Array.from(mergedAccepted.values())
    .filter((row) => row.taxonRank === "species")
    .map((row) => {
      const key = scientificNameKey(row.canonicalName || row.scientificName);
      const support = occurrenceSupport.get(key) ?? emptyOccurrenceSupport();
      const reasons: string[] = [];

      if (support.occurrenceCount === 0) {
        reasons.push("无中国 occurrence 支撑");
      }
      if (support.occurrenceCount < minOccurrenceCount) {
        reasons.push(`occurrence 记录偏少(${support.occurrenceCount})`);
      }
      if (support.mappedProvinceCount === 0) {
        reasons.push("缺少中国省级映射支撑");
      }
      if (support.outsideChinaCount > 0 && support.mappedProvinceCount === 0) {
        reasons.push("疑似非中国地区记录");
      }
      if (row.source.includes("Catalogue of Life") && !row.source.includes("GBIF")) {
        reasons.push("仅 CoL 命中，需复核");
      }

      return { row, key, support, reasons };
    })
    .filter((item) => {
      const keep = item.support.occurrenceCount > 0 && (item.support.mappedProvinceCount > 0 || item.support.occurrenceCount >= minOccurrenceCount);
      if (!keep) {
        dropped.push({
          reason: "accepted taxon 不满足中国范围过滤",
          scientificName: item.row.scientificName,
          canonicalName: item.row.canonicalName,
          occurrenceCount: item.support.occurrenceCount,
          mappedProvinceCount: item.support.mappedProvinceCount
        });
      }

      if (item.reasons.length > 0) {
        reviewNeeded.push({
          scientificName: item.row.scientificName,
          canonicalName: item.row.canonicalName,
          family: item.row.family,
          genus: item.row.genus,
          occurrenceCount: item.support.occurrenceCount,
          mappedProvinceCount: item.support.mappedProvinceCount,
          outsideChinaCount: item.support.outsideChinaCount,
          rawRegionSamples: item.support.rawRegionSamples,
          reasons: item.reasons
        });
      }

      if (item.support.outsideChinaCount > 0 && item.support.mappedProvinceCount === 0) {
        nonChinaCandidates.push({
          scientificName: item.row.scientificName,
          canonicalName: item.row.canonicalName,
          family: item.row.family,
          occurrenceCount: item.support.occurrenceCount,
          outsideChinaCount: item.support.outsideChinaCount,
          rawRegionSamples: item.support.rawRegionSamples,
          reasons: item.reasons
        });
      }

      return keep;
    })
    .sort(
      (a, b) =>
        b.support.mappedProvinceCount - a.support.mappedProvinceCount ||
        b.support.occurrenceCount - a.support.occurrenceCount ||
        a.row.canonicalName.localeCompare(b.row.canonicalName)
    )
    .slice(0, maxAcceptedSpecies);

  if (acceptedCandidates.length < minAcceptedSpecies) {
    const message = `accepted species 数量不足，当前=${acceptedCandidates.length}，要求>=${minAcceptedSpecies}`;
    validationErrors.push(message);
    addIssue(context, { stage: "normalize-taxa", level: "error", message });
  }

  const acceptedByKey = new Map<string, RawTaxonRecord>();
  for (const item of acceptedCandidates) {
    acceptedByKey.set(item.key, item.row);
  }

  const synonymRows = Array.from(mergedSynonyms.values())
    .map((row) => {
      const acceptedKey = scientificNameKey(row.acceptedScientificName || row.canonicalName || row.scientificName);
      const accepted = acceptedByKey.get(acceptedKey);
      return accepted ? { row, accepted } : null;
    })
    .filter((item): item is { row: RawTaxonRecord; accepted: RawTaxonRecord } => Boolean(item))
    .sort((a, b) => a.row.canonicalName.localeCompare(b.row.canonicalName))
    .slice(0, maxSynonymRows)
    .map(({ row, accepted }) => ({
      ...row,
      acceptedScientificName: accepted.scientificName
    }));

  const taxaRows = toTaxaCsvRows([...acceptedCandidates.map((item) => item.row), ...synonymRows]);
  const vernacularRows = toVernacularRows([...acceptedCandidates.map((item) => item.row), ...synonymRows]);
  const chineseNameGaps = buildChineseNameGapReport(acceptedCandidates.map((item) => item.row), vernacularRows);

  validateTaxaRows(taxaRows, validationErrors);
  validateVernacularRows(vernacularRows, validationErrors);

  const acceptedRows = acceptedCandidates.map((item) => item.row);
  const familyCount = new Set(acceptedRows.map((row) => row.family)).size;
  const genusCount = new Set(acceptedRows.map((row) => row.genus)).size;

  const intermediatePath = "data/intermediate/taxa_normalized.json";
  const errorsPath = "data/reports/taxa-errors.json";
  const nonChinaPath = "data/reports/non_china_taxa_candidates.json";
  const reviewPath = "data/reports/taxa_review_needed.json";
  const chineseNameGapPath = "data/reports/chinese_name_gaps.json";

  writeJson(intermediatePath, {
    metadata: {
      generatedAt: new Date().toISOString(),
      inputCount: gbifRows.length + colRows.length,
      acceptedSpeciesCount: acceptedRows.length,
      synonymCount: synonymRows.length,
      outputTaxaCount: taxaRows.length,
      outputVernacularCount: vernacularRows.length,
      droppedCount: dropped.length,
      validationErrorCount: validationErrors.length,
      reviewNeededCount: reviewNeeded.length,
      nonChinaCandidateCount: nonChinaCandidates.length
    },
    acceptedRows,
    synonymRows,
    reviewNeeded,
    nonChinaCandidates,
    chineseNameGaps,
    dropped,
    validationErrors
  });

  writeJson(errorsPath, {
    stage: "normalize-taxa",
    generatedAt: new Date().toISOString(),
    errors: validationErrors,
    dropped: dropped.slice(0, 500)
  });

  writeJson(nonChinaPath, {
    generatedAt: new Date().toISOString(),
    count: nonChinaCandidates.length,
    rows: nonChinaCandidates
  });

  writeJson(reviewPath, {
    generatedAt: new Date().toISOString(),
    count: reviewNeeded.length,
    rows: reviewNeeded
  });

  writeJson(chineseNameGapPath, {
    generatedAt: new Date().toISOString(),
    count: chineseNameGaps.length,
    rows: chineseNameGaps,
    note: "当前仅基于 GBIF/CoL 已获取俗名统计，未伪造中文名；建议后续接入人工补录流程。"
  });

  writeCsv(
    outputTaxaPath,
    ["scientificName", "canonicalName", "chineseName", "authorship", "taxonRank", "taxonomicStatus", "family", "genus", "source"],
    taxaRows
  );
  writeCsv(outputVernacularPath, ["scientificName", "languageCode", "vernacularName", "isPreferred", "source"], vernacularRows);

  if (strict && validationErrors.length > 0) {
    throw new Error(`normalize-taxa 校验失败，共 ${validationErrors.length} 项`);
  }

  console.log(`[normalize-taxa] 完成，accepted=${acceptedRows.length}，synonym=${synonymRows.length}，vernacular=${vernacularRows.length}`);

  return {
    taxaCount: taxaRows.length,
    acceptedSpeciesCount: acceptedRows.length,
    synonymCount: synonymRows.length,
    vernacularCount: vernacularRows.length,
    familyCount,
    genusCount,
    validationErrorCount: validationErrors.length,
    generatedFiles: [outputTaxaPath, outputVernacularPath, intermediatePath, errorsPath, nonChinaPath, reviewPath, chineseNameGapPath]
  } satisfies TaxaNormalizeResult;
}

function loadRawRows(context: ReturnType<typeof createBuildContext>, stage: string, filePath: string) {
  if (!fs.existsSync(filePath)) {
    addIssue(context, { stage, level: "error", message: `原始文件不存在: ${filePath}` });
    return [] as RawTaxonRecord[];
  }

  return readJson<{ rows?: RawTaxonRecord[] }>(filePath).rows ?? [];
}

function loadOccurrenceRows(context: ReturnType<typeof createBuildContext>, filePath: string) {
  if (!fs.existsSync(filePath)) {
    addIssue(context, { stage: "normalize-taxa", level: "error", message: `occurrence 文件不存在: ${filePath}` });
    return [] as RawOccurrenceRecord[];
  }

  return readJson<{ rows?: RawOccurrenceRecord[] }>(filePath).rows ?? [];
}

function buildOccurrenceSupport(rows: RawOccurrenceRecord[]) {
  const aliasMap = createRegionAliasMap();
  const supportMap = new Map<string, OccurrenceSupport>();

  for (const row of rows) {
    const key = scientificNameKey(row.acceptedScientificName || row.scientificName);
    if (!key) {
      continue;
    }

    const support = supportMap.get(key) ?? emptyOccurrenceSupport();
    support.occurrenceCount += 1;

    const rawRegion = normalizeText(row.stateProvince);
    if (rawRegion) {
      const normalizedRegion = normalizeRegionKey(rawRegion);
      const mapped = aliasMap.get(normalizedRegion);
      if (mapped) {
        if (!support.provinceNames.includes(mapped)) {
          support.provinceNames.push(mapped);
        }
        if (normalizeRegionKey(rawRegion) !== normalizeRegionKey(mapped)) {
          support.aliasMatchCount += 1;
        }
      } else if (isOutsideChinaRegionAlias(rawRegion)) {
        support.outsideChinaCount += 1;
      } else {
        support.unmappedRegionCount += 1;
      }

      if (!support.rawRegionSamples.includes(rawRegion) && support.rawRegionSamples.length < 10) {
        support.rawRegionSamples.push(rawRegion);
      }
    }

    support.mappedProvinceCount = support.provinceNames.length;
    supportMap.set(key, support);
  }

  return supportMap;
}

function normalizeRawTaxon(item: RawTaxonRecord): RawTaxonRecord | null {
  const sourceScientificName = normalizeText(item.scientificName);
  const canonicalName = canonicalizeScientificName(item.canonicalName || sourceScientificName);
  const scientificName = sourceScientificName || canonicalName;
  const family = normalizeText(item.family);
  const genus = normalizeText(item.genus);
  const taxonRank = normalizeRank(item.taxonRank);
  const taxonomicStatus = normalizeStatus(item.taxonomicStatus);

  if (!scientificName || !canonicalName || !family || !genus) {
    return null;
  }

  if (!TAXON_RANKS.has(taxonRank)) {
    return null;
  }

  if (canonicalName.split(" ").length < 2) {
    return null;
  }

  return {
    ...item,
    scientificName,
    canonicalName,
    authorship: normalizeAuthorship(item.authorship, sourceScientificName, canonicalName),
    family,
    genus,
    taxonRank,
    taxonomicStatus,
    chineseName: normalizeText(item.chineseName),
    source: normalizeText(item.source),
    acceptedScientificName: normalizeText(item.acceptedScientificName)
  };
}

function mergeRawTaxon(primary: RawTaxonRecord, secondary: RawTaxonRecord): RawTaxonRecord {
  return {
    ...primary,
    scientificName: preferScientificName(primary, secondary),
    canonicalName: primary.canonicalName || secondary.canonicalName,
    chineseName: primary.chineseName || secondary.chineseName,
    authorship: primary.authorship || secondary.authorship,
    family: primary.family || secondary.family,
    genus: primary.genus || secondary.genus,
    acceptedScientificName: primary.acceptedScientificName || secondary.acceptedScientificName,
    source: mergeSources(primary.source, secondary.source),
    vernacularNames: mergeVernacular(primary.vernacularNames, secondary.vernacularNames)
  };
}

function preferScientificName(primary: RawTaxonRecord, secondary: RawTaxonRecord) {
  const primaryHasAuthorship = primary.scientificName !== primary.canonicalName;
  const secondaryHasAuthorship = secondary.scientificName !== secondary.canonicalName;
  if (primaryHasAuthorship || !secondaryHasAuthorship) {
    return primary.scientificName;
  }
  return secondary.scientificName;
}

function mergeVernacular(
  left: RawTaxonRecord["vernacularNames"],
  right: RawTaxonRecord["vernacularNames"]
): RawTaxonRecord["vernacularNames"] {
  const map = new Map<string, { languageCode: string; vernacularName: string; isPreferred: boolean; source: string }>();

  for (const item of [...(left ?? []), ...(right ?? [])]) {
    const vernacularName = normalizeText(item.vernacularName);
    if (!vernacularName) {
      continue;
    }

    const languageCode = normalizeLanguage(item.languageCode);
    const key = `${languageCode}__${vernacularName}`;
    map.set(key, {
      languageCode,
      vernacularName,
      isPreferred: item.isPreferred || languageCode === "zh",
      source: normalizeText(item.source)
    });
  }

  return Array.from(map.values());
}

function toTaxaCsvRows(rows: RawTaxonRecord[]): TaxaCsvRecord[] {
  const map = new Map<string, TaxaCsvRecord>();

  for (const row of rows) {
    const key = `${scientificNameKey(row.canonicalName || row.scientificName)}__${row.taxonomicStatus}`;
    map.set(key, {
      scientificName: normalizeText(row.scientificName),
      canonicalName: canonicalizeScientificName(row.canonicalName || row.scientificName),
      chineseName: normalizeText(row.chineseName),
      authorship: normalizeText(row.authorship),
      taxonRank: normalizeRank(row.taxonRank),
      taxonomicStatus: normalizeStatus(row.taxonomicStatus),
      family: normalizeText(row.family),
      genus: normalizeText(row.genus),
      source: normalizeText(row.source)
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => statusPriority(a.taxonomicStatus) - statusPriority(b.taxonomicStatus) || a.canonicalName.localeCompare(b.canonicalName)
  );
}

function toVernacularRows(rows: RawTaxonRecord[]): VernacularCsvRecord[] {
  const map = new Map<string, VernacularCsvRecord>();

  for (const row of rows) {
    const scientificName = normalizeText(row.scientificName);

    for (const vn of row.vernacularNames ?? []) {
      const vernacularName = normalizeText(vn.vernacularName);
      if (!vernacularName) {
        continue;
      }

      const languageCode = normalizeLanguage(vn.languageCode);
      const key = `${scientificName}__${languageCode}__${vernacularName}`;
      map.set(key, {
        scientificName,
        languageCode,
        vernacularName,
        isPreferred: vn.isPreferred ? "true" : "false",
        source: normalizeText(vn.source || row.source)
      });
    }

    if (normalizeText(row.chineseName)) {
      const key = `${scientificName}__zh__${normalizeText(row.chineseName)}`;
      map.set(key, {
        scientificName,
        languageCode: "zh",
        vernacularName: normalizeText(row.chineseName),
        isPreferred: "true",
        source: normalizeText(row.source)
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.scientificName.localeCompare(b.scientificName) || a.languageCode.localeCompare(b.languageCode));
}

function buildChineseNameGapReport(rows: RawTaxonRecord[], vernacularRows: VernacularCsvRecord[]) {
  const zhNameSet = new Set(vernacularRows.filter((row) => row.languageCode === "zh").map((row) => row.scientificName));
  return rows
    .filter((row) => !normalizeText(row.chineseName) && !zhNameSet.has(row.scientificName))
    .map((row) => ({
      scientificName: row.scientificName,
      canonicalName: row.canonicalName,
      family: row.family,
      genus: row.genus,
      source: row.source
    }));
}

function validateTaxaRows(rows: TaxaCsvRecord[], errors: string[]) {
  for (const row of rows) {
    const requiredFields: Array<keyof TaxaCsvRecord> = ["scientificName", "canonicalName", "taxonRank", "taxonomicStatus", "family", "genus", "source"];
    for (const field of requiredFields) {
      if (!normalizeText(row[field])) {
        errors.push(`taxa.csv 必填字段为空: ${field} (${row.scientificName || "unknown"})`);
      }
    }
  }
}

function validateVernacularRows(rows: VernacularCsvRecord[], errors: string[]) {
  for (const row of rows) {
    if (!normalizeText(row.scientificName) || !normalizeText(row.languageCode) || !normalizeText(row.vernacularName) || !normalizeText(row.source)) {
      errors.push(`vernacular_names.csv 存在缺失字段: ${row.scientificName || "unknown"}`);
    }
  }
}

function normalizeLanguage(value?: string) {
  const text = normalizeText(value).toLowerCase();
  if (!text) {
    return "und";
  }
  if (["zho", "chi", "cmn", "cn"].includes(text)) {
    return "zh";
  }
  return text;
}

function normalizeRank(value?: string) {
  const rank = normalizeText(value).toLowerCase();
  return TAXON_RANKS.has(rank) ? rank : "species";
}

function normalizeStatus(value?: string) {
  const status = normalizeText(value).toLowerCase();
  return TAXON_STATUS.has(status) ? status : "unresolved";
}

function normalizeAuthorship(authorship: string | undefined, scientificName: string, canonicalName: string) {
  const direct = normalizeText(authorship);
  if (direct) {
    return direct;
  }

  const suffix = normalizeText(scientificName).replace(canonicalName, "").trim();
  return suffix;
}

function statusPriority(status: string) {
  if (status === "accepted") return 0;
  if (status === "synonym") return 1;
  if (status === "misapplied") return 2;
  return 3;
}

function emptyOccurrenceSupport(): OccurrenceSupport {
  return {
    occurrenceCount: 0,
    mappedProvinceCount: 0,
    aliasMatchCount: 0,
    outsideChinaCount: 0,
    unmappedRegionCount: 0,
    provinceNames: [],
    rawRegionSamples: []
  };
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await normalizeTaxa({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
