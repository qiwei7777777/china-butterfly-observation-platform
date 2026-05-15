export type RawTaxonRecord = {
  scientificName: string;
  canonicalName: string;
  authorship?: string;
  taxonRank?: string;
  taxonomicStatus?: string;
  family?: string;
  genus?: string;
  chineseName?: string;
  vernacularNames?: Array<{
    languageCode: string;
    vernacularName: string;
    isPreferred: boolean;
    source: string;
  }>;
  source: string;
  sourceId?: string;
  acceptedScientificName?: string;
  familyKey?: number;
  genusKey?: number;
  usageKey?: number;
};

export type RawOccurrenceRecord = {
  key?: number;
  scientificName?: string;
  acceptedScientificName?: string;
  taxonKey?: number;
  acceptedTaxonKey?: number;
  taxonRank?: string;
  countryCode?: string;
  stateProvince?: string;
  family?: string;
  familyKey?: number;
  genus?: string;
  genusKey?: number;
  locality?: string;
  decimalLatitude?: number;
  decimalLongitude?: number;
  eventDate?: string;
  basisOfRecord?: string;
  issue?: string[];
  source: string;
};

export type TaxaCsvRecord = {
  scientificName: string;
  canonicalName: string;
  chineseName: string;
  authorship: string;
  taxonRank: string;
  taxonomicStatus: string;
  family: string;
  genus: string;
  source: string;
};

export type VernacularCsvRecord = {
  scientificName: string;
  languageCode: string;
  vernacularName: string;
  isPreferred: string;
  source: string;
};

export type DistributionCsvRecord = {
  scientificName: string;
  regionName: string;
  distributionStatus: string;
  source: string;
  notes: string;
};

export type BuildReport = {
  startedAt: string;
  endedAt: string;
  strict: boolean;
  dataSources: string[];
  taxonomyRows: number;
  distributionRows: number;
  failedCount: number;
  errorSummary: string[];
  generatedFiles: string[];
};
