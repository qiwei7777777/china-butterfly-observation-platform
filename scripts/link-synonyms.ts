import { PrismaClient, TaxonomicStatus } from "@prisma/client";

import type { RawTaxonRecord } from "./dataset-types";
import { readJson } from "./dataset-utils";

const prisma = new PrismaClient();

type TaxaIntermediate = {
  synonymRows?: RawTaxonRecord[];
};

async function main() {
  const payload = readJson<TaxaIntermediate>("data/intermediate/taxa_normalized.json");
  const rows = payload.synonymRows ?? [];
  let linked = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.scientificName || !row.acceptedScientificName) {
      skipped += 1;
      continue;
    }

    const [synonym, accepted] = await Promise.all([
      prisma.taxon.findFirst({
        where: {
          scientificName: row.scientificName,
          taxonomicStatus: TaxonomicStatus.synonym
        },
        select: { id: true }
      }),
      prisma.taxon.findFirst({
        where: {
          scientificName: row.acceptedScientificName,
          taxonomicStatus: TaxonomicStatus.accepted
        },
        select: { id: true }
      })
    ]);

    if (!synonym || !accepted) {
      skipped += 1;
      continue;
    }

    await prisma.taxon.update({
      where: { id: synonym.id },
      data: {
        acceptedTaxonId: accepted.id
      }
    });

    linked += 1;
  }

  console.log(JSON.stringify({ linked, skipped, total: rows.length }, null, 2));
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
