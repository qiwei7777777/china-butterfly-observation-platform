import { PrismaClient } from "@prisma/client";

import {
  addError,
  addSuccess,
  createReport,
  ensureHeaders,
  getImportOptions,
  parseCsv,
  printReport,
  shouldAbort,
  validateRequiredFields
} from "./csv";

const prisma = new PrismaClient();

function toBoolean(value: string) {
  return value.trim().toLowerCase() === "true";
}

async function main() {
  const filePath = process.argv[2];
  const { strict, maxErrors } = getImportOptions(process.argv.slice(3));

  if (!filePath) {
    throw new Error("用法: npm run import:vernacular -- <csv-file> [--strict] [--max-errors=50]");
  }

  const rows = parseCsv(filePath);
  ensureHeaders(rows, ["scientificName", "languageCode", "vernacularName", "isPreferred", "source"]);
  const report = createReport(filePath, rows.length);

  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const rowNumber = index + 2;
    const missingFields = validateRequiredFields(raw, ["scientificName", "languageCode", "vernacularName", "isPreferred", "source"]);

    if (missingFields.length > 0) {
      addError(report, rowNumber, `必填字段为空: ${missingFields.join(", ")}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    try {
      await prisma.$transaction(async (tx) => {
        const taxon = await tx.taxon.findFirst({
          where: {
            scientificName: raw.scientificName
          },
          select: { id: true }
        });

        if (!taxon) {
          throw new Error(`scientificName 未匹配 Taxon: ${raw.scientificName}`);
        }

        await tx.vernacularName.upsert({
          where: {
            taxonId_languageCode_vernacularName: {
              taxonId: taxon.id,
              languageCode: raw.languageCode,
              vernacularName: raw.vernacularName
            }
          },
          update: {
            isPreferred: toBoolean(raw.isPreferred),
            source: raw.source
          },
          create: {
            taxonId: taxon.id,
            languageCode: raw.languageCode,
            vernacularName: raw.vernacularName,
            isPreferred: toBoolean(raw.isPreferred),
            source: raw.source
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
