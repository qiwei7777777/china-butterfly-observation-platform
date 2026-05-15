import { TaxonomicStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { Taxon, TaxonDetail, TaxonRank } from "@/lib/types";
import { withDbFallback } from "@/lib/services/fallback";
import { mapDescription, mapDistribution, mapEvent, mapMedia, mapRecord, mapReference, mapRegion, mapTaxon, mapTaxonReference, mapVernacular } from "@/lib/services/serializers";

export type SearchTaxaParams = {
  q?: string;
  rank?: TaxonRank | "";
  family?: string;
  genus?: string;
  regionId?: string;
  page?: number;
  pageSize?: number;
};

export type SearchTaxaResult = {
  items: Taxon[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function searchTaxa(params: SearchTaxaParams): Promise<SearchTaxaResult> {
  return withDbFallback(
    async () => {
      const page = params.page ?? 1;
      const pageSize = params.pageSize ?? 12;
      const q = params.q?.trim();

      const where = {
        taxonomicStatus: TaxonomicStatus.accepted,
        ...(params.rank ? { taxonRank: params.rank } : {}),
        ...(params.family ? { family: params.family } : {}),
        ...(params.genus ? { genus: params.genus } : {}),
        ...(params.regionId
          ? {
              distributions: {
                some: {
                  regionId: params.regionId
                }
              }
            }
          : {}),
        ...(q
          ? {
              OR: [
                { scientificName: { contains: q, mode: "insensitive" as const } },
                { canonicalName: { contains: q, mode: "insensitive" as const } },
                { chineseName: { contains: q, mode: "insensitive" as const } },
                { englishName: { contains: q, mode: "insensitive" as const } },
                { family: { contains: q, mode: "insensitive" as const } },
                { genus: { contains: q, mode: "insensitive" as const } },
                {
                  vernacularNames: {
                    some: {
                      vernacularName: { contains: q, mode: "insensitive" as const }
                    }
                  }
                }
              ]
            }
          : {})
      };

      const [total, items] = await Promise.all([
        prisma.taxon.count({ where }),
        prisma.taxon.findMany({
          where,
          skip: (page - 1) * pageSize,
          take: pageSize,
          orderBy: [{ family: "asc" }, { genus: "asc" }, { scientificName: "asc" }]
        })
      ]);

      return {
        items: items.map(mapTaxon),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize))
      };
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.searchTaxa(params);
    }
  );
}

export async function getAcceptedSpeciesTaxa(): Promise<Taxon[]> {
  const result = await searchTaxa({
    rank: "species",
    page: 1,
    pageSize: 500
  });
  return result.items;
}

export async function getTaxonDetail(id: string): Promise<TaxonDetail | null> {
  return withDbFallback(
    async () => {
      const taxon = await prisma.taxon.findUnique({
        where: { id },
        include: {
          acceptedTaxon: true,
          synonyms: {
            orderBy: {
              scientificName: "asc"
            }
          },
          descriptions: true,
          vernacularNames: true,
          distributions: {
            include: {
              region: true
            },
            orderBy: {
              region: {
                sortOrder: "asc"
              }
            }
          },
          taxonReferences: {
            include: {
              reference: true
            }
          },
          observationRecords: {
            include: {
              event: true,
              mediaAssets: true
            },
            orderBy: {
              event: {
                eventDate: "desc"
              }
            }
          },
          mediaAssets: {
            where: {
              observationEventId: null,
              observationRecordId: null
            },
            orderBy: {
              sortOrder: "asc"
            }
          }
        }
      });

      if (!taxon) {
        return null;
      }

      const observations = taxon.observationRecords.map((record) => ({
        ...mapRecord(record),
        event: mapEvent(record.event),
        mediaAssets: record.mediaAssets.map(mapMedia)
      }));

      return {
        taxon: mapTaxon(taxon),
        acceptedTaxon: taxon.acceptedTaxon ? mapTaxon(taxon.acceptedTaxon) : null,
        synonyms: taxon.synonyms.map(mapTaxon),
        description: taxon.descriptions[0] ? mapDescription(taxon.descriptions[0]) : null,
        vernacularNames: taxon.vernacularNames.map(mapVernacular),
        mediaAssets: taxon.mediaAssets.map(mapMedia),
        distributions: taxon.distributions.map((item) => ({
          ...mapDistribution(item),
          region: mapRegion(item.region)
        })),
        references: taxon.taxonReferences.map((item) => ({
          ...mapTaxonReference(item),
          reference: mapReference(item.reference)
        })),
        observationSummary: {
          totalRecords: observations.length,
          totalEvents: new Set(observations.map((item) => item.event.id)).size,
          latestEventDate: observations[0]?.event.eventDate
        },
        observations
      };
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getTaxonDetail(id);
    }
  );
}
