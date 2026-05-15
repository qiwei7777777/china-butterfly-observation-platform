import fs from "node:fs";
import path from "node:path";

import { parseCsv } from "./csv";
import { isDirectRun, writeJson } from "./dataset-utils";

export async function reviewFirstBatchV2() {
  const taxa = parseCsv("data/generated/taxa.csv");
  const distribution = parseCsv("data/generated/distribution.csv");
  const vernacular = parseCsv("data/generated/vernacular_names.csv");

  const summary = {
    generatedAt: new Date().toISOString(),
    acceptedSpecies: taxa.filter((row) => row.taxonomicStatus === "accepted").length,
    synonymRows: taxa.filter((row) => row.taxonomicStatus !== "accepted").length,
    distributionRows: distribution.length,
    mappedProvinceCount: new Set(distribution.map((row) => row.regionName)).size,
    chineseVernacularCount: vernacular.filter((row) => row.languageCode === "zh").length,
    reportCounts: {
      taxaReviewNeeded: readCount("data/reports/taxa_review_needed.json"),
      nonChinaTaxaCandidates: readCount("data/reports/non_china_taxa_candidates.json"),
      chineseNameGaps: readCount("data/reports/chinese_name_gaps.json"),
      unmappedRegionAliases: readCount("data/reports/unmapped_region_aliases.json"),
      outsideChinaDistributionRows: readCount("data/reports/outside_china_distribution_rows.json"),
      unmatchedDistributionTaxa: readCount("data/reports/unmatched_distribution_taxa.json")
    }
  };

  writeJson("data/reports/dataset-review-v2.json", summary);
  console.log("[review-first-batch-v2] 完成，报告已输出 data/reports/dataset-review-v2.json");
  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

function readCount(filePath: string) {
  try {
    const payload = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), filePath), "utf8")) as { count?: number };
    return Number(payload.count ?? 0);
  } catch {
    return 0;
  }
}

if (isDirectRun(import.meta.url)) {
  reviewFirstBatchV2().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
