import { addIssue, createBuildContext, ensureDataDirs, isDirectRun, parseBuildOptions, timestampTag, writeJson } from "./dataset-utils";
import type { RawOccurrenceRecord } from "./dataset-types";

type FetchOccurrenceResult = {
  file: string;
  count: number;
  failed: number;
  familySummary: Array<{ family: string; familyKey: number; occurrenceCount: number }>;
};

type GbifOccurrenceResponse = {
  endOfRecords?: boolean;
  results?: Array<{
    key?: number;
    scientificName?: string;
    acceptedScientificName?: string;
    taxonKey?: number;
    acceptedTaxonKey?: number;
    taxonRank?: string;
    countryCode?: string;
    stateProvince?: string;
    family?: string;
    familyKey?: number;
    genus?: string;
    genusKey?: number;
    locality?: string;
    decimalLatitude?: number;
    decimalLongitude?: number;
    eventDate?: string;
    basisOfRecord?: string;
    issue?: string[];
  }>;
};

const DEFAULT_OUTPUT = "data/raw/gbif_occurrence_raw.json";
const GBIF_OCCURRENCE_URL = "https://api.gbif.org/v1/occurrence/search";
const TARGET_FAMILIES = [
  { family: "Papilionidae", familyKey: 9417 },
  { family: "Pieridae", familyKey: 5481 },
  { family: "Nymphalidae", familyKey: 7017 },
  { family: "Lycaenidae", familyKey: 5473 },
  { family: "Hesperiidae", familyKey: 6953 }
] as const;

export async function fetchGbifOccurrenceRaw(options?: {
  strict?: boolean;
  pageLimit?: number;
  maxPerFamily?: number;
  outputPath?: string;
}) {
  const strict = options?.strict ?? false;
  const pageLimit = Math.min(300, Math.max(50, options?.pageLimit ?? 300));
  const maxPerFamily = Math.max(300, options?.maxPerFamily ?? 1800);
  const outputPath = options?.outputPath ?? DEFAULT_OUTPUT;
  const context = createBuildContext(strict);
  ensureDataDirs();

  const rows: RawOccurrenceRecord[] = [];
  const familySummary: Array<{ family: string; familyKey: number; occurrenceCount: number }> = [];
  let failed = 0;

  for (const target of TARGET_FAMILIES) {
    let offset = 0;
    let inserted = 0;

    while (inserted < maxPerFamily) {
      const url = `${GBIF_OCCURRENCE_URL}?country=CN&taxon_key=${target.familyKey}&hasCoordinate=true&limit=${pageLimit}&offset=${offset}`;

      try {
        const payload = await requestJson<GbifOccurrenceResponse>(url);
        const result = payload.results ?? [];

        if (result.length === 0) {
          break;
        }

        for (const item of result) {
          if (inserted >= maxPerFamily) {
            break;
          }

          rows.push({
            key: item.key,
            scientificName: item.scientificName,
            acceptedScientificName: item.acceptedScientificName,
            taxonKey: item.taxonKey,
            acceptedTaxonKey: item.acceptedTaxonKey,
            taxonRank: item.taxonRank,
            countryCode: item.countryCode,
            stateProvince: item.stateProvince,
            family: item.family,
            familyKey: item.familyKey,
            genus: item.genus,
            genusKey: item.genusKey,
            locality: item.locality,
            decimalLatitude: item.decimalLatitude,
            decimalLongitude: item.decimalLongitude,
            eventDate: item.eventDate,
            basisOfRecord: item.basisOfRecord,
            issue: item.issue,
            source: "GBIF Occurrence API"
          });

          inserted += 1;
        }

        if (payload.endOfRecords) {
          break;
        }

        offset += pageLimit;
      } catch (error) {
        failed += 1;
        addIssue(context, {
          stage: "fetch-gbif-occurrence",
          level: "error",
          message: `GBIF Occurrence 请求异常（${target.family}）`,
          detail: error instanceof Error ? error.message : "未知异常"
        });
        break;
      }
    }

    familySummary.push({
      family: target.family,
      familyKey: target.familyKey,
      occurrenceCount: inserted
    });
  }

  writeJson(outputPath, {
    metadata: {
      source: "GBIF Occurrence API",
      fetchedAt: new Date().toISOString(),
      count: rows.length,
      failed,
      strict,
      runId: timestampTag(),
      familySummary,
      filters: {
        country: "CN",
        hasCoordinate: true,
        maxPerFamily,
        pageLimit
      }
    },
    rows
  });

  console.log(`[fetch-gbif-occurrence] 完成，记录 ${rows.length} 条，失败 ${failed} 次`);

  return {
    file: outputPath,
    count: rows.length,
    failed,
    familySummary
  } satisfies FetchOccurrenceResult;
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
  await fetchGbifOccurrenceRaw({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
