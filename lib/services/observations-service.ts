import { prisma } from "@/lib/prisma";
import type { ObservationBundle } from "@/lib/types";
import { withDbFallback } from "@/lib/services/fallback";
import { mapEvent, mapMedia, mapRecord, mapRegion, mapTaxon } from "@/lib/services/serializers";

export type CreateObservationInput = {
  event: {
    userId?: string | null;
    eventDate: string;
    eventTime?: string | null;
    endDate?: string | null;
    basisOfRecord: "HumanObservation" | "PreservedSpecimen" | "MachineObservation" | "MaterialSample";
    recordedBy?: string | null;
    identifiedBy?: string | null;
    samplingProtocol?: string | null;
    fieldNumber?: string | null;
    locality?: string | null;
    regionId?: string | null;
    decimalLatitude?: number | null;
    decimalLongitude?: number | null;
    coordinateUncertaintyInMeters?: number | null;
    geodeticDatum?: string | null;
    elevationInMeters?: number | null;
    habitat?: string | null;
    weather?: string | null;
    notes?: string | null;
    mediaAssets?: Array<{
      mediaType: "image" | "audio" | "video";
      url: string;
      thumbnailUrl?: string | null;
      title?: string | null;
      caption?: string | null;
      photographer?: string | null;
      license?: string | null;
    }>;
  };
  records: Array<{
    taxonId: string;
    individualCount?: number | null;
    sex: "male" | "female" | "mixed" | "unknown";
    lifeStage: "egg" | "larva" | "pupa" | "adult" | "unknown";
    behavior?: string | null;
    identificationQualifier?: string | null;
    identified: boolean;
    occurrenceStatus: "present" | "absent";
    establishmentMeans?: string | null;
    remarks?: string | null;
    mediaAssets?: Array<{
      mediaType: "image" | "audio" | "video";
      url: string;
      thumbnailUrl?: string | null;
      title?: string | null;
      caption?: string | null;
      photographer?: string | null;
      license?: string | null;
    }>;
  }>;
};

function mapBundle(event: any): ObservationBundle {
  return {
    event: mapEvent(event),
    records: event.observationRecords.map((record: any) => ({
      ...mapRecord(record),
      taxon: mapTaxon(record.taxon),
      mediaAssets: record.mediaAssets.map(mapMedia)
    })),
    mediaAssets: event.mediaAssets.map(mapMedia),
    region: event.region ? mapRegion(event.region) : null
  };
}

export async function getObservationBundles(): Promise<ObservationBundle[]> {
  return withDbFallback(
    async () => {
      const events = await prisma.observationEvent.findMany({
        include: {
          region: true,
          mediaAssets: {
            where: {
              observationRecordId: null
            },
            orderBy: {
              sortOrder: "asc"
            }
          },
          observationRecords: {
            include: {
              taxon: true,
              mediaAssets: {
                orderBy: {
                  sortOrder: "asc"
                }
              }
            },
            orderBy: {
              createdAt: "asc"
            }
          }
        },
        orderBy: {
          eventDate: "desc"
        }
      });

      return events.map(mapBundle);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getObservationBundles();
    }
  );
}

export async function getObservationBundle(id: string): Promise<ObservationBundle | null> {
  return withDbFallback(
    async () => {
      const event = await prisma.observationEvent.findUnique({
        where: {
          id
        },
        include: {
          region: true,
          mediaAssets: {
            where: {
              observationRecordId: null
            },
            orderBy: {
              sortOrder: "asc"
            }
          },
          observationRecords: {
            include: {
              taxon: true,
              mediaAssets: {
                orderBy: {
                  sortOrder: "asc"
                }
              }
            },
            orderBy: {
              createdAt: "asc"
            }
          }
        }
      });

      if (!event) {
        return null;
      }

      return mapBundle(event);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getObservationBundle(id);
    }
  );
}

export async function createObservationBundle(input: CreateObservationInput): Promise<ObservationBundle> {
  return withDbFallback(
    async () => {
      const created = await prisma.$transaction(async (tx) => {
        const event = await tx.observationEvent.create({
          data: {
            ...input.event,
            eventDate: new Date(input.event.eventDate),
            endDate: input.event.endDate ? new Date(input.event.endDate) : null,
            mediaAssets: input.event.mediaAssets?.length
              ? {
                  create: input.event.mediaAssets.map((media, index) => ({
                    ...media,
                    sortOrder: index,
                    isPrimary: index === 0
                  }))
                }
              : undefined
          }
        });

        for (const recordInput of input.records) {
          const record = await tx.observationRecord.create({
            data: {
              eventId: event.id,
              taxonId: recordInput.taxonId,
              individualCount: recordInput.individualCount,
              sex: recordInput.sex,
              lifeStage: recordInput.lifeStage,
              behavior: recordInput.behavior,
              identificationQualifier: recordInput.identificationQualifier,
              identified: recordInput.identified,
              occurrenceStatus: recordInput.occurrenceStatus,
              establishmentMeans: recordInput.establishmentMeans,
              remarks: recordInput.remarks
            }
          });

          if (recordInput.mediaAssets?.length) {
            await tx.mediaAsset.createMany({
              data: recordInput.mediaAssets.map((media, index) => ({
                ...media,
                observationEventId: event.id,
                observationRecordId: record.id,
                sortOrder: index,
                isPrimary: index === 0
              }))
            });
          }
        }

        return event;
      });

      const bundle = await getObservationBundle(created.id);
      if (!bundle) {
        throw new Error("创建 observation event 失败");
      }

      return bundle;
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.createObservationBundle(input as never);
    }
  );
}
