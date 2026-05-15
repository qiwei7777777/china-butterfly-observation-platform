import { CHINA_PROVINCES, CHINA_REGION } from "./china-regions";
import { ensureDataDirs, isDirectRun, parseBuildOptions, writeCsv } from "./dataset-utils";

export async function buildRegions(options?: { outputPath?: string }) {
  ensureDataDirs();
  const outputPath = options?.outputPath ?? "data/generated/regions.csv";

  const rows: Array<Record<string, string>> = [CHINA_REGION as Record<string, string>];
  for (const province of CHINA_PROVINCES) {
    rows.push({
      regionName: province.regionName,
      regionCode: province.regionCode,
      regionLevel: "province",
      parentRegionName: "中国"
    });
  }

  writeCsv(outputPath, ["regionName", "regionCode", "regionLevel", "parentRegionName"], rows);
  console.log(`[build-regions] 已生成 ${outputPath}，共 ${rows.length} 条`);

  return {
    file: outputPath,
    count: rows.length
  };
}

async function main() {
  parseBuildOptions(process.argv.slice(2));
  await buildRegions();
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
