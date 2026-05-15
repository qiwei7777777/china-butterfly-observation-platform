import fs from "node:fs";

import { createRegionAliasMap, isOutsideChinaRegionAlias, normalizeRegionKey } from "./config/region-aliases";
import type { DistributionCsvRecord, RawOccurrenceRecord, RawTaxonRecord } from "./dataset-types";
import { addIssue, createBuildContext, ensureDataDirs, isDirectRun, parseBuildOptions, readJson, writeCsv, writeJson } from "./dataset-utils";
import { canonicalizeScientificName, normalizeText, scientificNameKey } from "./name-utils";

type DistributionNormalizeResult = {
  distributionCount: number;
  mappedProvinceCount: number;
  droppedCount: number;
  validationErrorCount: number;
  generatedFiles: string[];
};

type DistributionBucket = {
  count: number;
  years: Set<string>;
  aliasMapped: boolean;
};

type TaxonomyIntermediate = {
  acceptedRows?: RawTaxonRecord[];
  synonymRows?: RawTaxonRecord[];
};

const ALLOWED_DISTRIBUTION_STATUS = new Set(["present", "native_candidate"]);

export async function normalizeDistribution(options?: {
  strict?: boolean;
  occurrencePath?: string;
  taxaCsvPath?: string;
  taxaIntermediatePath?: string;
  outputPath?: string;
}) {
  const strict = options?.strict ?? false;
  const occurrencePath = options?.occurrencePath ?? "data/raw/gbif_occurrence_raw.json";
  const taxaCsvPath = options?.taxaCsvPath ?? "data/generated/taxa.csv";
  const taxaIntermediatePath = options?.taxaIntermediatePath ?? "data/intermediate/taxa_normalized.json";
  const outputPath = options?.outputPath ?? "data/generated/distribution.csv";
  const context = createBuildContext(strict);
  ensureDataDirs();

  const occurrenceRows = loadOccurrenceRows(context, occurrencePath);
  const taxonomy = loadTaxonomyMaps(taxaIntermediatePath, taxaCsvPath);
  const provinceMap = createRegionAliasMap();

  const grouped = new Map<string, DistributionBucket>();
  const dropped: Array<Record<string, unknown>> = [];
  const validationErrors: string[] = [];
  const unmatchedTaxaRows: Array<Record<string, unknown>> = [];
  const unmappedRegionAliases: Array<Record<string, unknown>> = [];
  const outsideChinaRows: Array<Record<string, unknown>> = [];

  for (const row of occurrenceRows) {
    const rawScientificName = normalizeText(row.acceptedScientificName || row.scientificName);
    const resolvedScientificName = resolveAcceptedScientificName(rawScientificName, taxonomy);
    const rawProvince = normalizeText(row.stateProvince);

    if (!rawScientificName) {
      dropped.push({ reason: "缺少学名", stateProvince: rawProvince });
      continue;
    }

    if (!resolvedScientificName) {
      unmatchedTaxaRows.push({
        scientificName: rawScientificName,
        canonicalName: canonicalizeScientificName(rawScientificName),
        stateProvince: rawProvince
      });
      dropped.push({ reason: "学名无法匹配 accepted/synonym", scientificName: rawScientificName, province: rawProvince });
      continue;
    }

    const mappedProvince = provinceMap.get(normalizeRegionKey(rawProvince));
    if (!mappedProvince) {
      if (isOutsideChinaRegionAlias(rawProvince)) {
        outsideChinaRows.push({
          scientificName: resolvedScientificName,
          rawScientificName,
          stateProvince: rawProvince
        });
        dropped.push({ reason: "outside-china region", scientificName: resolvedScientificName, province: rawProvince });
      } else {
        unmappedRegionAliases.push({
          scientificName: resolvedScientificName,
          rawScientificName,
          stateProvince: rawProvince
        });
        dropped.push({ reason: "中国境内省级映射失败", scientificName: resolvedScientificName, province: rawProvince });
      }
      continue;
    }

    if (!isValidCoordinate(row.decimalLatitude, row.decimalLongitude)) {
      dropped.push({ reason: "坐标异常", scientificName: resolvedScientificName, province: mappedProvince });
      continue;
    }

    const key = `${resolvedScientificName}__${mappedProvince}`;
    const current = grouped.get(key) ?? { count: 0, years: new Set<string>(), aliasMapped: false };
    current.count += 1;

    const year = extractYear(row.eventDate);
    if (year) {
      current.years.add(year);
    }

    if (normalizeRegionKey(rawProvince) !== normalizeRegionKey(mappedProvince)) {
      current.aliasMapped = true;
    }

    grouped.set(key, current);
  }

  const distributionRows: DistributionCsvRecord[] = Array.from(grouped.entries())
    .map(([key, value]) => {
      const [scientificName, regionName] = key.split("__");
      const yearRange = summarizeYears(value.years);
      const notes = [
        "候选分布=是",
        `occurrence记录数=${value.count}`,
        `年份范围=${yearRange || "未知"}`,
        `alias映射=${value.aliasMapped ? "是" : "否"}`
      ].join("；");

      return {
        scientificName,
        regionName,
        distributionStatus: "native_candidate",
        source: "GBIF occurrence aggregation",
        notes
      };
    })
    .filter((item) => ALLOWED_DISTRIBUTION_STATUS.has(item.distributionStatus))
    .sort((a, b) => a.scientificName.localeCompare(b.scientificName) || a.regionName.localeCompare(b.regionName));

  for (const row of distributionRows) {
    if (!row.scientificName || !row.regionName || !row.distributionStatus || !row.source) {
      validationErrors.push(`distribution.csv 存在必填字段缺失: ${row.scientificName || "unknown"}`);
    }
  }

  const mappedProvinceCount = new Set(distributionRows.map((row) => row.regionName)).size;
  if (mappedProvinceCount === 0) {
    const message = "未生成任何省级候选分布记录";
    validationErrors.push(message);
    addIssue(context, { stage: "normalize-distribution", level: "error", message });
  }

  const intermediatePath = "data/intermediate/distribution_normalized.json";
  const errorsPath = "data/reports/distribution-errors.json";
  const unmappedAliasesPath = "data/reports/unmapped_region_aliases.json";
  const outsideChinaPath = "data/reports/outside_china_distribution_rows.json";
  const unmatchedTaxaPath = "data/reports/unmatched_distribution_taxa.json";

  writeJson(intermediatePath, {
    metadata: {
      generatedAt: new Date().toISOString(),
      inputCount: occurrenceRows.length,
      outputCount: distributionRows.length,
      mappedProvinceCount,
      droppedCount: dropped.length,
      validationErrorCount: validationErrors.length,
      unmatchedTaxaCount: uniqueBy(unmatchedTaxaRows, (item) => `${item.scientificName}__${item.stateProvince}`).length,
      unmappedRegionCount: uniqueBy(unmappedRegionAliases, (item) => `${item.stateProvince}`).length,
      outsideChinaCount: uniqueBy(outsideChinaRows, (item) => `${item.stateProvince}`).length
    },
    dropped,
    validationErrors,
    distributionRows
  });

  writeJson(errorsPath, {
    stage: "normalize-distribution",
    generatedAt: new Date().toISOString(),
    errors: validationErrors,
    dropped: dropped.slice(0, 800)
  });

  writeJson(unmappedAliasesPath, {
    generatedAt: new Date().toISOString(),
    count: uniqueBy(unmappedRegionAliases, (item) => `${item.stateProvince}`).length,
    rows: uniqueBy(unmappedRegionAliases, (item) => `${item.stateProvince}`)
  });

  writeJson(outsideChinaPath, {
    generatedAt: new Date().toISOString(),
    count: uniqueBy(outsideChinaRows, (item) => `${item.stateProvince}`).length,
    rows: uniqueBy(outsideChinaRows, (item) => `${item.stateProvince}`)
  });

  writeJson(unmatchedTaxaPath, {
    generatedAt: new Date().toISOString(),
    count: uniqueBy(unmatchedTaxaRows, (item) => `${item.scientificName}__${item.canonicalName}`).length,
    rows: uniqueBy(unmatchedTaxaRows, (item) => `${item.scientificName}__${item.canonicalName}`)
  });

  writeCsv(outputPath, ["scientificName", "regionName", "distributionStatus", "source", "notes"], distributionRows);

  if (strict && validationErrors.length > 0) {
    throw new Error(`normalize-distribution 校验失败，共 ${validationErrors.length} 项`);
  }

  console.log(`[normalize-distribution] 完成，distribution=${distributionRows.length}，省级映射=${mappedProvinceCount}`);

  return {
    distributionCount: distributionRows.length,
    mappedProvinceCount,
    droppedCount: dropped.length,
    validationErrorCount: validationErrors.length,
    generatedFiles: [outputPath, intermediatePath, errorsPath, unmappedAliasesPath, outsideChinaPath, unmatchedTaxaPath]
  } satisfies DistributionNormalizeResult;
}

function loadOccurrenceRows(context: ReturnType<typeof createBuildContext>, filePath: string) {
  if (!fs.existsSync(filePath)) {
    addIssue(context, { stage: "normalize-distribution", level: "error", message: `原始 occurrence 文件不存在: ${filePath}` });
    return [] as RawOccurrenceRecord[];
  }

  return readJson<{ rows?: RawOccurrenceRecord[] }>(filePath).rows ?? [];
}

function loadTaxonomyMaps(intermediatePath: string, taxaCsvPath: string) {
  const acceptedByKey = new Map<string, string>();
  const synonymToAccepted = new Map<string, string>();

  if (fs.existsSync(intermediatePath)) {
    const payload = readJson<TaxonomyIntermediate>(intermediatePath);
    for (const row of payload.acceptedRows ?? []) {
      acceptedByKey.set(scientificNameKey(row.scientificName), row.scientificName);
      acceptedByKey.set(scientificNameKey(row.canonicalName), row.scientificName);
    }

    for (const row of payload.synonymRows ?? []) {
      const acceptedScientificName = normalizeText(row.acceptedScientificName);
      if (!acceptedScientificName) {
        continue;
      }

      synonymToAccepted.set(scientificNameKey(row.scientificName), acceptedScientificName);
      synonymToAccepted.set(scientificNameKey(row.canonicalName), acceptedScientificName);
    }

    return { acceptedByKey, synonymToAccepted };
  }

  if (!fs.existsSync(taxaCsvPath)) {
    return { acceptedByKey, synonymToAccepted };
  }

  const content = fs.readFileSync(taxaCsvPath, "utf8").replace(/^\uFEFF/, "");
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length <= 1) {
    return { acceptedByKey, synonymToAccepted };
  }

  const header = splitCsvLine(lines[0]);
  const nameIndex = header.indexOf("scientificName");
  const canonicalIndex = header.indexOf("canonicalName");
  const statusIndex = header.indexOf("taxonomicStatus");

  for (const line of lines.slice(1)) {
    const values = splitCsvLine(line);
    const scientificName = normalizeText(values[nameIndex]);
    const canonicalName = normalizeText(values[canonicalIndex]);
    const status = normalizeText(values[statusIndex]);
    if (status === "accepted") {
      acceptedByKey.set(scientificNameKey(scientificName), scientificName);
      acceptedByKey.set(scientificNameKey(canonicalName), scientificName);
    }
  }

  return { acceptedByKey, synonymToAccepted };
}

function resolveAcceptedScientificName(scientificName: string, taxonomy: ReturnType<typeof loadTaxonomyMaps>) {
  const key = scientificNameKey(scientificName);
  return taxonomy.acceptedByKey.get(key) ?? taxonomy.synonymToAccepted.get(key) ?? "";
}

function extractYear(value?: string) {
  const text = normalizeText(value);
  return /^\d{4}/.test(text) ? text.slice(0, 4) : "";
}

function summarizeYears(years: Set<string>) {
  const list = Array.from(years).filter((year) => /^\d{4}$/.test(year)).sort();
  if (list.length === 0) {
    return "";
  }
  return `${list[0]}-${list[list.length - 1]}`;
}

function isValidCoordinate(latitude?: number, longitude?: number) {
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return false;
  }
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

function uniqueBy<T>(rows: T[], getKey: (item: T) => string) {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const row of rows) {
    const key = getKey(row);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(row);
  }
  return unique;
}

function splitCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await normalizeDistribution({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
