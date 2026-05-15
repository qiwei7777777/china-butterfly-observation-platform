import fs from "node:fs";

import { addIssue, createBuildContext, ensureDataDirs, isDirectRun, parseBuildOptions, readJson, timestampTag, writeJson } from "./dataset-utils";
import type { RawTaxonRecord } from "./dataset-types";
import { canonicalizeScientificName, normalizeText } from "./name-utils";

type FetchColResult = {
  file: string;
  count: number;
  failed: number;
  queried: number;
};

type ColSearchResponse = {
  result?: Array<{
    id?: string;
    classification?: Array<{ rank?: string; name?: string }>;
    usage?: {
      id?: string;
      status?: string;
      name?: {
        scientificName?: string;
        authorship?: string;
        rank?: string;
        genus?: string;
      };
      accepted?: {
        name?: {
          scientificName?: string;
        };
      };
    };
    names?: Array<{
      type?: string;
      language?: string;
      name?: string;
    }>;
  }>;
};
type ColSearchItem = NonNullable<ColSearchResponse["result"]>[number];

const DEFAULT_OUTPUT = "data/raw/col_taxa_raw.json";
const TARGET_FAMILIES = new Set(["Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Hesperiidae"]);

export async function fetchColTaxaRaw(options?: {
  strict?: boolean;
  gbifPath?: string;
  outputPath?: string;
  maxQueries?: number;
}) {
  const strict = options?.strict ?? false;
  const gbifPath = options?.gbifPath ?? "data/raw/gbif_species_raw.json";
  const outputPath = options?.outputPath ?? DEFAULT_OUTPUT;
  const maxQueries = Math.max(50, options?.maxQueries ?? 220);
  const context = createBuildContext(strict);

  ensureDataDirs();

  if (!fs.existsSync(gbifPath)) {
    addIssue(context, {
      stage: "fetch-col-taxa",
      level: "error",
      message: `缺少 GBIF 物种文件: ${gbifPath}`
    });
    writeJson(outputPath, { metadata: { source: "Catalogue of Life API", count: 0, failed: 1, strict, runId: timestampTag() }, rows: [] });
    return {
      file: outputPath,
      count: 0,
      failed: 1,
      queried: 0
    } satisfies FetchColResult;
  }

  const gbifPayload = readJson<{ rows?: RawTaxonRecord[] }>(gbifPath);
  const acceptedSpecies = (gbifPayload.rows ?? [])
    .filter((row) => (row.taxonRank ?? "").toLowerCase() === "species" && (row.taxonomicStatus ?? "").toLowerCase() === "accepted")
    .slice(0, maxQueries);

  const rows: RawTaxonRecord[] = [];
  let failed = 0;
  let queried = 0;

  for (const taxon of acceptedSpecies) {
    queried += 1;
    const scientificName = normalizeText(taxon.scientificName);
    if (!scientificName) {
      continue;
    }

    const url = `https://api.catalogueoflife.org/dataset/3LR/nameusage/search?q=${encodeURIComponent(scientificName)}&rank=SPECIES&limit=5`;

    try {
      const payload = await requestJson<ColSearchResponse>(url);
      const candidates = payload.result ?? [];
      const matched = pickBestColRecord(candidates, scientificName);

      if (!matched) {
        continue;
      }

      const family = getClassificationValue(matched.classification, "family");
      const order = getClassificationValue(matched.classification, "order");
      if (order !== "Lepidoptera") {
        continue;
      }

      if (family && !TARGET_FAMILIES.has(family)) {
        continue;
      }

      const usageName = normalizeText(matched.usage?.name?.scientificName || scientificName);
      const canonicalName = canonicalizeScientificName(usageName);
      const colTaxon: RawTaxonRecord = {
        scientificName: usageName,
        canonicalName,
        authorship: normalizeText(matched.usage?.name?.authorship),
        taxonRank: normalizeText(matched.usage?.name?.rank || "species").toLowerCase(),
        taxonomicStatus: normalizeColStatus(matched.usage?.status),
        family: family || normalizeText(taxon.family),
        genus: getClassificationValue(matched.classification, "genus") || normalizeText(taxon.genus),
        source: "Catalogue of Life API",
        sourceId: normalizeText(matched.id),
        acceptedScientificName: normalizeText(matched.usage?.accepted?.name?.scientificName),
        vernacularNames: []
      };

      for (const vn of matched.names ?? []) {
        const name = normalizeText(vn.name);
        if (!name) {
          continue;
        }

        const type = normalizeText(vn.type).toLowerCase();
        if (!type.includes("vernacular")) {
          continue;
        }

        colTaxon.vernacularNames?.push({
          languageCode: normalizeLanguage(vn.language),
          vernacularName: name,
          isPreferred: /[\u4e00-\u9fa5]/.test(name),
          source: "Catalogue of Life API"
        });
      }

      const zhName = colTaxon.vernacularNames?.find((item) => item.languageCode === "zh" || /[\u4e00-\u9fa5]/.test(item.vernacularName));
      if (zhName) {
        colTaxon.chineseName = zhName.vernacularName;
      }

      rows.push(colTaxon);
    } catch (error) {
      failed += 1;
      addIssue(context, {
        stage: "fetch-col-taxa",
        level: "error",
        message: `CoL 查询失败: ${scientificName}`,
        detail: error instanceof Error ? error.message : "未知异常"
      });
    }
  }

  writeJson(outputPath, {
    metadata: {
      source: "Catalogue of Life API",
      fetchedAt: new Date().toISOString(),
      count: rows.length,
      failed,
      queried,
      strict,
      runId: timestampTag()
    },
    rows
  });

  console.log(`[fetch-col-taxa] 完成，记录 ${rows.length} 条，失败 ${failed} 次`);

  return {
    file: outputPath,
    count: rows.length,
    failed,
    queried
  } satisfies FetchColResult;
}

function pickBestColRecord(records: ColSearchItem[] | undefined, targetScientificName: string) {
  const normalizedTarget = canonicalizeScientificName(targetScientificName).toLowerCase();

  for (const item of records ?? []) {
    const candidate = normalizeText(item.usage?.name?.scientificName);
    if (!candidate) {
      continue;
    }

    if (canonicalizeScientificName(candidate).toLowerCase() === normalizedTarget) {
      return item;
    }
  }

  return undefined;
}

function getClassificationValue(classification: Array<{ rank?: string; name?: string }> | undefined, rank: string) {
  for (const node of classification ?? []) {
    if ((node.rank ?? "").toLowerCase() === rank.toLowerCase()) {
      return normalizeText(node.name);
    }
  }
  return "";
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

function normalizeColStatus(status?: string) {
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
  await fetchColTaxaRaw({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
