import { isDirectRun, parseBuildOptions } from "./dataset-utils";
import { buildFirstBatchDataset } from "./build-first-batch-dataset";

export async function runFullBuild(options?: { strict?: boolean }) {
  return buildFirstBatchDataset(options);
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await runFullBuild({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
