import { isDirectRun, parseBuildOptions } from "./dataset-utils";
import { runFullBuild } from "./run-full-build";

export async function buildButterflyDataset(options?: { strict?: boolean }) {
  return runFullBuild(options);
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await buildButterflyDataset({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
