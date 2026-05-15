import { PrismaClient, RegionLevel } from "@prisma/client";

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
const allowedRegionLevels = enumValues(RegionLevel);

async function main() {
  const filePath = process.argv[2];
  const { strict, maxErrors } = getImportOptions(process.argv.slice(3));

  if (!filePath) {
    throw new Error("用法: npm run import:regions -- <csv-file> [--strict] [--max-errors=50]");
  }

  const rows = parseCsv(filePath);
  ensureHeaders(rows, ["regionName", "regionCode", "regionLevel", "parentRegionName"]);
  const report = createReport(filePath, rows.length);

  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const rowNumber = index + 2;

    const missingFields = validateRequiredFields(raw, ["regionName", "regionLevel"]);
    if (missingFields.length > 0) {
      addError(report, rowNumber, `必填字段为空: ${missingFields.join(", ")}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    if (!isOneOf(raw.regionLevel, allowedRegionLevels)) {
      addError(report, rowNumber, `regionLevel 枚举值非法: ${raw.regionLevel}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const parentRegionName = toOptional(raw.parentRegionName);
    const regionLevel = raw.regionLevel as RegionLevel;

    try {
      await prisma.$transaction(async (tx) => {
        let parentRegionId: string | null = null;

        if (parentRegionName) {
          const parentCandidates = await tx.administrativeRegion.findMany({
            where: {
              regionName: parentRegionName,
              isActive: true
            },
            select: {
              id: true,
              regionLevel: true
            }
          });

          if (parentCandidates.length === 0) {
            throw new Error(`parentRegionName 未匹配 AdministrativeRegion: ${parentRegionName}`);
          }

          if (parentCandidates.length > 1) {
            const levels = parentCandidates.map((item) => item.regionLevel).join(", ");
            throw new Error(`parentRegionName 匹配到多个地区，请消歧: ${parentRegionName} (${levels})`);
          }

          parentRegionId = parentCandidates[0].id;
        }

        const existing = await tx.administrativeRegion.findFirst({
          where: {
            parentRegionId,
            regionName: raw.regionName,
            regionLevel
          },
          select: { id: true }
        });

        if (existing) {
          await tx.administrativeRegion.update({
            where: { id: existing.id },
            data: {
              regionCode: toOptional(raw.regionCode)
            }
          });
        } else {
          await tx.administrativeRegion.create({
            data: {
              regionName: raw.regionName,
              regionCode: toOptional(raw.regionCode),
              regionLevel,
              parentRegionId
            }
          });
        }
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

