import { Prisma, PrismaClient, TaxonRank, TaxonomicStatus } from "@prisma/client";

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
const allowedTaxonRanks = enumValues(TaxonRank);
const allowedTaxonomicStatus = enumValues(TaxonomicStatus);

async function ensureTaxonNode(
  tx: Prisma.TransactionClient,
  input: {
    scientificName: string;
    canonicalName: string;
    rank: TaxonRank;
    parentTaxonId?: string | null;
    family?: string;
    genus?: string;
    chineseName?: string;
  }
) {
  const existing = await tx.taxon.findFirst({
    where: {
      scientificName: input.scientificName,
      taxonomicStatus: TaxonomicStatus.accepted
    }
  });

  if (existing) {
    return existing;
  }

  return tx.taxon.create({
    data: {
      scientificName: input.scientificName,
      canonicalName: input.canonicalName,
      chineseName: input.chineseName,
      taxonRank: input.rank,
      taxonomicStatus: TaxonomicStatus.accepted,
      parentTaxonId: input.parentTaxonId,
      kingdom: "Animalia",
      phylum: "Arthropoda",
      className: "Insecta",
      orderName: "Lepidoptera",
      superfamily: "Papilionoidea",
      family: input.family,
      genus: input.genus,
      isButterfly: true
    }
  });
}

async function main() {
  const filePath = process.argv[2];
  const { strict, maxErrors } = getImportOptions(process.argv.slice(3));

  if (!filePath) {
    throw new Error("用法: npm run import:taxa -- <csv-file> [--strict] [--max-errors=50]");
  }

  const rows = parseCsv(filePath);
  ensureHeaders(rows, [
    "scientificName",
    "canonicalName",
    "chineseName",
    "authorship",
    "taxonRank",
    "taxonomicStatus",
    "family",
    "genus",
    "source"
  ]);

  const report = createReport(filePath, rows.length);

  const orderNode = await ensureTaxonNode(prisma, {
    scientificName: "Lepidoptera",
    canonicalName: "Lepidoptera",
    rank: TaxonRank.order,
    chineseName: "鳞翅目"
  });

  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const rowNumber = index + 2;

    const missingFields = validateRequiredFields(raw, [
      "scientificName",
      "canonicalName",
      "taxonRank",
      "taxonomicStatus",
      "family",
      "genus",
      "source"
    ]);

    if (missingFields.length > 0) {
      addError(report, rowNumber, `必填字段为空: ${missingFields.join(", ")}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    if (!isOneOf(raw.taxonRank, allowedTaxonRanks)) {
      addError(report, rowNumber, `taxonRank 枚举值非法: ${raw.taxonRank}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    if (!isOneOf(raw.taxonomicStatus, allowedTaxonomicStatus)) {
      addError(report, rowNumber, `taxonomicStatus 枚举值非法: ${raw.taxonomicStatus}`, raw);
      if (shouldAbort(report, { strict, maxErrors })) {
        break;
      }
      continue;
    }

    const scientificName = raw.scientificName.trim();
    const canonicalName = raw.canonicalName.trim();
    const family = raw.family.trim();
    const genus = raw.genus.trim();
    const taxonRank = raw.taxonRank as TaxonRank;
    const taxonomicStatus = raw.taxonomicStatus as TaxonomicStatus;

    try {
      await prisma.$transaction(async (tx) => {
        const familyNode = await ensureTaxonNode(tx, {
          scientificName: family,
          canonicalName: family,
          rank: TaxonRank.family,
          parentTaxonId: orderNode.id,
          family
        });

        const genusNode = await ensureTaxonNode(tx, {
          scientificName: genus,
          canonicalName: genus,
          rank: TaxonRank.genus,
          parentTaxonId: familyNode.id,
          family,
          genus
        });

        await tx.taxon.upsert({
          where: {
            scientificName_taxonomicStatus: {
              scientificName,
              taxonomicStatus
            }
          },
          update: {
            canonicalName,
            chineseName: toOptional(raw.chineseName),
            authorship: toOptional(raw.authorship),
            parentTaxonId: genusNode.id,
            taxonRank,
            family,
            genus,
            nameAccordingTo: raw.source.trim()
          },
          create: {
            scientificName,
            canonicalName,
            chineseName: toOptional(raw.chineseName),
            authorship: toOptional(raw.authorship),
            taxonRank,
            taxonomicStatus,
            parentTaxonId: genusNode.id,
            kingdom: "Animalia",
            phylum: "Arthropoda",
            className: "Insecta",
            orderName: "Lepidoptera",
            superfamily: "Papilionoidea",
            family,
            genus,
            nameAccordingTo: raw.source.trim(),
            isButterfly: true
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

