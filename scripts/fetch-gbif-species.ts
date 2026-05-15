import fs from "node:fs";

import { addIssue, createBuildContext, ensureDataDirs, isDirectRun, parseBuildOptions, readJson, timestampTag, writeJson } from "./dataset-utils";
import type { RawOccurrenceRecord, RawTaxonRecord } from "./dataset-types";

type FetchGbifSpeciesResult = {
  file: string;
  count: number;
  failed: number;
  acceptedCount: number;
  synonymCount: number;
  selectedGenera: number;
};

type GbifSpeciesDetail = {
  key?: number;
  scientificName?: string;
  canonicalName?: string;
  rank?: string;
  taxonomicStatus?: string;
  authorship?: string;
  family?: string;
  familyKey?: number;
  genus?: string;
  genusKey?: number;
};

type GbifSpeciesListResponse = {
  results?: Array<{
    scientificName?: string;
    canonicalName?: string;
    rank?: string;
    taxonomicStatus?: string;
    authorship?: string;
    language?: string;
    vernacularName?: string;
  }>;
};

type CandidateSpecies = {
  acceptedTaxonKey: number;
  scientificName: string;
  family: string;
  genus: string;
  occurrenceCount: number;
};

const DEFAULT_OUTPUT = "data/raw/gbif_species_raw.json";
const TARGET_FAMILIES = new Set(["Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Hesperiidae"]);

export async function fetchGbifSpeciesRaw(options?: {
  strict?: boolean;
  occurrencePath?: string;
  outputPath?: string;
  maxAcceptedSpecies?: number;
  minAcceptedSpecies?: number;
  maxGenera?: number;
  minOccurrenceCount?: number;
}) {
  const strict = options?.strict ?? false;
  const occurrencePath = options?.occurrencePath ?? "data/raw/gbif_occurrence_raw.json";
  const outputPath = options?.outputPath ?? DEFAULT_OUTPUT;
  const maxAcceptedSpecies = Math.max(100, options?.maxAcceptedSpecies ?? 220);
  const minAcceptedSpecies = Math.max(100, Math.min(maxAcceptedSpecies, options?.minAcceptedSpecies ?? 120));
  const maxGenera = Math.max(20, options?.maxGenera ?? 40);
  const minOccurrenceCount = Math.max(1, options?.minOccurrenceCount ?? 1);

  const context = createBuildContext(strict);
  ensureDataDirs();

  if (!fs.existsSync(occurrencePath)) {
    addIssue(context, {
      stage: "fetch-gbif-species",
      level: "error",
      message: `缺少 occurrence 输入文件: ${occurrencePath}`
    });
    writeJson(outputPath, { metadata: { source: "GBIF Species API", count: 0, failed: 1, strict, runId: timestampTag() }, rows: [] });
    return {
      file: outputPath,
      count: 0,
      failed: 1,
      acceptedCount: 0,
      synonymCount: 0,
      selectedGenera: 0
    } satisfies FetchGbifSpeciesResult;
  }

  const occurrencePayload = readJson<{ rows?: RawOccurrenceRecord[] }>(occurrencePath);
  const occurrenceRows = occurrencePayload.rows ?? [];
  const selected = selectCandidateSpecies(occurrenceRows, {
    maxAcceptedSpecies,
    minAcceptedSpecies,
    maxGenera,
    minOccurrenceCount
  });

  const rows: RawTaxonRecord[] = [];
  let failed = 0;
  let acceptedCount = 0;
  let synonymCount = 0;

  for (const candidate of selected.candidates) {
    try {
      const detail = await requestJson<GbifSpeciesDetail>(`https://api.gbif.org/v1/species/${candidate.acceptedTaxonKey}`);
      const scientificName = normalizeText(detail.scientificName || candidate.scientificName);
      const canonicalName = normalizeText(detail.canonicalName || scientificName);
      const rank = normalizeText(detail.rank).toLowerCase();
      if (!scientificName || !canonicalName || (rank && rank !== "species" && rank !== "subspecies")) {
        continue;
      }

      const acceptedTaxon: RawTaxonRecord = {
        scientificName,
        canonicalName,
        authorship: normalizeText(detail.authorship),
        taxonRank: rank || "species",
        taxonomicStatus: normalizeGbifStatus(detail.taxonomicStatus),
        family: normalizeText(detail.family || candidate.family),
        genus: normalizeText(detail.genus || candidate.genus),
        source: "GBIF Species API",
        sourceId: detail.key ? `${detail.key}` : `${candidate.acceptedTaxonKey}`,
        familyKey: detail.familyKey,
        genusKey: detail.genusKey,
        usageKey: detail.key,
        vernacularNames: []
      };

      const vernacular = await requestJson<GbifSpeciesListResponse>(`https://api.gbif.org/v1/species/${candidate.acceptedTaxonKey}/vernacularNames?limit=100`);
      for (const vn of vernacular.results ?? []) {
        const vernacularName = normalizeText(vn.vernacularName);
        if (!vernacularName) {
          continue;
        }

        acceptedTaxon.vernacularNames?.push({
          languageCode: normalizeLanguage(vn.language),
          vernacularName,
          isPreferred: /[\u4e00-\u9fa5]/.test(vernacularName),
          source: "GBIF Species API"
        });
      }

      const zhName = acceptedTaxon.vernacularNames?.find((item) => item.languageCode === "zh" || /[\u4e00-\u9fa5]/.test(item.vernacularName));
      if (zhName) {
        acceptedTaxon.chineseName = zhName.vernacularName;
      }

      rows.push(acceptedTaxon);
      acceptedCount += 1;

      const synonyms = await requestJson<GbifSpeciesListResponse>(`https://api.gbif.org/v1/species/${candidate.acceptedTaxonKey}/synonyms?limit=20`);
      for (const synonym of synonyms.results ?? []) {
        const synonymName = normalizeText(synonym.scientificName);
        if (!synonymName) {
          continue;
        }

        const synonymRank = normalizeText(synonym.rank).toLowerCase();
        if (synonymRank && synonymRank !== "species" && synonymRank !== "subspecies") {
          continue;
        }

        rows.push({
          scientificName: synonymName,
          canonicalName: normalizeText(synonym.canonicalName || synonymName),
          authorship: normalizeText(synonym.authorship),
          taxonRank: synonymRank || "species",
          taxonomicStatus: normalizeGbifStatus(synonym.taxonomicStatus),
          family: acceptedTaxon.family,
          genus: acceptedTaxon.genus,
          source: "GBIF Species API (synonyms)",
          acceptedScientificName: acceptedTaxon.scientificName,
          usageKey: candidate.acceptedTaxonKey
        });
        synonymCount += 1;
      }
    } catch (error) {
      failed += 1;
      addIssue(context, {
        stage: "fetch-gbif-species",
        level: "error",
        message: `抓取 GBIF Species 详情失败: ${candidate.scientificName}`,
        detail: error instanceof Error ? error.message : "未知异常"
      });
    }
  }

  writeJson(outputPath, {
    metadata: {
      source: "GBIF Species API",
      fetchedAt: new Date().toISOString(),
      count: rows.length,
      acceptedCount,
      synonymCount,
      failed,
      strict,
      runId: timestampTag(),
      selectedGenera: selected.selectedGenera,
      selectedFamilies: Array.from(TARGET_FAMILIES),
      selectedFromOccurrence: selected.candidates.length
    },
    rows
  });

  console.log(`[fetch-gbif-species] 完成，accepted=${acceptedCount}，synonym=${synonymCount}，失败=${failed}`);

  return {
    file: outputPath,
    count: rows.length,
    failed,
    acceptedCount,
    synonymCount,
    selectedGenera: selected.selectedGenera
  } satisfies FetchGbifSpeciesResult;
}

function selectCandidateSpecies(
  occurrenceRows: RawOccurrenceRecord[],
  limits: { maxAcceptedSpecies: number; minAcceptedSpecies: number; maxGenera: number; minOccurrenceCount: number }
) {
  const bySpecies = new Map<string, CandidateSpecies>();

  for (const row of occurrenceRows) {
    const acceptedTaxonKey = row.acceptedTaxonKey || row.taxonKey;
    const scientificName = normalizeText(row.acceptedScientificName || row.scientificName);
    const family = normalizeText(row.family);
    const genus = normalizeText(row.genus);

    if (!acceptedTaxonKey || !scientificName || scientificName.split(" ").length < 2) {
      continue;
    }

    if (!family || !TARGET_FAMILIES.has(family) || !genus) {
      continue;
    }

    const key = `${acceptedTaxonKey}__${scientificName}`;
    const current = bySpecies.get(key) ?? {
      acceptedTaxonKey,
      scientificName,
      family,
      genus,
      occurrenceCount: 0
    };

    current.occurrenceCount += 1;
    bySpecies.set(key, current);
  }

  const allCandidates = Array.from(bySpecies.values())
    .filter((item) => item.occurrenceCount >= limits.minOccurrenceCount)
    .sort(
    (a, b) => b.occurrenceCount - a.occurrenceCount || a.scientificName.localeCompare(b.scientificName)
    );

  const genusCounts = new Map<string, number>();
  for (const item of allCandidates) {
    genusCounts.set(item.genus, (genusCounts.get(item.genus) ?? 0) + item.occurrenceCount);
  }

  const rankedGenera = Array.from(genusCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([genus]) => genus);

  let selectedGenera = new Set(rankedGenera.slice(0, limits.maxGenera));
  let selectedCandidates = allCandidates.filter((item) => selectedGenera.has(item.genus)).slice(0, limits.maxAcceptedSpecies);

  if (selectedCandidates.length < limits.minAcceptedSpecies) {
    selectedGenera = new Set(rankedGenera);
    selectedCandidates = Array.from(bySpecies.values())
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount || a.scientificName.localeCompare(b.scientificName))
      .slice(0, limits.maxAcceptedSpecies);
  }

  return {
    selectedGenera: new Set(selectedCandidates.map((item) => item.genus)).size,
    candidates: selectedCandidates
  };
}

function normalizeGbifStatus(status?: string) {
  const normalized = normalizeText(status).toLowerCase();
  if (normalized.includes("accepted")) {
    return "accepted";
  }

  if (normalized.includes("synonym")) {
    return "synonym";
  }

  if (normalized.includes("misapplied")) {
    return "misapplied";
  }

  return "unresolved";
}

function normalizeLanguage(value?: string) {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) {
    return "und";
  }

  if (["zho", "chi", "cmn", "cn"].includes(normalized)) {
    return "zh";
  }

  return normalized;
}

function normalizeText(value?: string) {
  return (value ?? "").trim();
}

async function requestJson<T>(url: string, retries = 3, timeoutMs = 20000): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "butterfly-site/first-batch-build"
        },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await wait(500 * attempt);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("请求失败");
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await fetchGbifSpeciesRaw({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
