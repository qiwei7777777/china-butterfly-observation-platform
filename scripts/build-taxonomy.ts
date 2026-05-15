import { isDirectRun, parseBuildOptions } from "./dataset-utils";
import { fetchColTaxaRaw } from "./fetch-col-taxa";
import { fetchGbifOccurrenceRaw } from "./fetch-gbif-occurrence";
import { fetchGbifSpeciesRaw } from "./fetch-gbif-species";
import { normalizeTaxa } from "./normalize-taxa";

export async function buildTaxonomy(options?: { strict?: boolean }) {
  const strict = options?.strict ?? false;

  const occurrenceResult = await fetchGbifOccurrenceRaw({ strict });
  const gbifResult = await fetchGbifSpeciesRaw({ strict });
  const colResult = await fetchColTaxaRaw({ strict });
  const normalized = await normalizeTaxa({ strict });

  return {
    rawSources: [occurrenceResult.file, colResult.file, gbifResult.file],
    generatedFiles: normalized.generatedFiles,
    taxonomyRows: normalized.taxaCount,
    vernacularRows: normalized.vernacularCount,
    failedCount: occurrenceResult.failed + colResult.failed + gbifResult.failed
  };
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  const result = await buildTaxonomy({ strict: options.strict });
  console.log("[build-taxonomy] 完成");
  console.log(JSON.stringify(result, null, 2));
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
