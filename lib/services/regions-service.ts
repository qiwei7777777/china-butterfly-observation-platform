import { prisma } from "@/lib/prisma";
import type { AdministrativeRegion, RegionProgress, Taxon } from "@/lib/types";
import { withDbFallback } from "@/lib/services/fallback";
import { mapRegion, mapTaxon } from "@/lib/services/serializers";

export async function listRegions(): Promise<AdministrativeRegion[]> {
  return withDbFallback(
    async () => {
      const rows = await prisma.administrativeRegion.findMany({
        where: { regionLevel: "province", isActive: true },
        orderBy: { sortOrder: "asc" }
      });
      return rows.map(mapRegion);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.regions.filter((item) => item.regionLevel === "province");
    }
  );
}

export async function getRegionById(id: string): Promise<AdministrativeRegion | null> {
  return withDbFallback(
    async () => {
      const region = await prisma.administrativeRegion.findUnique({ where: { id } });
      return region ? mapRegion(region) : null;
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getRegionById(id);
    }
  );
}

export async function getRegionTaxa(regionId: string): Promise<Taxon[]> {
  return withDbFallback(
    async () => {
      const rows = await prisma.taxon.findMany({
        where: {
          taxonomicStatus: "accepted",
          taxonRank: "species",
          distributions: {
            some: {
              regionId
            }
          }
        },
        orderBy: [{ family: "asc" }, { genus: "asc" }, { scientificName: "asc" }]
      });
      return rows.map(mapTaxon);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getRegionTaxa(regionId);
    }
  );
}

export async function getRegionProgress(regionId: string): Promise<RegionProgress | null> {
  return withDbFallback(
    async () => {
      const region = await prisma.administrativeRegion.findUnique({ where: { id: regionId } });
      if (!region) {
        return null;
      }

      const [checklistTaxaCount, observationEventCount, observationRecordCount, observedTaxaRows] = await Promise.all([
        prisma.taxonDistribution.count({
          where: {
            regionId,
            taxon: {
              taxonomicStatus: "accepted",
              taxonRank: "species"
            }
          }
        }),
        prisma.observationEvent.count({
          where: {
            regionId
          }
        }),
        prisma.observationRecord.count({
          where: {
            event: {
              regionId
            }
          }
        }),
        prisma.observationRecord.findMany({
          where: {
            event: {
              regionId
            },
            taxon: {
              taxonomicStatus: "accepted",
              taxonRank: "species"
            }
          },
          select: {
            taxonId: true
          },
          distinct: ["taxonId"]
        })
      ]);

      const observedTaxaCount = observedTaxaRows.length;

      return {
        region: mapRegion(region),
        checklistTaxaCount,
        observedTaxaCount,
        observationEventCount,
        observationRecordCount,
        completionRatio: checklistTaxaCount === 0 ? 0 : observedTaxaCount / checklistTaxaCount
      };
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getRegionProgress(regionId);
    }
  );
}
