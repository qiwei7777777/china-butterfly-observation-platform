import type { AdministrativeRegion, MediaAsset, ObservationEvent, ObservationRecord, Reference, Taxon, TaxonDescription, TaxonDistribution, TaxonReference, VernacularName } from "@/lib/types";

export function toIso(value: Date | string | null | undefined) {
  if (!value) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  return value.toISOString();
}

export function mapTaxon(item: any): Taxon {
  return {
    ...item,
    createdAt: toIso(item.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(item.updatedAt) ?? new Date().toISOString()
  };
}

export function mapRegion(item: any): AdministrativeRegion {
  return item;
}

export function mapVernacular(item: any): VernacularName {
  return item;
}

export function mapDescription(item: any): TaxonDescription {
  return {
    ...item,
    updatedAt: toIso(item.updatedAt) ?? new Date().toISOString()
  };
}

export function mapDistribution(item: any): TaxonDistribution {
  return item;
}

export function mapReference(item: any): Reference {
  return item;
}

export function mapTaxonReference(item: any): TaxonReference {
  return item;
}

export function mapEvent(item: any): ObservationEvent {
  return {
    ...item,
    eventDate: toIso(item.eventDate) ?? new Date().toISOString(),
    endDate: toIso(item.endDate) ?? null,
    createdAt: toIso(item.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(item.updatedAt) ?? new Date().toISOString()
  };
}

export function mapRecord(item: any): ObservationRecord {
  return {
    ...item,
    createdAt: toIso(item.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(item.updatedAt) ?? new Date().toISOString()
  };
}

export function mapMedia(item: any): MediaAsset {
  return {
    ...item,
    shotDate: toIso(item.shotDate) ?? null
  };
}
