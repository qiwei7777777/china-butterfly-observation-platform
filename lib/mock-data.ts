import type {
  AdministrativeRegion,
  CollectionTarget,
  DistributionStatus,
  ObservationBundle,
  ObservationEvent,
  ObservationRecord,
  Reference,
  RegionOverlap,
  RegionProgress,
  Taxon,
  TaxonDescription,
  TaxonDetail,
  TaxonDistribution,
  TaxonRank,
  TaxonReference,
  TaxonTreeNode,
  User,
  VernacularName,
  MediaAsset
} from "@/lib/types";

const now = "2026-03-15T10:00:00.000Z";

function stamp() {
  return { createdAt: now, updatedAt: now };
}

export const users: User[] = [
  {
    id: "user-demo",
    email: "demo@example.com",
    username: "demo",
    passwordHash: "not-used",
    role: "researcher",
    displayName: "示例观察者",
    avatarUrl: null,
    ...stamp()
  }
];

export const regions: AdministrativeRegion[] = [
  {
    id: "china",
    parentRegionId: null,
    regionName: "中国",
    regionCode: "CN",
    regionLevel: "country",
    centerLatitude: 35.0,
    centerLongitude: 103.0,
    sortOrder: 0,
    isActive: true
  },
  {
    id: "yunnan",
    parentRegionId: "china",
    regionName: "云南省",
    regionCode: "CN-YN",
    regionLevel: "province",
    centerLatitude: 25.0,
    centerLongitude: 102.7,
    sortOrder: 1,
    isActive: true
  },
  {
    id: "guangdong",
    parentRegionId: "china",
    regionName: "广东省",
    regionCode: "CN-GD",
    regionLevel: "province",
    centerLatitude: 23.4,
    centerLongitude: 113.3,
    sortOrder: 2,
    isActive: true
  }
];

const baseTaxa: Taxon[] = [
  {
    id: "taxon-kingdom-animalia",
    scientificName: "Animalia",
    canonicalName: "Animalia",
    chineseName: "动物界",
    englishName: "Animals",
    taxonRank: "kingdom",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    isButterfly: true,
    ...stamp()
  },
  {
    id: "taxon-order-lepidoptera",
    parentTaxonId: "taxon-kingdom-animalia",
    scientificName: "Lepidoptera",
    canonicalName: "Lepidoptera",
    chineseName: "鳞翅目",
    englishName: "Lepidoptera",
    taxonRank: "order",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    phylum: "Arthropoda",
    className: "Insecta",
    orderName: "Lepidoptera",
    isButterfly: true,
    ...stamp()
  },
  {
    id: "taxon-family-nymphalidae",
    parentTaxonId: "taxon-order-lepidoptera",
    scientificName: "Nymphalidae",
    canonicalName: "Nymphalidae",
    chineseName: "蛱蝶科",
    englishName: "Brush-footed Butterflies",
    taxonRank: "family",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    phylum: "Arthropoda",
    className: "Insecta",
    orderName: "Lepidoptera",
    family: "Nymphalidae",
    isButterfly: true,
    ...stamp()
  },
  {
    id: "taxon-genus-sasakia",
    parentTaxonId: "taxon-family-nymphalidae",
    scientificName: "Sasakia",
    canonicalName: "Sasakia",
    chineseName: "紫蛱蝶属",
    englishName: null,
    taxonRank: "genus",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    phylum: "Arthropoda",
    className: "Insecta",
    orderName: "Lepidoptera",
    family: "Nymphalidae",
    genus: "Sasakia",
    isButterfly: true,
    ...stamp()
  },
  {
    id: "taxon-species-charonda",
    parentTaxonId: "taxon-genus-sasakia",
    scientificName: "Sasakia charonda",
    canonicalName: "Sasakia charonda",
    chineseName: "大紫蛱蝶",
    englishName: "Great Purple Emperor",
    authorship: "Hewitson, 1863",
    taxonRank: "species",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    phylum: "Arthropoda",
    className: "Insecta",
    orderName: "Lepidoptera",
    family: "Nymphalidae",
    genus: "Sasakia",
    specificEpithet: "charonda",
    isButterfly: true,
    ...stamp()
  },
  {
    id: "taxon-species-limniace",
    parentTaxonId: "taxon-genus-sasakia",
    scientificName: "Tirumala limniace",
    canonicalName: "Tirumala limniace",
    chineseName: "青斑蝶",
    englishName: "Blue Tiger",
    authorship: "Cramer, 1775",
    taxonRank: "species",
    taxonomicStatus: "accepted",
    kingdom: "Animalia",
    phylum: "Arthropoda",
    className: "Insecta",
    orderName: "Lepidoptera",
    family: "Nymphalidae",
    genus: "Tirumala",
    specificEpithet: "limniace",
    isButterfly: true,
    ...stamp()
  }
];

export const taxa: Taxon[] = baseTaxa;

export const vernacularNames: VernacularName[] = [
  {
    id: "vn-charonda-cn",
    taxonId: "taxon-species-charonda",
    languageCode: "zh",
    vernacularName: "大紫蛱蝶",
    isPreferred: true,
    source: "中国蝶类志",
    remarks: null
  },
  {
    id: "vn-charonda-en",
    taxonId: "taxon-species-charonda",
    languageCode: "en",
    vernacularName: "Great Purple Emperor",
    isPreferred: true,
    source: "Field Guide",
    remarks: null
  }
];

export const descriptions: TaxonDescription[] = [
  {
    id: "desc-charonda",
    taxonId: "taxon-species-charonda",
    diagnosis: "翅面具明显紫色金属光泽，白色斑纹清晰。",
    morphologyMale: null,
    morphologyFemale: null,
    immatureStages: null,
    hostPlantsText: "榆树属植物",
    nectarPlantsText: "树液、腐熟果实",
    habitat: "温带阔叶林与林缘",
    behavior: "雄蝶常在林道吸水，清晨活跃。",
    phenology: "6月至8月",
    conservationStatus: null,
    endemicity: null,
    rarityLevel: "uncommon",
    chinaDistributionText: "华北、华东、西南山地",
    globalDistributionText: "东亚地区",
    notes: "fallback 数据",
    updatedAt: now
  }
];

export const references: Reference[] = [
  {
    id: "ref-1",
    title: "中国蝴蝶分类与分布研究",
    authors: "示例研究组",
    year: 2020,
    journalOrPublisher: "中国昆虫学报",
    url: null,
    doi: null,
    citationText: null,
    sourceType: "paper",
    notes: null
  }
];

export const taxonReferences: TaxonReference[] = [
  {
    id: "tr-charonda",
    taxonId: "taxon-species-charonda",
    referenceId: "ref-1",
    relationType: "taxonomy_source",
    notes: null
  }
];

export const distributions: TaxonDistribution[] = [
  {
    id: "dist-charonda-yn",
    taxonId: "taxon-species-charonda",
    regionId: "yunnan",
    distributionStatus: "present" as DistributionStatus,
    sourceReferenceId: "ref-1",
    note: "常见于山地森林"
  },
  {
    id: "dist-limniace-gd",
    taxonId: "taxon-species-limniace",
    regionId: "guangdong",
    distributionStatus: "present" as DistributionStatus,
    sourceReferenceId: "ref-1",
    note: "低海拔常见"
  }
];

export const observationEvents: ObservationEvent[] = [
  {
    id: "event-1",
    userId: "user-demo",
    eventDate: "2026-03-01T00:00:00.000Z",
    eventTime: "09:00",
    endDate: null,
    basisOfRecord: "HumanObservation",
    recordedBy: "示例观察者",
    identifiedBy: "示例观察者",
    samplingProtocol: "山地样线",
    fieldNumber: "YN-20260301-01",
    locality: "西双版纳保护区",
    regionId: "yunnan",
    decimalLatitude: 21.98,
    decimalLongitude: 101.26,
    coordinateUncertaintyInMeters: 50,
    geodeticDatum: "WGS84",
    elevationInMeters: 630,
    habitat: "亚热带林缘",
    weather: "多云",
    notes: "春季调查",
    ...stamp()
  }
];

export const observationRecords: ObservationRecord[] = [
  {
    id: "record-1",
    eventId: "event-1",
    taxonId: "taxon-species-charonda",
    individualCount: 2,
    sex: "mixed",
    lifeStage: "adult",
    behavior: "访树液",
    identificationQualifier: null,
    identified: true,
    occurrenceStatus: "present",
    establishmentMeans: null,
    remarks: "林道边观察",
    ...stamp()
  }
];

export const mediaAssets: MediaAsset[] = [
  {
    id: "media-1",
    taxonId: "taxon-species-charonda",
    observationRecordId: "record-1",
    observationEventId: "event-1",
    mediaType: "image",
    url: "https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=1200&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=400&q=80",
    title: "大紫蛱蝶",
    caption: "林缘个体",
    photographer: "示例观察者",
    copyrightHolder: "示例观察者",
    license: "CC BY-NC 4.0",
    sourceReferenceId: "ref-1",
    shotDate: "2026-03-01T00:00:00.000Z",
    sortOrder: 0,
    isPrimary: true
  }
];

export const collectionTargets: CollectionTarget[] = [
  {
    id: "target-1",
    userId: "user-demo",
    taxonId: "taxon-species-charonda",
    targetLevel: "priority",
    targetRegionId: "yunnan",
    notes: "目标物种",
    createdAt: now
  }
];

export function getAcceptedSpeciesTaxa() {
  return taxa.filter((item) => item.taxonRank === "species" && item.taxonomicStatus === "accepted");
}

export function getRegionById(id: string) {
  return regions.find((item) => item.id === id) ?? null;
}

export function getTaxonById(id: string) {
  return taxa.find((item) => item.id === id) ?? null;
}

export function getTaxonomyTree(): TaxonTreeNode[] {
  const accepted = taxa.filter((item) => item.taxonomicStatus === "accepted");
  const byParent = new Map<string | null, Taxon[]>();

  for (const taxon of accepted) {
    const key = taxon.parentTaxonId ?? null;
    const current = byParent.get(key) ?? [];
    current.push(taxon);
    byParent.set(key, current);
  }

  const build = (parentId: string | null): TaxonTreeNode[] => {
    return (byParent.get(parentId) ?? []).map((taxon) => ({
      id: taxon.id,
      name: taxon.chineseName ? `${taxon.chineseName} / ${taxon.scientificName}` : taxon.scientificName,
      rank: taxon.taxonRank,
      taxonomicStatus: taxon.taxonomicStatus,
      children: build(taxon.id)
    }));
  };

  return build(null);
}

export function searchTaxa(params: {
  q?: string;
  rank?: TaxonRank | "";
  family?: string;
  genus?: string;
  regionId?: string;
  page?: number;
  pageSize?: number;
}) {
  const q = params.q?.trim().toLowerCase() ?? "";
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 12;

  let items = taxa.filter((item) => item.taxonomicStatus === "accepted");
  if (params.rank) {
    items = items.filter((item) => item.taxonRank === params.rank);
  }
  if (params.family) {
    items = items.filter((item) => item.family === params.family);
  }
  if (params.genus) {
    items = items.filter((item) => item.genus === params.genus);
  }
  if (params.regionId) {
    const ids = new Set(distributions.filter((d) => d.regionId === params.regionId).map((d) => d.taxonId));
    items = items.filter((item) => ids.has(item.id));
  }
  if (q) {
    items = items.filter((item) => `${item.scientificName} ${item.chineseName ?? ""}`.toLowerCase().includes(q));
  }

  const total = items.length;
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize))
  };
}

export function getTaxonDetail(id: string): TaxonDetail | null {
  const taxon = getTaxonById(id);
  if (!taxon) {
    return null;
  }

  const detailRecords = observationRecords
    .filter((item) => item.taxonId === id)
    .map((record) => ({
      ...record,
      event: observationEvents.find((event) => event.id === record.eventId)!,
      mediaAssets: mediaAssets.filter((media) => media.observationRecordId === record.id)
    }));

  return {
    taxon,
    acceptedTaxon: taxon.acceptedTaxonId ? getTaxonById(taxon.acceptedTaxonId) ?? null : null,
    synonyms: taxa.filter((item) => item.acceptedTaxonId === id),
    description: descriptions.find((item) => item.taxonId === id) ?? null,
    vernacularNames: vernacularNames.filter((item) => item.taxonId === id),
    mediaAssets: mediaAssets.filter((item) => item.taxonId === id),
    distributions: distributions
      .filter((item) => item.taxonId === id)
      .map((item) => ({ ...item, region: getRegionById(item.regionId)! })),
    references: taxonReferences
      .filter((item) => item.taxonId === id)
      .map((item) => ({ ...item, reference: references.find((ref) => ref.id === item.referenceId)! })),
    observationSummary: {
      totalRecords: detailRecords.length,
      totalEvents: new Set(detailRecords.map((item) => item.event.id)).size,
      latestEventDate: detailRecords[0]?.event.eventDate
    },
    observations: detailRecords
  };
}

export function getRegionTaxa(regionId: string) {
  const ids = new Set(distributions.filter((item) => item.regionId === regionId).map((item) => item.taxonId));
  return getAcceptedSpeciesTaxa().filter((item) => ids.has(item.id));
}

export function getRegionProgress(regionId: string): RegionProgress | null {
  const region = getRegionById(regionId);
  if (!region) {
    return null;
  }

  const checklistTaxaCount = getRegionTaxa(regionId).length;
  const eventIds = observationEvents.filter((event) => event.regionId === regionId).map((event) => event.id);
  const records = observationRecords.filter((record) => eventIds.includes(record.eventId));
  const observedTaxaCount = new Set(records.map((record) => record.taxonId)).size;

  return {
    region,
    checklistTaxaCount,
    observedTaxaCount,
    observationEventCount: eventIds.length,
    observationRecordCount: records.length,
    completionRatio: checklistTaxaCount === 0 ? 0 : observedTaxaCount / checklistTaxaCount
  };
}

export function getObservationBundles(): ObservationBundle[] {
  return observationEvents.map((event) => ({
    event,
    records: observationRecords
      .filter((record) => record.eventId === event.id)
      .map((record) => ({
        ...record,
        taxon: getTaxonById(record.taxonId)!,
        mediaAssets: mediaAssets.filter((media) => media.observationRecordId === record.id)
      })),
    mediaAssets: mediaAssets.filter((media) => media.observationEventId === event.id && !media.observationRecordId),
    region: event.regionId ? getRegionById(event.regionId) : null
  }));
}

export function getObservationBundle(id: string) {
  return getObservationBundles().find((item) => item.event.id === id) ?? null;
}

export function createObservationBundle(input: {
  event: Omit<ObservationEvent, "id" | "createdAt" | "updatedAt">;
  records: Omit<ObservationRecord, "id" | "eventId" | "createdAt" | "updatedAt">[];
}): ObservationBundle {
  const eventId = `event-fallback-${Date.now()}`;
  const event = {
    id: eventId,
    ...input.event,
    ...stamp()
  };
  return {
    event,
    records: input.records.map((record, index) => ({
      ...record,
      id: `record-fallback-${index + 1}`,
      eventId,
      ...stamp(),
      taxon: taxa.find((item) => item.id === record.taxonId) ?? taxa[0],
      mediaAssets: []
    })),
    mediaAssets: [],
    region: event.regionId ? getRegionById(event.regionId) : null
  };
}

export function buildRegionOverlap(regionAId: string, regionBId: string): RegionOverlap | null {
  const regionA = getRegionById(regionAId);
  const regionB = getRegionById(regionBId);
  if (!regionA || !regionB) {
    return null;
  }

  const taxaA = getRegionTaxa(regionAId);
  const taxaB = getRegionTaxa(regionBId);
  const aIds = new Set(taxaA.map((item) => item.id));
  const bIds = new Set(taxaB.map((item) => item.id));

  const overlapTaxa = taxaA.filter((item) => bIds.has(item.id));
  const uniqueToA = taxaA.filter((item) => !bIds.has(item.id));
  const uniqueToB = taxaB.filter((item) => !aIds.has(item.id));

  return {
    regionA,
    regionB,
    overlapTaxa,
    uniqueToA,
    uniqueToB,
    overlapCount: overlapTaxa.length,
    uniqueCountA: uniqueToA.length,
    uniqueCountB: uniqueToB.length
  };
}
