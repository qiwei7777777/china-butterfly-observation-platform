export type TaxonomicStatus = "accepted" | "synonym" | "misapplied" | "unresolved";

export type TaxonRank =
  | "kingdom"
  | "phylum"
  | "class"
  | "order"
  | "superfamily"
  | "family"
  | "subfamily"
  | "tribe"
  | "genus"
  | "subgenus"
  | "species"
  | "subspecies";

export type RegionLevel = "country" | "province" | "city" | "county" | "custom";
export type DistributionStatus = "present" | "endemic" | "introduced" | "doubtful" | "historical";
export type BasisOfRecord = "HumanObservation" | "PreservedSpecimen" | "MachineObservation" | "MaterialSample";
export type MediaType = "image" | "audio" | "video";
export type SexType = "male" | "female" | "mixed" | "unknown";
export type LifeStageType = "egg" | "larva" | "pupa" | "adult" | "unknown";
export type UserRole = "admin" | "researcher" | "member";
export type ReferenceSourceType = "paper" | "book" | "website" | "database";
export type TaxonReferenceRelationType =
  | "description_source"
  | "distribution_source"
  | "image_source"
  | "taxonomy_source";
export type OccurrenceStatus = "present" | "absent";
export type CollectionTargetLevel = "dream" | "priority" | "normal";

export type Taxon = {
  id: string;
  taxonID?: string | null;
  parentTaxonId?: string | null;
  acceptedTaxonId?: string | null;
  scientificName: string;
  authorship?: string | null;
  canonicalName: string;
  chineseName?: string | null;
  englishName?: string | null;
  taxonRank: TaxonRank;
  taxonomicStatus: TaxonomicStatus;
  kingdom?: string | null;
  phylum?: string | null;
  className?: string | null;
  orderName?: string | null;
  superfamily?: string | null;
  family?: string | null;
  subfamily?: string | null;
  tribe?: string | null;
  genus?: string | null;
  subgenus?: string | null;
  specificEpithet?: string | null;
  infraspecificEpithet?: string | null;
  nameAccordingTo?: string | null;
  namePublishedIn?: string | null;
  remarks?: string | null;
  isButterfly: boolean;
  createdAt: string;
  updatedAt: string;
};

export type VernacularName = {
  id: string;
  taxonId: string;
  languageCode: string;
  vernacularName: string;
  isPreferred: boolean;
  source?: string | null;
  remarks?: string | null;
};

export type TaxonDescription = {
  id: string;
  taxonId: string;
  diagnosis?: string | null;
  morphologyMale?: string | null;
  morphologyFemale?: string | null;
  immatureStages?: string | null;
  hostPlantsText?: string | null;
  nectarPlantsText?: string | null;
  habitat?: string | null;
  behavior?: string | null;
  phenology?: string | null;
  conservationStatus?: string | null;
  endemicity?: string | null;
  rarityLevel?: string | null;
  chinaDistributionText?: string | null;
  globalDistributionText?: string | null;
  notes?: string | null;
  updatedAt: string;
};

export type Reference = {
  id: string;
  title: string;
  authors?: string | null;
  year?: number | null;
  journalOrPublisher?: string | null;
  url?: string | null;
  doi?: string | null;
  citationText?: string | null;
  sourceType: ReferenceSourceType;
  notes?: string | null;
};

export type TaxonReference = {
  id: string;
  taxonId: string;
  referenceId: string;
  relationType: TaxonReferenceRelationType;
  notes?: string | null;
};

export type AdministrativeRegion = {
  id: string;
  parentRegionId?: string | null;
  regionName: string;
  regionCode?: string | null;
  regionLevel: RegionLevel;
  centerLatitude?: number | null;
  centerLongitude?: number | null;
  sortOrder: number;
  isActive: boolean;
};

export type TaxonDistribution = {
  id: string;
  taxonId: string;
  regionId: string;
  distributionStatus: DistributionStatus;
  sourceReferenceId?: string | null;
  note?: string | null;
};

export type ObservationEvent = {
  id: string;
  userId?: string | null;
  eventDate: string;
  eventTime?: string | null;
  endDate?: string | null;
  basisOfRecord: BasisOfRecord;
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
  createdAt: string;
  updatedAt: string;
};

export type ObservationRecord = {
  id: string;
  eventId: string;
  taxonId: string;
  individualCount?: number | null;
  sex: SexType;
  lifeStage: LifeStageType;
  behavior?: string | null;
  identificationQualifier?: string | null;
  identified: boolean;
  occurrenceStatus: OccurrenceStatus;
  establishmentMeans?: string | null;
  remarks?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MediaAsset = {
  id: string;
  taxonId?: string | null;
  observationRecordId?: string | null;
  observationEventId?: string | null;
  mediaType: MediaType;
  url: string;
  thumbnailUrl?: string | null;
  title?: string | null;
  caption?: string | null;
  photographer?: string | null;
  copyrightHolder?: string | null;
  license?: string | null;
  sourceReferenceId?: string | null;
  shotDate?: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

export type User = {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  displayName?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CollectionTarget = {
  id: string;
  userId: string;
  taxonId: string;
  targetLevel: CollectionTargetLevel;
  targetRegionId?: string | null;
  notes?: string | null;
  createdAt: string;
};

export type TaxonTreeNode = {
  id: string;
  name: string;
  rank: TaxonRank;
  taxonomicStatus: TaxonomicStatus;
  children: TaxonTreeNode[];
};

export type TaxonomyFocusNode = {
  id: string;
  scientificName: string;
  canonicalName: string;
  chineseName?: string | null;
  rank: TaxonRank;
  taxonomicStatus: TaxonomicStatus;
  parentTaxonId?: string | null;
  childCount: number;
  distributionCount: number;
  vernacularCount: number;
};

export type TaxonomyFocusPayload = {
  rootNodeId: string | null;
  focusNode: TaxonomyFocusNode;
  parentNode: TaxonomyFocusNode | null;
  ancestors: TaxonomyFocusNode[];
  siblings: TaxonomyFocusNode[];
  children: TaxonomyFocusNode[];
  grandchildren: Array<{
    parentId: string;
    items: TaxonomyFocusNode[];
    hiddenCount: number;
  }>;
  breadcrumb: TaxonomyFocusNode[];
  relatedNodeIds: string[];
};

export type TaxonDetail = {
  taxon: Taxon;
  acceptedTaxon: Taxon | null;
  synonyms: Taxon[];
  description: TaxonDescription | null;
  vernacularNames: VernacularName[];
  mediaAssets: MediaAsset[];
  distributions: (TaxonDistribution & { region: AdministrativeRegion })[];
  references: (TaxonReference & { reference: Reference })[];
  observationSummary: {
    totalRecords: number;
    totalEvents: number;
    latestEventDate?: string;
  };
  observations: (ObservationRecord & { event: ObservationEvent; mediaAssets: MediaAsset[] })[];
};

export type RegionProgress = {
  region: AdministrativeRegion;
  checklistTaxaCount: number;
  observedTaxaCount: number;
  observationEventCount: number;
  observationRecordCount: number;
  completionRatio: number;
};

export type RegionOverlap = {
  regionA: AdministrativeRegion;
  regionB: AdministrativeRegion;
  overlapTaxa: Taxon[];
  uniqueToA: Taxon[];
  uniqueToB: Taxon[];
  overlapCount: number;
  uniqueCountA: number;
  uniqueCountB: number;
};

export type ObservationBundle = {
  event: ObservationEvent;
  records: (ObservationRecord & { taxon: Taxon; mediaAssets: MediaAsset[] })[];
  mediaAssets: MediaAsset[];
  region: AdministrativeRegion | null;
};
