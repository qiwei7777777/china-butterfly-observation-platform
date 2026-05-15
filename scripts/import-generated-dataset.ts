import { spawnSync } from "node:child_process";

import { isDirectRun, parseBuildOptions } from "./dataset-utils";

export async function importGeneratedDataset(options?: { strict?: boolean }) {
  const strict = options?.strict ?? false;
  const strictArgs = strict ? ["--strict"] : [];

  runNpmScript("import:regions", ["data/generated/regions.csv", ...strictArgs]);
  runNpmScript("import:taxa", ["data/generated/taxa.csv", ...strictArgs]);
  runNpmScript("import:vernacular", ["data/generated/vernacular_names.csv", ...strictArgs]);
  runNpmScript("import:distribution", ["data/generated/distribution.csv", ...strictArgs]);
  runNpmScript("link:synonyms", []);

  console.log("[import-generated-dataset] 导入完成");
}

function runNpmScript(script: string, args: string[]) {
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const commandArgs = ["run", script, "--", ...args];
  console.log(`[import-generated-dataset] 执行: ${npmCommand} ${commandArgs.join(" ")}`);

  const result = spawnSync(npmCommand, commandArgs, {
    stdio: "inherit",
    shell: process.platform === "win32"
  });

  if (result.status !== 0) {
    throw new Error(`执行失败: npm run ${script}`);
  }
}

async function main() {
  const options = parseBuildOptions(process.argv.slice(2));
  await importGeneratedDataset({ strict: options.strict });
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
