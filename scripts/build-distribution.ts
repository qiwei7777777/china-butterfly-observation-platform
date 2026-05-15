import { fetchGbifOccurrenceRaw } from "./fetch-gbif-occurrence";
import { normalizeDistribution } from "./normalize-distribution";
import { isDirectRun, parseBuildOptions } from "./dataset-utils";

export async function buildDistribution(options?: { strict?: boolean }) {
  const strict = options?.strict ?? false;

  const occurrence = await fetchGbifOccurrenceRaw({ strict });
  const normalized = await normalizeDistribution({ strict });

  return {
    rawSources: [occurrence.file],
    generatedFiles: normalized.generatedFiles,
    distributionRows: normalized.distributionCount,
    failedCount: occurrence.failed
  };
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  const result = await buildDistribution({ strict: options.strict });
  console.log("[build-distribution] 完成");
  console.log(JSON.stringify(result, null, 2));
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
