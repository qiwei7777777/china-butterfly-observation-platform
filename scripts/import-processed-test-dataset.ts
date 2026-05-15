import { RegionLevel, TaxonRank, TaxonomicStatus, DistributionStatus, PrismaClient } from "@prisma/client";

import { parseCsv, toOptional } from "./csv";

const prisma = new PrismaClient();

const TEST_SOURCE_TAG = "GBIF_PIPELINE_TEST";

type RegionCsvRow = {
  name: string;
  slug: string;
  level: string;
  parentName: string;
  source: string;
};

type TaxonCsvRow = {
  scientificName: string;
  canonicalName: string;
  rank: string;
  status: string;
  family: string;
  genus: string;
  species: string;
  source: string;
  gbifTaxonKey: string;
  acceptedGbifTaxonKey: string;
};

type VernacularCsvRow = {
  scientificName: string;
  canonicalName: string;
  language: string;
  name: string;
  isPreferred: string;
  source: string;
};

type DistributionCsvRow = {
  canonicalName: string;
  province: string;
  city: string;
  county: string;
  recordCount: string;
  firstObservedAt: string;
  lastObservedAt: string;
  source: string;
  evidenceType: string;
};

type ImportSummary = {
  gaps: string[];
  regions: Record<string, number>;
  taxaAccepted: Record<string, number>;
  taxaSynonym: Record<string, number>;
  vernacular: Record<string, number>;
  distribution: Record<string, number>;
  databaseCountsBefore: Record<string, number>;
  databaseCountsAfter: Record<string, number>;
  apiReadiness: Record<string, number>;
};

function normalizeName(value: string | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function normalizeLevel(raw: string): RegionLevel | null {
  const value = raw.trim().toLowerCase();
  if (value === "province") return RegionLevel.province;
  if (value === "city") return RegionLevel.city;
  if (value === "county") return RegionLevel.county;
  if (value === "country") return RegionLevel.country;
  return null;
}

function normalizeRank(raw: string, fallbackSpecies: string, fallbackGenus: string): TaxonRank | null {
  const value = raw.trim().toLowerCase();
  if (value === "species") return TaxonRank.species;
  if (value === "subspecies") return TaxonRank.subspecies;
  if (value === "genus") return TaxonRank.genus;
  if (value === "family") return TaxonRank.family;
  if (value === "form" || value === "variety" || value === "unranked") {
    if (fallbackSpecies.trim()) {
      return TaxonRank.species;
    }
    if (fallbackGenus.trim()) {
      return TaxonRank.genus;
    }
    return null;
  }
  return null;
}

function asBool(raw: string) {
  return raw.trim().toLowerCase() === "true";
}

async function getDatabaseCounts() {
  const [regions, taxa, acceptedSpecies, synonyms, vernacular, distributions] = await Promise.all([
    prisma.administrativeRegion.count(),
    prisma.taxon.count(),
    prisma.taxon.count({ where: { taxonomicStatus: TaxonomicStatus.accepted, taxonRank: TaxonRank.species } }),
    prisma.taxon.count({ where: { taxonomicStatus: TaxonomicStatus.synonym } }),
    prisma.vernacularName.count(),
    prisma.taxonDistribution.count(),
  ]);
  return { regions, taxa, acceptedSpecies, synonyms, vernacular, distributions };
}

async function ensureBaseOrderNode() {
  const existing = await prisma.taxon.findFirst({
    where: { scientificName: "Lepidoptera", taxonomicStatus: TaxonomicStatus.accepted },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.taxon.create({
    data: {
      scientificName: "Lepidoptera",
      canonicalName: "Lepidoptera",
      taxonRank: TaxonRank.order,
      taxonomicStatus: TaxonomicStatus.accepted,
      kingdom: "Animalia",
      phylum: "Arthropoda",
      className: "Insecta",
      orderName: "Lepidoptera",
      superfamily: "Papilionoidea",
      isButterfly: true,
      nameAccordingTo: TEST_SOURCE_TAG,
    },
    select: { id: true },
  });
  return created.id;
}

async function importRegions(rows: RegionCsvRow[]) {
  const summary = { created: 0, reused: 0, skippedBadLevel: 0, parentMissing: 0 };
  const byLevel = new Map<RegionLevel, RegionCsvRow[]>();
  const chinaRoot = await prisma.administrativeRegion.upsert({
    where: { regionCode: "china-root" },
    update: { isActive: true },
    create: {
      regionName: "China",
      regionCode: "china-root",
      regionLevel: RegionLevel.country,
      isActive: true,
      sortOrder: 0,
    },
    select: { id: true },
  });

  for (const row of rows) {
    const level = normalizeLevel(row.level);
    if (!level) {
      summary.skippedBadLevel += 1;
      continue;
    }
    if (!byLevel.has(level)) {
      byLevel.set(level, []);
    }
    byLevel.get(level)!.push(row);
  }

  const processOrder: RegionLevel[] = [RegionLevel.country, RegionLevel.province, RegionLevel.city, RegionLevel.county];
  for (const level of processOrder) {
    const levelRows = byLevel.get(level) ?? [];
    for (const row of levelRows) {
      const regionName = row.name.trim();
      if (!regionName) {
        continue;
      }

      let parentRegionId: string | null = null;
      const parentName = row.parentName.trim();
      if (parentName) {
        if (normalizeName(parentName) === "china") {
          parentRegionId = chinaRoot.id;
        } else {
          const parentCandidates = await prisma.administrativeRegion.findMany({
            where: { regionName: parentName, isActive: true },
            orderBy: { regionLevel: "asc" },
            select: { id: true },
          });
          if (parentCandidates.length === 0) {
            summary.parentMissing += 1;
            continue;
          }
          parentRegionId = parentCandidates[0].id;
        }
      }

      const existing = await prisma.administrativeRegion.findFirst({
        where: { parentRegionId, regionName, regionLevel: level },
        select: { id: true },
      });

      if (existing) {
        summary.reused += 1;
      } else {
        try {
          await prisma.administrativeRegion.create({
            data: {
              parentRegionId,
              regionName,
              regionLevel: level,
              isActive: true,
              regionCode: toOptional(row.slug),
            },
          });
        } catch {
          // Some processed rows may share the same slug; fallback to nullable regionCode.
          await prisma.administrativeRegion.create({
            data: {
              parentRegionId,
              regionName,
              regionLevel: level,
              isActive: true,
            },
          });
        }
        summary.created += 1;
      }
    }
  }
  return summary;
}

async function ensureFamilyAndGenus(orderNodeId: string, family: string, genus: string) {
  const familyName = family.trim();
  const genusName = genus.trim();

  let familyId: string | null = null;
  if (familyName) {
    const familyNode = await prisma.taxon.findFirst({
      where: {
        scientificName: familyName,
        taxonomicStatus: TaxonomicStatus.accepted,
      },
      select: { id: true },
    });
    if (familyNode) {
      familyId = familyNode.id;
    } else {
      const created = await prisma.taxon.create({
        data: {
          scientificName: familyName,
          canonicalName: familyName,
          taxonRank: TaxonRank.family,
          taxonomicStatus: TaxonomicStatus.accepted,
          parentTaxonId: orderNodeId,
          kingdom: "Animalia",
          phylum: "Arthropoda",
          className: "Insecta",
          orderName: "Lepidoptera",
          superfamily: "Papilionoidea",
          family: familyName,
          isButterfly: true,
          nameAccordingTo: TEST_SOURCE_TAG,
        },
        select: { id: true },
      });
      familyId = created.id;
    }
  }

  let genusId: string | null = null;
  if (genusName) {
    const genusNode = await prisma.taxon.findFirst({
      where: {
        scientificName: genusName,
        taxonomicStatus: TaxonomicStatus.accepted,
      },
      select: { id: true },
    });
    if (genusNode) {
      genusId = genusNode.id;
    } else {
      const created = await prisma.taxon.create({
        data: {
          scientificName: genusName,
          canonicalName: genusName,
          taxonRank: TaxonRank.genus,
          taxonomicStatus: TaxonomicStatus.accepted,
          parentTaxonId: familyId ?? orderNodeId,
          kingdom: "Animalia",
          phylum: "Arthropoda",
          className: "Insecta",
          orderName: "Lepidoptera",
          superfamily: "Papilionoidea",
          family: familyName || null,
          genus: genusName,
          isButterfly: true,
          nameAccordingTo: TEST_SOURCE_TAG,
        },
        select: { id: true },
      });
      genusId = created.id;
    }
  }

  return { familyId, genusId };
}

async function importAcceptedTaxa(rows: TaxonCsvRow[], orderNodeId: string) {
  const summary = { created: 0, reused: 0, skippedBadRank: 0 };
  const acceptedIdsByCanonical = new Map<string, string>();
  const acceptedIdsByScientific = new Map<string, string>();

  for (const row of rows) {
    const rank = normalizeRank(row.rank, row.species, row.genus);
    if (!rank) {
      summary.skippedBadRank += 1;
      continue;
    }
    const scientificName = row.scientificName.trim();
    if (!scientificName) {
      continue;
    }

    const { genusId } = await ensureFamilyAndGenus(orderNodeId, row.family, row.genus);
    const existing = await prisma.taxon.findFirst({
      where: { scientificName, taxonomicStatus: TaxonomicStatus.accepted },
      select: { id: true, canonicalName: true },
    });

    let taxonId = "";
    if (existing) {
      taxonId = existing.id;
      summary.reused += 1;
      if (!existing.canonicalName && row.canonicalName.trim()) {
        await prisma.taxon.update({
          where: { id: existing.id },
          data: { canonicalName: row.canonicalName.trim() },
        });
      }
    } else {
      const created = await prisma.taxon.create({
        data: {
          scientificName,
          canonicalName: row.canonicalName.trim() || scientificName,
          taxonRank: rank,
          taxonomicStatus: TaxonomicStatus.accepted,
          parentTaxonId: genusId ?? orderNodeId,
          kingdom: "Animalia",
          phylum: "Arthropoda",
          className: "Insecta",
          orderName: "Lepidoptera",
          superfamily: "Papilionoidea",
          family: toOptional(row.family),
          genus: toOptional(row.genus),
          specificEpithet: toOptional(row.species),
          taxonID: toOptional(row.gbifTaxonKey),
          nameAccordingTo: TEST_SOURCE_TAG,
          isButterfly: true,
        },
        select: { id: true },
      });
      taxonId = created.id;
      summary.created += 1;
    }

    acceptedIdsByCanonical.set(normalizeName(row.canonicalName || scientificName), taxonId);
    acceptedIdsByScientific.set(normalizeName(scientificName), taxonId);
  }

  return { summary, acceptedIdsByCanonical, acceptedIdsByScientific };
}

async function importSynonyms(
  rows: TaxonCsvRow[],
  orderNodeId: string,
  acceptedIdsByCanonical: Map<string, string>,
  acceptedIdsByScientific: Map<string, string>
) {
  const summary = { created: 0, reused: 0, linked: 0, unlinked: 0, skippedBadRank: 0 };

  for (const row of rows) {
    const rank = normalizeRank(row.rank, row.species, row.genus);
    if (!rank) {
      summary.skippedBadRank += 1;
      continue;
    }
    const scientificName = row.scientificName.trim();
    if (!scientificName) {
      continue;
    }

    const { genusId } = await ensureFamilyAndGenus(orderNodeId, row.family, row.genus);
    let synonym = await prisma.taxon.findFirst({
      where: { scientificName, taxonomicStatus: TaxonomicStatus.synonym },
      select: { id: true, acceptedTaxonId: true },
    });

    if (!synonym) {
      synonym = await prisma.taxon.create({
        data: {
          scientificName,
          canonicalName: row.canonicalName.trim() || scientificName,
          taxonRank: rank,
          taxonomicStatus: TaxonomicStatus.synonym,
          parentTaxonId: genusId ?? orderNodeId,
          kingdom: "Animalia",
          phylum: "Arthropoda",
          className: "Insecta",
          orderName: "Lepidoptera",
          superfamily: "Papilionoidea",
          family: toOptional(row.family),
          genus: toOptional(row.genus),
          specificEpithet: toOptional(row.species),
          taxonID: toOptional(row.gbifTaxonKey),
          nameAccordingTo: TEST_SOURCE_TAG,
          isButterfly: true,
        },
        select: { id: true, acceptedTaxonId: true },
      });
      summary.created += 1;
    } else {
      summary.reused += 1;
    }

    const acceptedCandidateId =
      acceptedIdsByCanonical.get(normalizeName(row.canonicalName)) ??
      acceptedIdsByScientific.get(normalizeName(row.canonicalName)) ??
      null;

    if (!acceptedCandidateId) {
      summary.unlinked += 1;
      continue;
    }

    if (synonym.acceptedTaxonId !== acceptedCandidateId) {
      await prisma.taxon.update({
        where: { id: synonym.id },
        data: { acceptedTaxonId: acceptedCandidateId },
      });
    }
    summary.linked += 1;
  }

  return summary;
}

async function importVernacular(rows: VernacularCsvRow[]) {
  const summary = { created: 0, updated: 0, missingTaxon: 0 };

  for (const row of rows) {
    const scientificName = row.scientificName.trim();
    const canonicalName = row.canonicalName.trim();
    const language = row.language.trim() || "unknown";
    const name = row.name.trim();
    if (!name) {
      continue;
    }

    const taxon =
      (await prisma.taxon.findFirst({
        where: { scientificName },
        select: { id: true },
      })) ??
      (await prisma.taxon.findFirst({
        where: { canonicalName },
        select: { id: true },
      }));

    if (!taxon) {
      summary.missingTaxon += 1;
      continue;
    }

    const existed = await prisma.vernacularName.findUnique({
      where: {
        taxonId_languageCode_vernacularName: {
          taxonId: taxon.id,
          languageCode: language,
          vernacularName: name,
        },
      },
      select: { id: true },
    });

    await prisma.vernacularName.upsert({
      where: {
        taxonId_languageCode_vernacularName: {
          taxonId: taxon.id,
          languageCode: language,
          vernacularName: name,
        },
      },
      update: {
        isPreferred: asBool(row.isPreferred),
        source: row.source.trim() || TEST_SOURCE_TAG,
      },
      create: {
        taxonId: taxon.id,
        languageCode: language,
        vernacularName: name,
        isPreferred: asBool(row.isPreferred),
        source: row.source.trim() || TEST_SOURCE_TAG,
      },
    });

    if (existed) {
      summary.updated += 1;
    } else {
      summary.created += 1;
    }
  }

  return summary;
}

async function resolveRegionId(row: DistributionCsvRow) {
  const county = row.county.trim();
  const city = row.city.trim();
  const province = row.province.trim();

  if (county) {
    const countyCandidates = await prisma.administrativeRegion.findMany({
      where: { regionName: county, regionLevel: RegionLevel.county, isActive: true },
      select: { id: true, parentRegionId: true },
    });
    if (countyCandidates.length === 1) {
      return countyCandidates[0].id;
    }
    if (countyCandidates.length > 1 && city) {
      const cityNode = await prisma.administrativeRegion.findFirst({
        where: { regionName: city, regionLevel: RegionLevel.city, isActive: true },
        select: { id: true },
      });
      if (cityNode) {
        const exact = countyCandidates.find((item) => item.parentRegionId === cityNode.id);
        if (exact) {
          return exact.id;
        }
      }
    }
  }

  if (city) {
    const cityCandidates = await prisma.administrativeRegion.findMany({
      where: { regionName: city, regionLevel: RegionLevel.city, isActive: true },
      select: { id: true, parentRegionId: true },
    });
    if (cityCandidates.length === 1) {
      return cityCandidates[0].id;
    }
    if (cityCandidates.length > 1 && province) {
      const provinceNode = await prisma.administrativeRegion.findFirst({
        where: { regionName: province, regionLevel: RegionLevel.province, isActive: true },
        select: { id: true },
      });
      if (provinceNode) {
        const exact = cityCandidates.find((item) => item.parentRegionId === provinceNode.id);
        if (exact) {
          return exact.id;
        }
      }
    }
  }

  if (province) {
    const provinceNode = await prisma.administrativeRegion.findFirst({
      where: { regionName: province, regionLevel: RegionLevel.province, isActive: true },
      select: { id: true },
    });
    if (provinceNode) {
      return provinceNode.id;
    }
  }

  return null;
}

async function importDistribution(rows: DistributionCsvRow[], acceptedIdsByCanonical: Map<string, string>) {
  const summary = { upserted: 0, missingTaxon: 0, missingRegion: 0 };

  for (const row of rows) {
    const canonical = row.canonicalName.trim();
    if (!canonical) {
      continue;
    }

    let taxonId = acceptedIdsByCanonical.get(normalizeName(canonical)) ?? null;
    if (!taxonId) {
      const taxon = await prisma.taxon.findFirst({
        where: { canonicalName: canonical, taxonomicStatus: TaxonomicStatus.accepted },
        select: { id: true },
      });
      taxonId = taxon?.id ?? null;
    }
    if (!taxonId) {
      summary.missingTaxon += 1;
      continue;
    }

    const regionId = await resolveRegionId(row);
    if (!regionId) {
      summary.missingRegion += 1;
      continue;
    }

    const note = [
      `source=${row.source.trim() || "GBIF"}`,
      `evidenceType=${row.evidenceType.trim() || "occurrence_derived"}`,
      `recordCount=${row.recordCount.trim() || "0"}`,
      `firstObservedAt=${row.firstObservedAt.trim() || ""}`,
      `lastObservedAt=${row.lastObservedAt.trim() || ""}`,
      `importTag=${TEST_SOURCE_TAG}`,
    ].join("; ");

    await prisma.taxonDistribution.upsert({
      where: {
        taxonId_regionId: {
          taxonId,
          regionId,
        },
      },
      update: {
        distributionStatus: DistributionStatus.present,
        note,
      },
      create: {
        taxonId,
        regionId,
        distributionStatus: DistributionStatus.present,
        note,
      },
    });
    summary.upserted += 1;
  }

  return summary;
}

async function checkApiReadiness() {
  const [provinceCount, acceptedSpeciesCount, speciesWithDistribution, synonymLinkedCount] = await Promise.all([
    prisma.administrativeRegion.count({ where: { regionLevel: RegionLevel.province, isActive: true } }),
    prisma.taxon.count({ where: { taxonomicStatus: TaxonomicStatus.accepted, taxonRank: TaxonRank.species } }),
    prisma.taxon.count({
      where: {
        taxonomicStatus: TaxonomicStatus.accepted,
        taxonRank: TaxonRank.species,
        distributions: { some: {} },
      },
    }),
    prisma.taxon.count({
      where: {
        taxonomicStatus: TaxonomicStatus.synonym,
        acceptedTaxonId: { not: null },
      },
    }),
  ]);
  return { provinceCount, acceptedSpeciesCount, speciesWithDistribution, synonymLinkedCount };
}

function analyzeSchemaGaps() {
  const gaps: string[] = [];
  gaps.push("administrative_regions.csv 使用 `name/level/parentName`，现有 import-regions.ts 需要 `regionName/regionLevel/parentRegionName`。");
  gaps.push("taxon_accepted.csv 与 taxon_synonym.csv 使用 `rank/status`，现有 import-taxa.ts 需要 `taxonRank/taxonomicStatus`。");
  gaps.push("processed taxon 中含 `unranked/variety/form`，Prisma TaxonRank 枚举不支持，需要在导入时做最小归一化。");
  gaps.push("vernacular_names.csv 使用 `language/name`，现有 import-vernacular.ts 需要 `languageCode/vernacularName`。");
  gaps.push("taxon_distribution.csv 使用 `canonicalName + province/city/county`，现有 import-distribution.ts 需要 `scientificName + regionName`。");
  return gaps;
}

async function main() {
  const before = await getDatabaseCounts();
  const gaps = analyzeSchemaGaps();

  const regionRows = parseCsv("data/processed/administrative_regions.csv") as RegionCsvRow[];
  const acceptedRows = parseCsv("data/processed/taxon_accepted.csv") as TaxonCsvRow[];
  const synonymRows = parseCsv("data/processed/taxon_synonym.csv") as TaxonCsvRow[];
  const vernacularRows = parseCsv("data/processed/vernacular_names.csv") as VernacularCsvRow[];
  const distributionRows = parseCsv("data/processed/taxon_distribution.csv") as DistributionCsvRow[];

  const regionSummary = await importRegions(regionRows);
  const orderNodeId = await ensureBaseOrderNode();
  const acceptedResult = await importAcceptedTaxa(acceptedRows, orderNodeId);
  const synonymSummary = await importSynonyms(
    synonymRows,
    orderNodeId,
    acceptedResult.acceptedIdsByCanonical,
    acceptedResult.acceptedIdsByScientific
  );
  const vernacularSummary = await importVernacular(vernacularRows);
  const distributionSummary = await importDistribution(distributionRows, acceptedResult.acceptedIdsByCanonical);
  const after = await getDatabaseCounts();
  const apiReadiness = await checkApiReadiness();

  const summary: ImportSummary = {
    gaps,
    regions: regionSummary,
    taxaAccepted: acceptedResult.summary,
    taxaSynonym: synonymSummary,
    vernacular: vernacularSummary,
    distribution: distributionSummary,
    databaseCountsBefore: before,
    databaseCountsAfter: after,
    apiReadiness,
  };

  console.log(JSON.stringify(summary, null, 2));
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
