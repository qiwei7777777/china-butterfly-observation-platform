import { DistributionStatus, PrismaClient, TaxonomicStatus } from "@prisma/client";

import {
  addError,
  addSuccess,
  createReport,
  ensureHeaders,
  enumValues,
  getImportOptions,
  isOneOf,
  parseCsv,
  printReport,
  shouldAbort,
  toOptional,
  validateRequiredFields
} from "./csv";

const prisma = new PrismaClient();
const allowedDistributionStatus = enumValues(DistributionStatus);
const distributionStatusAlias: Record<string, DistributionStatus> = {
  native: DistributionStatus.present,
  native_candidate: DistributionStatus.present
};

function buildNote(source: string, notes?: string) {
  const cleanNotes = toOptional(notes);
  return cleanNotes ? `来源: ${source}; 备注: ${cleanNotes}` : `来源: ${source}`;
}

function normalizeDistributionStatus(rawStatus: string) {
  const normalized = rawStatus.trim();
  if (isOneOf(normalized, allowedDistributionStatus)) {
    return normalized as DistributionStatus;
  }
  return distributionStatusAlias[normalized];
}

async function main() {
  const filePath = process.argv[2];
  const { strict, maxErrors } = getImportOptions(process.argv.slice(3));

  if (!filePath) {
    throw new Error("用法: npm run import:distribution -- <csv-file> [--strict] [--max-errors=50]");
  }

  const rows = parseCsv(filePath);
  ensureHeaders(rows, ["scientificName", "regionName", "distributionStatus", "source", "notes"]);
  const report = createReport(filePath, rows.length);

  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const rowNumber = index + 2;

    const missingFields = validateRequiredFields(raw, ["scientificName", "regionName", "distributionStatus", "source"]);
    if (missingFields.length > 0) {
      addError(report, rowNumber, `必填字段为空: ${missingFields.join(", ")}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const distributionStatus = normalizeDistributionStatus(raw.distributionStatus);
    if (!distributionStatus) {
      addError(report, rowNumber, `distributionStatus 枚举值非法: ${raw.distributionStatus}`, raw);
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

        const regions = await tx.administrativeRegion.findMany({
          where: {
            regionName: raw.regionName,
            isActive: true
          },
          select: {
            id: true,
            regionLevel: true
          }
        });

        if (regions.length === 0) {
          throw new Error(`regionName 未匹配 AdministrativeRegion: ${raw.regionName}`);
        }

        if (regions.length > 1) {
          const levels = regions.map((item) => item.regionLevel).join(", ");
          throw new Error(`regionName 匹配到多个地区，请消歧: ${raw.regionName} (${levels})`);
        }

        await tx.taxonDistribution.upsert({
          where: {
            taxonId_regionId: {
              taxonId: taxon.id,
              regionId: regions[0].id
            }
          },
          update: {
            distributionStatus,
            note: buildNote(raw.source, raw.notes)
          },
          create: {
            taxonId: taxon.id,
            regionId: regions[0].id,
            distributionStatus,
            note: buildNote(raw.source, raw.notes)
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

