-- CreateEnum
CREATE TYPE "TaxonomicStatus" AS ENUM ('accepted', 'synonym', 'misapplied', 'unresolved');

-- CreateEnum
CREATE TYPE "TaxonRank" AS ENUM ('kingdom', 'phylum', 'class', 'order', 'superfamily', 'family', 'subfamily', 'tribe', 'genus', 'subgenus', 'species', 'subspecies');

-- CreateEnum
CREATE TYPE "RegionLevel" AS ENUM ('country', 'province', 'city', 'county', 'custom');

-- CreateEnum
CREATE TYPE "DistributionStatus" AS ENUM ('present', 'endemic', 'introduced', 'doubtful', 'historical');

-- CreateEnum
CREATE TYPE "BasisOfRecord" AS ENUM ('HumanObservation', 'PreservedSpecimen', 'MachineObservation', 'MaterialSample');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('image', 'audio', 'video');

-- CreateEnum
CREATE TYPE "SexType" AS ENUM ('male', 'female', 'mixed', 'unknown');

-- CreateEnum
CREATE TYPE "LifeStageType" AS ENUM ('egg', 'larva', 'pupa', 'adult', 'unknown');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'researcher', 'member');

-- CreateEnum
CREATE TYPE "ReferenceSourceType" AS ENUM ('paper', 'book', 'website', 'database');

-- CreateEnum
CREATE TYPE "TaxonReferenceRelationType" AS ENUM ('description_source', 'distribution_source', 'image_source', 'taxonomy_source');

-- CreateEnum
CREATE TYPE "OccurrenceStatus" AS ENUM ('present', 'absent');

-- CreateEnum
CREATE TYPE "CollectionTargetLevel" AS ENUM ('dream', 'priority', 'normal');

-- CreateTable
CREATE TABLE "taxa" (
    "id" TEXT NOT NULL,
    "taxonID" TEXT,
    "parent_taxon_id" TEXT,
    "accepted_taxon_id" TEXT,
    "scientificName" TEXT NOT NULL,
    "authorship" TEXT,
    "canonicalName" TEXT NOT NULL,
    "chinese_name" TEXT,
    "english_name" TEXT,
    "taxon_rank" "TaxonRank" NOT NULL,
    "taxonomic_status" "TaxonomicStatus" NOT NULL DEFAULT 'accepted',
    "kingdom" TEXT,
    "phylum" TEXT,
    "class_name" TEXT,
    "order_name" TEXT,
    "superfamily" TEXT,
    "family" TEXT,
    "subfamily" TEXT,
    "tribe" TEXT,
    "genus" TEXT,
    "subgenus" TEXT,
    "specific_epithet" TEXT,
    "infraspecific_epithet" TEXT,
    "name_according_to" TEXT,
    "name_published_in" TEXT,
    "remarks" TEXT,
    "is_butterfly" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "taxa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vernacular_names" (
    "id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "language_code" TEXT NOT NULL,
    "vernacular_name" TEXT NOT NULL,
    "is_preferred" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "remarks" TEXT,

    CONSTRAINT "vernacular_names_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxon_descriptions" (
    "id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "diagnosis" TEXT,
    "morphology_male" TEXT,
    "morphology_female" TEXT,
    "immature_stages" TEXT,
    "host_plants_text" TEXT,
    "nectar_plants_text" TEXT,
    "habitat" TEXT,
    "behavior" TEXT,
    "phenology" TEXT,
    "conservation_status" TEXT,
    "endemicity" TEXT,
    "rarity_level" TEXT,
    "china_distribution_text" TEXT,
    "global_distribution_text" TEXT,
    "notes" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "taxon_descriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "references" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT,
    "year" INTEGER,
    "journal_or_publisher" TEXT,
    "url" TEXT,
    "doi" TEXT,
    "citation_text" TEXT,
    "source_type" "ReferenceSourceType" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxon_references" (
    "id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "relation_type" "TaxonReferenceRelationType" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "taxon_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "administrative_regions" (
    "id" TEXT NOT NULL,
    "parent_region_id" TEXT,
    "region_name" TEXT NOT NULL,
    "region_code" TEXT,
    "region_level" "RegionLevel" NOT NULL,
    "center_latitude" DOUBLE PRECISION,
    "center_longitude" DOUBLE PRECISION,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "administrative_regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxon_distributions" (
    "id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "region_id" TEXT NOT NULL,
    "distribution_status" "DistributionStatus" NOT NULL,
    "source_reference_id" TEXT,
    "note" TEXT,

    CONSTRAINT "taxon_distributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observation_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "event_date" TIMESTAMP(3) NOT NULL,
    "event_time" TEXT,
    "end_date" TIMESTAMP(3),
    "basis_of_record" "BasisOfRecord" NOT NULL,
    "recorded_by" TEXT,
    "identified_by" TEXT,
    "sampling_protocol" TEXT,
    "field_number" TEXT,
    "locality" TEXT,
    "region_id" TEXT,
    "decimal_latitude" DOUBLE PRECISION,
    "decimal_longitude" DOUBLE PRECISION,
    "coordinate_uncertainty_in_meters" DOUBLE PRECISION,
    "geodetic_datum" TEXT,
    "elevation_in_meters" DOUBLE PRECISION,
    "habitat" TEXT,
    "weather" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "observation_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observation_records" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "individual_count" INTEGER,
    "sex" "SexType" NOT NULL DEFAULT 'unknown',
    "life_stage" "LifeStageType" NOT NULL DEFAULT 'unknown',
    "behavior" TEXT,
    "identification_qualifier" TEXT,
    "identified" BOOLEAN NOT NULL DEFAULT false,
    "occurrence_status" "OccurrenceStatus" NOT NULL DEFAULT 'present',
    "establishment_means" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "observation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "taxon_id" TEXT,
    "observation_record_id" TEXT,
    "observation_event_id" TEXT,
    "media_type" "MediaType" NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "title" TEXT,
    "caption" TEXT,
    "photographer" TEXT,
    "copyright_holder" TEXT,
    "license" TEXT,
    "source_reference_id" TEXT,
    "shot_date" TIMESTAMP(3),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'member',
    "display_name" TEXT,
    "avatar_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_targets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "taxon_id" TEXT NOT NULL,
    "target_level" "CollectionTargetLevel" NOT NULL,
    "target_region_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_targets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "taxa_taxonID_key" ON "taxa"("taxonID");

-- CreateIndex
CREATE INDEX "taxa_scientificName_idx" ON "taxa"("scientificName");

-- CreateIndex
CREATE INDEX "taxa_canonicalName_idx" ON "taxa"("canonicalName");

-- CreateIndex
CREATE INDEX "taxa_chinese_name_idx" ON "taxa"("chinese_name");

-- CreateIndex
CREATE INDEX "taxa_taxon_rank_idx" ON "taxa"("taxon_rank");

-- CreateIndex
CREATE INDEX "taxa_parent_taxon_id_idx" ON "taxa"("parent_taxon_id");

-- CreateIndex
CREATE UNIQUE INDEX "taxa_scientificName_taxonomic_status_key" ON "taxa"("scientificName", "taxonomic_status");

-- CreateIndex
CREATE INDEX "vernacular_names_vernacular_name_idx" ON "vernacular_names"("vernacular_name");

-- CreateIndex
CREATE UNIQUE INDEX "vernacular_names_taxon_id_language_code_vernacular_name_key" ON "vernacular_names"("taxon_id", "language_code", "vernacular_name");

-- CreateIndex
CREATE UNIQUE INDEX "taxon_descriptions_taxon_id_key" ON "taxon_descriptions"("taxon_id");

-- CreateIndex
CREATE UNIQUE INDEX "taxon_references_taxon_id_reference_id_relation_type_key" ON "taxon_references"("taxon_id", "reference_id", "relation_type");

-- CreateIndex
CREATE UNIQUE INDEX "administrative_regions_region_code_key" ON "administrative_regions"("region_code");

-- CreateIndex
CREATE INDEX "administrative_regions_parent_region_id_idx" ON "administrative_regions"("parent_region_id");

-- CreateIndex
CREATE UNIQUE INDEX "administrative_regions_parent_region_id_region_name_region__key" ON "administrative_regions"("parent_region_id", "region_name", "region_level");

-- CreateIndex
CREATE INDEX "taxon_distributions_region_id_idx" ON "taxon_distributions"("region_id");

-- CreateIndex
CREATE INDEX "taxon_distributions_taxon_id_idx" ON "taxon_distributions"("taxon_id");

-- CreateIndex
CREATE UNIQUE INDEX "taxon_distributions_taxon_id_region_id_key" ON "taxon_distributions"("taxon_id", "region_id");

-- CreateIndex
CREATE INDEX "observation_events_region_id_idx" ON "observation_events"("region_id");

-- CreateIndex
CREATE INDEX "observation_events_event_date_idx" ON "observation_events"("event_date");

-- CreateIndex
CREATE INDEX "observation_records_taxon_id_idx" ON "observation_records"("taxon_id");

-- CreateIndex
CREATE INDEX "observation_records_event_id_idx" ON "observation_records"("event_id");

-- CreateIndex
CREATE INDEX "media_assets_taxon_id_idx" ON "media_assets"("taxon_id");

-- CreateIndex
CREATE INDEX "media_assets_observation_record_id_idx" ON "media_assets"("observation_record_id");

-- CreateIndex
CREATE INDEX "media_assets_observation_event_id_idx" ON "media_assets"("observation_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "collection_targets_user_id_taxon_id_target_region_id_key" ON "collection_targets"("user_id", "taxon_id", "target_region_id");

-- AddForeignKey
ALTER TABLE "taxa" ADD CONSTRAINT "taxa_parent_taxon_id_fkey" FOREIGN KEY ("parent_taxon_id") REFERENCES "taxa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxa" ADD CONSTRAINT "taxa_accepted_taxon_id_fkey" FOREIGN KEY ("accepted_taxon_id") REFERENCES "taxa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vernacular_names" ADD CONSTRAINT "vernacular_names_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_descriptions" ADD CONSTRAINT "taxon_descriptions_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_references" ADD CONSTRAINT "taxon_references_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_references" ADD CONSTRAINT "taxon_references_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "references"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "administrative_regions" ADD CONSTRAINT "administrative_regions_parent_region_id_fkey" FOREIGN KEY ("parent_region_id") REFERENCES "administrative_regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_distributions" ADD CONSTRAINT "taxon_distributions_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_distributions" ADD CONSTRAINT "taxon_distributions_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "administrative_regions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxon_distributions" ADD CONSTRAINT "taxon_distributions_source_reference_id_fkey" FOREIGN KEY ("source_reference_id") REFERENCES "references"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observation_events" ADD CONSTRAINT "observation_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observation_events" ADD CONSTRAINT "observation_events_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "administrative_regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observation_records" ADD CONSTRAINT "observation_records_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "observation_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observation_records" ADD CONSTRAINT "observation_records_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_observation_record_id_fkey" FOREIGN KEY ("observation_record_id") REFERENCES "observation_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_observation_event_id_fkey" FOREIGN KEY ("observation_event_id") REFERENCES "observation_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_source_reference_id_fkey" FOREIGN KEY ("source_reference_id") REFERENCES "references"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_taxon_id_fkey" FOREIGN KEY ("taxon_id") REFERENCES "taxa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_targets" ADD CONSTRAINT "collection_targets_target_region_id_fkey" FOREIGN KEY ("target_region_id") REFERENCES "administrative_regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
