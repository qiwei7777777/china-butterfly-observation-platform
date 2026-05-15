import { BasisOfRecord, DistributionStatus, LifeStageType, OccurrenceStatus, SexType, TaxonRank } from "@prisma/client";
import { z } from "zod";

export const idSchema = z.string().min(1, "id 不能为空");
export const pageSchema = z.coerce.number().int().min(1).default(1);
export const pageSizeSchema = z.coerce.number().int().min(1).max(100).default(12);

export const taxaQuerySchema = z.object({
  q: z.string().trim().optional(),
  rank: z.nativeEnum(TaxonRank).optional(),
  family: z.string().trim().optional(),
  genus: z.string().trim().optional(),
  regionId: z.string().trim().optional(),
  page: pageSchema,
  pageSize: pageSizeSchema
});

export const taxonomyFocusQuerySchema = z.object({
  id: z.string().trim().optional(),
  siblingLimit: z.coerce.number().int().min(0).max(12).default(6),
  childLimit: z.coerce.number().int().min(1).max(16).default(10),
  grandchildLimit: z.coerce.number().int().min(0).max(8).default(4)
});

export const regionOverlapQuerySchema = z.object({
  regionA: z.string().min(1, "regionA 不能为空"),
  regionB: z.string().min(1, "regionB 不能为空")
});

export const observationRecordInputSchema = z.object({
  taxonId: z.string().min(1, "taxonId 不能为空"),
  individualCount: z.number().int().min(0).nullable().optional(),
  sex: z.nativeEnum(SexType).default(SexType.unknown),
  lifeStage: z.nativeEnum(LifeStageType).default(LifeStageType.unknown),
  behavior: z.string().trim().nullable().optional(),
  identificationQualifier: z.string().trim().nullable().optional(),
  identified: z.boolean().default(true),
  occurrenceStatus: z.nativeEnum(OccurrenceStatus).default(OccurrenceStatus.present),
  establishmentMeans: z.string().trim().nullable().optional(),
  remarks: z.string().trim().nullable().optional(),
  mediaAssets: z
    .array(
      z.object({
        mediaType: z.enum(["image", "audio", "video"]).default("image"),
        url: z.string().url("media url 必须是合法 URL"),
        thumbnailUrl: z.string().url().nullable().optional(),
        title: z.string().trim().nullable().optional(),
        caption: z.string().trim().nullable().optional(),
        photographer: z.string().trim().nullable().optional(),
        license: z.string().trim().nullable().optional()
      })
    )
    .optional()
    .default([])
});

export const observationEventInputSchema = z.object({
  userId: z.string().trim().nullable().optional(),
  eventDate: z.string().datetime("eventDate 必须是 ISO 日期时间格式"),
  eventTime: z.string().trim().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
  basisOfRecord: z.nativeEnum(BasisOfRecord).default(BasisOfRecord.HumanObservation),
  recordedBy: z.string().trim().nullable().optional(),
  identifiedBy: z.string().trim().nullable().optional(),
  samplingProtocol: z.string().trim().nullable().optional(),
  fieldNumber: z.string().trim().nullable().optional(),
  locality: z.string().trim().nullable().optional(),
  regionId: z.string().trim().nullable().optional(),
  decimalLatitude: z.number().min(-90).max(90).nullable().optional(),
  decimalLongitude: z.number().min(-180).max(180).nullable().optional(),
  coordinateUncertaintyInMeters: z.number().min(0).nullable().optional(),
  geodeticDatum: z.string().trim().nullable().optional(),
  elevationInMeters: z.number().nullable().optional(),
  habitat: z.string().trim().nullable().optional(),
  weather: z.string().trim().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
  mediaAssets: z
    .array(
      z.object({
        mediaType: z.enum(["image", "audio", "video"]).default("image"),
        url: z.string().url("media url 必须是合法 URL"),
        thumbnailUrl: z.string().url().nullable().optional(),
        title: z.string().trim().nullable().optional(),
        caption: z.string().trim().nullable().optional(),
        photographer: z.string().trim().nullable().optional(),
        license: z.string().trim().nullable().optional()
      })
    )
    .optional()
    .default([])
});

export const createObservationInputSchema = z.object({
  event: observationEventInputSchema,
  records: z.array(observationRecordInputSchema).min(1, "至少提供一条 observation record")
});

export const distributionStatusSchema = z.nativeEnum(DistributionStatus);
