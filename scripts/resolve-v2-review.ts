import type { RawTaxonRecord } from "./dataset-types";
import { canonicalizeScientificName, normalizeText, scientificNameKey } from "./name-utils";
import { readJson, writeJson } from "./dataset-utils";

type ReviewRow = {
  scientificName: string;
  canonicalName: string;
  family?: string;
  genus?: string;
  occurrenceCount?: number;
  mappedProvinceCount?: number;
  outsideChinaCount?: number;
  rawRegionSamples?: string[];
  reasons?: string[];
};

type UnmatchedRow = {
  scientificName: string;
  canonicalName?: string;
  stateProvince?: string;
};

type TaxaIntermediate = {
  acceptedRows?: RawTaxonRecord[];
  synonymRows?: RawTaxonRecord[];
};

function buildTaxonomyMaps() {
  const intermediate = readJson<TaxaIntermediate>("data/intermediate/taxa_normalized.json");
  const acceptedByKey = new Map<string, RawTaxonRecord>();
  const synonymByKey = new Map<string, RawTaxonRecord>();
  const synonymToAccepted = new Map<string, string>();

  for (const row of intermediate.acceptedRows ?? []) {
    acceptedByKey.set(scientificNameKey(row.scientificName), row);
    acceptedByKey.set(scientificNameKey(row.canonicalName), row);
  }

  for (const row of intermediate.synonymRows ?? []) {
    synonymByKey.set(scientificNameKey(row.scientificName), row);
    synonymByKey.set(scientificNameKey(row.canonicalName), row);
    if (row.acceptedScientificName) {
      synonymToAccepted.set(scientificNameKey(row.scientificName), row.acceptedScientificName);
      synonymToAccepted.set(scientificNameKey(row.canonicalName), row.acceptedScientificName);
    }
  }

  return { acceptedByKey, synonymByKey, synonymToAccepted };
}

function resolveReviewRows(rows: ReviewRow[]) {
  const highPriorityRemove: ReviewRow[] = [];
  const manualReview: ReviewRow[] = [];
  const testCandidate: ReviewRow[] = [];

  for (const row of rows) {
    const occurrenceCount = Number(row.occurrenceCount ?? 0);
    const mappedProvinceCount = Number(row.mappedProvinceCount ?? 0);
    const outsideChinaCount = Number(row.outsideChinaCount ?? 0);

    if (occurrenceCount === 0 || mappedProvinceCount === 0) {
      highPriorityRemove.push({
        ...row,
        reasons: [...(row.reasons ?? []), "建议从正式主库候选中剔除"]
      });
      continue;
    }

    if (outsideChinaCount > 0) {
      manualReview.push({
        ...row,
        reasons: [...(row.reasons ?? []), "存在非中国区域痕迹，建议人工复核"]
      });
      continue;
    }

    testCandidate.push({
      ...row,
      reasons: [...(row.reasons ?? []), "可保留为测试库候选，待后续补充更多 occurrence 或文献支撑"]
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      originalCount: rows.length,
      highPriorityRemoveCount: highPriorityRemove.length,
      manualReviewCount: manualReview.length,
      testCandidateCount: testCandidate.length
    },
    highPriorityRemove,
    manualReview,
    testCandidate
  };
}

function resolveUnmatchedRows(rows: UnmatchedRow[]) {
  const taxonomy = buildTaxonomyMaps();
  const resolved: Array<Record<string, unknown>> = [];
  const unresolved: Array<Record<string, unknown>> = [];
  const byResolutionType = new Map<string, number>();

  for (const row of rows) {
    const scientificName = normalizeText(row.scientificName);
    const canonicalName = normalizeText(row.canonicalName) || canonicalizeScientificName(scientificName);
    const scientificKey = scientificNameKey(scientificName);
    const canonicalKey = scientificNameKey(canonicalName);
    const tokens = canonicalName.split(/\s+/).filter(Boolean);
    let resolutionType = "";
    let matchedAccepted = "";
    let matchedSynonym = "";
    let notes = "";

    const acceptedMatch = taxonomy.acceptedByKey.get(scientificKey) ?? taxonomy.acceptedByKey.get(canonicalKey);
    if (acceptedMatch) {
      resolutionType = "canonical_to_accepted";
      matchedAccepted = acceptedMatch.scientificName;
      notes = "canonicalName 可直接落到 accepted species";
    } else {
      const synonymMatch = taxonomy.synonymByKey.get(scientificKey) ?? taxonomy.synonymByKey.get(canonicalKey);
      const acceptedFromSynonym = taxonomy.synonymToAccepted.get(scientificKey) ?? taxonomy.synonymToAccepted.get(canonicalKey);
      if (synonymMatch && acceptedFromSynonym) {
        resolutionType = "synonym_to_accepted";
        matchedSynonym = synonymMatch.scientificName;
        matchedAccepted = acceptedFromSynonym;
        notes = "可经 synonym -> accepted 链接归并";
      } else if (tokens.length >= 3) {
        const speciesKey = `${tokens[0]} ${tokens[1]}`.toLowerCase();
        const speciesMatch = taxonomy.acceptedByKey.get(speciesKey);
        if (speciesMatch) {
          resolutionType = "subspecies_to_species";
          matchedAccepted = speciesMatch.scientificName;
          notes = "当前为亚种/变型写法，可先回落到 species 级 accepted";
        }
      } else if (tokens.length === 1) {
        resolutionType = "genus_level_record";
        notes = "当前为属级记录，不应直接写入 species 分布";
      }
    }

    const output = {
      scientificName,
      canonicalName,
      stateProvince: row.stateProvince ?? "",
      resolutionType: resolutionType || "unresolved",
      matchedAcceptedScientificName: matchedAccepted || undefined,
      matchedSynonymScientificName: matchedSynonym || undefined,
      notes
    };

    if (resolutionType) {
      resolved.push(output);
      byResolutionType.set(resolutionType, (byResolutionType.get(resolutionType) ?? 0) + 1);
    } else {
      unresolved.push(output);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      originalCount: rows.length,
      resolvedCount: resolved.length,
      unresolvedCount: unresolved.length,
      resolutionBreakdown: Object.fromEntries(byResolutionType)
    },
    resolved,
    unresolved
  };
}

async function main() {
  const reviewPayload = readJson<{ rows?: ReviewRow[] }>("data/reports/taxa_review_needed.json");
  const unmatchedPayload = readJson<{ rows?: UnmatchedRow[] }>("data/reports/unmatched_distribution_taxa.json");

  const reviewResolution = resolveReviewRows(reviewPayload.rows ?? []);
  const unmatchedResolution = resolveUnmatchedRows(unmatchedPayload.rows ?? []);

  writeJson("data/reports/taxa_review_resolution.json", reviewResolution);
  writeJson("data/reports/unmatched_distribution_resolution.json", unmatchedResolution);

  console.log(
    JSON.stringify(
      {
        taxaReviewResolution: reviewResolution.summary,
        unmatchedDistributionResolution: unmatchedResolution.summary
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
