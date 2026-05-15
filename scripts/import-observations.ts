import { LifeStageType, OccurrenceStatus, PrismaClient, SexType, TaxonomicStatus } from "@prisma/client";

import {
  addError,
  addSuccess,
  createReport,
  ensureHeaders,
  enumValues,
  getImportOptions,
  isOneOf,
  isValidLatitude,
  isValidLongitude,
  parseCsv,
  parseIsoDate,
  printReport,
  shouldAbort,
  toOptional,
  validateRequiredFields
} from "./csv";

const prisma = new PrismaClient();
const allowedSex = enumValues(SexType);
const allowedLifeStage = enumValues(LifeStageType);

async function main() {
  const filePath = process.argv[2];
  const { strict, maxErrors } = getImportOptions(process.argv.slice(3));

  if (!filePath) {
    throw new Error("用法: npm run import:observations -- <csv-file> [--strict] [--max-errors=50]");
  }

  const rows = parseCsv(filePath);
  ensureHeaders(rows, [
    "eventDate",
    "province",
    "city",
    "locality",
    "scientificName",
    "individualCount",
    "sex",
    "lifeStage",
    "latitude",
    "longitude",
    "notes"
  ]);

  const report = createReport(filePath, rows.length);

  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const rowNumber = index + 2;

    const missingFields = validateRequiredFields(raw, [
      "eventDate",
      "province",
      "locality",
      "scientificName",
      "individualCount",
      "latitude",
      "longitude"
    ]);

    if (missingFields.length > 0) {
      addError(report, rowNumber, `必填字段为空: ${missingFields.join(", ")}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const eventDate = parseIsoDate(raw.eventDate);
    if (!eventDate) {
      addError(report, rowNumber, `eventDate 日期格式非法: ${raw.eventDate}，仅支持 YYYY-MM-DD 或 ISO-8601`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const individualCount = Number(raw.individualCount);
    if (!Number.isInteger(individualCount) || individualCount < 0) {
      addError(report, rowNumber, `individualCount 必须为非负整数: ${raw.individualCount}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const latitude = Number(raw.latitude);
    const longitude = Number(raw.longitude);
    if (!Number.isFinite(latitude) || !isValidLatitude(latitude)) {
      addError(report, rowNumber, `latitude 超出范围(-90~90): ${raw.latitude}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    if (!Number.isFinite(longitude) || !isValidLongitude(longitude)) {
      addError(report, rowNumber, `longitude 超出范围(-180~180): ${raw.longitude}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const sex = toOptional(raw.sex) ?? SexType.unknown;
    if (!isOneOf(sex, allowedSex)) {
      addError(report, rowNumber, `sex 枚举值非法: ${raw.sex}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const lifeStage = toOptional(raw.lifeStage) ?? LifeStageType.unknown;
    if (!isOneOf(lifeStage, allowedLifeStage)) {
      addError(report, rowNumber, `lifeStage 枚举值非法: ${raw.lifeStage}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    try {
      await prisma.$transaction(async (tx) => {
        const taxon = await tx.taxon.findFirst({
          where: {
            scientificName: raw.scientificName,
            taxonomicStatus: TaxonomicStatus.accepted
          }
        });

        if (!taxon) {
          throw new Error(`scientificName 未匹配 Taxon: ${raw.scientificName}`);
        }

        const province = await tx.administrativeRegion.findFirst({
          where: {
            regionName: raw.province,
            regionLevel: "province",
            isActive: true
          }
        });

        if (!province) {
          throw new Error(`province 未匹配 AdministrativeRegion: ${raw.province}`);
        }

        const cityName = toOptional(raw.city);

        const event = await tx.observationEvent.create({
          data: {
            eventDate,
            basisOfRecord: "HumanObservation",
            locality: cityName ? `${cityName} ${raw.locality}` : raw.locality,
            regionId: province.id,
            decimalLatitude: latitude,
            decimalLongitude: longitude,
            geodeticDatum: "WGS84",
            recordedBy: "CSV 导入",
            identifiedBy: "CSV 导入",
            notes: toOptional(raw.notes)
          }
        });

        await tx.observationRecord.create({
          data: {
            eventId: event.id,
            taxonId: taxon.id,
            individualCount,
            sex: sex as SexType,
            lifeStage: lifeStage as LifeStageType,
            identified: true,
            occurrenceStatus: OccurrenceStatus.present,
            remarks: toOptional(raw.notes)
          }
        });
      });

      addSuccess(report);
    } catch (error) {
      addError(report, rowNumber, error instanceof Error ? error.message : "数据库写入失败", raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
    }
  }

  printReport(report);

  if (strict && report.failedRows > 0) {
    process.exitCode = 1;
  }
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
