import { prisma } from "@/lib/prisma";
import type { Taxon, TaxonomyFocusNode, TaxonomyFocusPayload, TaxonTreeNode } from "@/lib/types";
import { withDbFallback } from "@/lib/services/fallback";

function buildTree(
  nodes: Array<{
    id: string;
    parentTaxonId: string | null;
    scientificName: string;
    chineseName: string | null;
    taxonRank: string;
    taxonomicStatus: string;
  }>
) {
  const byParent = new Map<string | null, typeof nodes>();

  for (const item of nodes) {
    const key = item.parentTaxonId ?? null;
    const current = byParent.get(key) ?? [];
    current.push(item);
    byParent.set(key, current);
  }

  const make = (parentId: string | null): TaxonTreeNode[] => {
    return (byParent.get(parentId) ?? [])
      .sort((a, b) => a.scientificName.localeCompare(b.scientificName))
      .map((item) => ({
        id: item.id,
        name: item.chineseName ? `${item.chineseName} / ${item.scientificName}` : item.scientificName,
        rank: item.taxonRank as TaxonTreeNode["rank"],
        taxonomicStatus: item.taxonomicStatus as TaxonTreeNode["taxonomicStatus"],
        children: make(item.id)
      }));
  };

  return make(null);
}

type TaxonomyIndexNode = Pick<
  Taxon,
  "id" | "parentTaxonId" | "scientificName" | "canonicalName" | "chineseName" | "taxonRank" | "taxonomicStatus"
> & {
  childCount: number;
  distributionCount: number;
  vernacularCount: number;
};

function toFocusNode(item: TaxonomyIndexNode): TaxonomyFocusNode {
  return {
    id: item.id,
    scientificName: item.scientificName,
    canonicalName: item.canonicalName,
    chineseName: item.chineseName,
    rank: item.taxonRank,
    taxonomicStatus: item.taxonomicStatus,
    parentTaxonId: item.parentTaxonId,
    childCount: item.childCount,
    distributionCount: item.distributionCount,
    vernacularCount: item.vernacularCount
  };
}

function sortTaxa<T extends { scientificName: string; chineseName?: string | null }>(items: T[]) {
  return [...items].sort((a, b) => {
    const primary = a.scientificName.localeCompare(b.scientificName);
    if (primary !== 0) {
      return primary;
    }
    return (a.chineseName ?? "").localeCompare(b.chineseName ?? "");
  });
}

function buildFocusPayload(
  nodes: TaxonomyIndexNode[],
  focusId?: string,
  options?: { siblingLimit?: number; childLimit?: number; grandchildLimit?: number }
): TaxonomyFocusPayload | null {
  if (nodes.length === 0) {
    return null;
  }

  const siblingLimit = options?.siblingLimit ?? 6;
  const childLimit = options?.childLimit ?? 10;
  const grandchildLimit = options?.grandchildLimit ?? 4;
  const byId = new Map(nodes.map((item) => [item.id, item]));
  const byParent = new Map<string | null, TaxonomyIndexNode[]>();

  for (const item of nodes) {
    const key = item.parentTaxonId ?? null;
    const current = byParent.get(key) ?? [];
    current.push(item);
    byParent.set(key, current);
  }

  for (const [key, items] of byParent.entries()) {
    byParent.set(key, sortTaxa(items));
  }

  const rootNodeId = (byParent.get(null) ?? [])[0]?.id ?? null;
  const resolvedFocusId = focusId && byId.has(focusId) ? focusId : rootNodeId;
  if (!resolvedFocusId) {
    return null;
  }

  const focusItem = byId.get(resolvedFocusId);
  if (!focusItem) {
    return null;
  }

  const ancestors: TaxonomyFocusNode[] = [];
  let cursor = focusItem.parentTaxonId ? byId.get(focusItem.parentTaxonId) ?? null : null;
  while (cursor) {
    ancestors.unshift(toFocusNode(cursor));
    cursor = cursor.parentTaxonId ? byId.get(cursor.parentTaxonId) ?? null : null;
  }

  const parentNode = focusItem.parentTaxonId ? byId.get(focusItem.parentTaxonId) ?? null : null;
  const siblings = sortTaxa(
    (byParent.get(focusItem.parentTaxonId ?? null) ?? []).filter((item) => item.id !== focusItem.id)
  )
    .slice(0, siblingLimit)
    .map(toFocusNode);
  const childItems = sortTaxa(byParent.get(focusItem.id) ?? []);
  const children = childItems.slice(0, childLimit).map(toFocusNode);
  const grandchildren = childItems.slice(0, childLimit).map((child) => {
    const items = sortTaxa(byParent.get(child.id) ?? []);
    return {
      parentId: child.id,
      items: items.slice(0, grandchildLimit).map(toFocusNode),
      hiddenCount: Math.max(0, items.length - grandchildLimit)
    };
  });
  const breadcrumb = [...ancestors, toFocusNode(focusItem)];
  const relatedNodeIds = Array.from(
    new Set([
      focusItem.id,
      ...(parentNode ? [parentNode.id] : []),
      ...ancestors.map((item) => item.id),
      ...siblings.map((item) => item.id),
      ...children.map((item) => item.id),
      ...grandchildren.flatMap((group) => group.items.map((item) => item.id))
    ])
  );

  return {
    rootNodeId,
    focusNode: toFocusNode(focusItem),
    parentNode: parentNode ? toFocusNode(parentNode) : null,
    ancestors,
    siblings,
    children,
    grandchildren,
    breadcrumb,
    relatedNodeIds
  };
}

async function loadTaxonomyIndex(): Promise<TaxonomyIndexNode[]> {
  const taxa = await prisma.taxon.findMany({
    where: {
      taxonomicStatus: "accepted"
    },
    select: {
      id: true,
      parentTaxonId: true,
      scientificName: true,
      canonicalName: true,
      chineseName: true,
      taxonRank: true,
      taxonomicStatus: true,
      _count: {
        select: {
          childTaxa: {
            where: {
              taxonomicStatus: "accepted"
            }
          },
          distributions: true,
          vernacularNames: true
        }
      }
    }
  });

  return taxa.map((item) => ({
    id: item.id,
    parentTaxonId: item.parentTaxonId,
    scientificName: item.scientificName,
    canonicalName: item.canonicalName,
    chineseName: item.chineseName,
    taxonRank: item.taxonRank,
    taxonomicStatus: item.taxonomicStatus,
    childCount: item._count.childTaxa,
    distributionCount: item._count.distributions,
    vernacularCount: item._count.vernacularNames
  }));
}

export async function getTaxonomyTree(): Promise<TaxonTreeNode[]> {
  return withDbFallback(
    async () => {
      const taxa = await prisma.taxon.findMany({
        where: {
          taxonomicStatus: "accepted",
          OR: [{ taxonRank: { not: "species" } }, { taxonRank: "species" }]
        },
        select: {
          id: true,
          parentTaxonId: true,
          scientificName: true,
          chineseName: true,
          taxonRank: true,
          taxonomicStatus: true
        }
      });

      return buildTree(taxa);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      return mock.getTaxonomyTree();
    }
  );
}

export async function getTaxonomyFocus(
  focusId?: string,
  options?: { siblingLimit?: number; childLimit?: number; grandchildLimit?: number }
): Promise<TaxonomyFocusPayload | null> {
  return withDbFallback(
    async () => {
      const nodes = await loadTaxonomyIndex();
      return buildFocusPayload(nodes, focusId, options);
    },
    async () => {
      const mock = await import("@/lib/mock-data");
      const nodes = mock.taxa
        .filter((item) => item.taxonomicStatus === "accepted")
        .map((item) => ({
          id: item.id,
          parentTaxonId: item.parentTaxonId ?? null,
          scientificName: item.scientificName,
          canonicalName: item.canonicalName,
          chineseName: item.chineseName,
          taxonRank: item.taxonRank,
          taxonomicStatus: item.taxonomicStatus,
          childCount: mock.taxa.filter(
            (child) => child.parentTaxonId === item.id && child.taxonomicStatus === "accepted"
          ).length,
          distributionCount: mock.distributions.filter((distribution) => distribution.taxonId === item.id).length,
          vernacularCount: mock.vernacularNames.filter((name) => name.taxonId === item.id).length
        }));

      return buildFocusPayload(nodes, focusId, options);
    }
  );
}
