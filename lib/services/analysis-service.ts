import { prisma } from "@/lib/prisma";
import { withDbFallback } from "@/lib/services/fallback";
import { mapRegion, mapTaxon } from "@/lib/services/serializers";
import type { RegionOverlap } from "@/lib/types";

export async function buildRegionOverlap(
  regionAId: string,
  regionBId: string
): Promise<RegionOverlap | null> {
  return withDbFallback(
    async () => {
      const [regionA, regionB] = await Promise.all([
        prisma.administrativeRegion.findUnique({ where: { id: regionAId } }),
        prisma.administrativeRegion.findUnique({ where: { id: regionBId } })
      ]);

      if (!regionA || !regionB) {
        return null;
      }

      const [taxaA, taxaB] = await Promise.all([
        prisma.taxon.findMany({
          where: {
            taxonomicStatus: "accepted",
            taxonRank: "species",
            distributions: {
              some: { regionId: regionAId }
            }
          }
        }),
        prisma.taxon.findMany({
          where: {
            taxonomicStatus: "accepted",
            taxonRank: "species",
            distributions: {
              some: { regionId: regionBId }
            }
          }
        })
      ]);

      const aById = new Map(taxaA.map((item) => [item.id, item]));
      const bById = new Map(taxaB.map((item) => [item.id, item]));

      const overlapTaxa = taxaA.filter((item) => bById.has(item.id)).map(mapTaxon);
      const uniqueToA = taxaA.filter((item) => !bById.has(item.id)).map(mapTaxon);
      const uniqueToB = taxaB.filter((item) => !aById.has(item.id)).map(mapTaxon);

      return {
        regionA: mapRegion(regionA),
        regionB: mapRegion(regionB),
        overlapTaxa,
        uniqueToA,
        uniqueToB,
        overlapCount: overlapTaxa.length,
        uniqueCountA: uniqueToA.length,
        uniqueCountB: uniqueToB.length
      };
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.buildRegionOverlap(regionAId, regionBId);
    }
  );
}
