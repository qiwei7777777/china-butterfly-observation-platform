# 数据库导入映射建议

## Processed 文件与数据库实体对应关系

- `data/processed/taxon_accepted.csv` -> `Taxon`
- `data/processed/taxon_synonym.csv` -> `Taxon`
- `data/processed/vernacular_names.csv` -> `VernacularName`
- `data/processed/occurrence_clean.csv` -> `Occurrence` 或现有 observation / record 明细表
- `data/processed/taxon_distribution.csv` -> `TaxonDistribution`
- `data/processed/administrative_regions.csv` -> `AdministrativeRegion`

## CSV 列与数据库建议字段

### taxon_accepted.csv / taxon_synonym.csv

- `scientificName` -> `Taxon.scientificName`
- `canonicalName` -> `Taxon.canonicalName`
- `rank` -> `Taxon.taxonRank`
- `status` -> `Taxon.taxonomicStatus`
- `family` -> `Taxon.family`
- `genus` -> `Taxon.genus`
- `species` -> `Taxon.specificEpithet` 或导入阶段拆分
- `source` -> `Taxon.nameAccordingTo` / `remarks` / 自定义来源字段
- `gbifTaxonKey` -> `Taxon.taxonID` 或扩展字段
- `acceptedGbifTaxonKey` -> synonym 建链辅助字段

### vernacular_names.csv

- `language` -> `VernacularName.languageCode`
- `name` -> `VernacularName.vernacularName`
- `isPreferred` -> `VernacularName.isPreferred`
- `source` -> `VernacularName.source`
- `scientificName` / `canonicalName` -> 导入阶段匹配 `taxonId`

### occurrence_clean.csv

- `scientificNameRaw` -> 原始学名字段
- `acceptedScientificName` / `canonicalName` -> 导入阶段匹配 `taxonId`
- `basisOfRecord` -> 现有 `BasisOfRecord`
- `occurrenceStatus` -> 现有 `OccurrenceStatus`
- `eventDate` / `year` / `month` / `day` -> 事件字段
- `province` / `city` / `county` -> 导入阶段映射 `regionId`
- `latitude` / `longitude` -> 坐标字段
- `rawDatasetName` / `sourceReference` -> 来源字段

### taxon_distribution.csv

- `canonicalName` -> 导入阶段匹配 `taxonId`
- `province` / `city` / `county` -> 导入阶段匹配 `regionId`
- `recordCount` -> 统计字段或备注字段
- `firstObservedAt` / `lastObservedAt` -> 扩展字段或备注
- `source` -> 来源
- `evidenceType` -> 备注或扩展字段

### administrative_regions.csv

- `name` -> `AdministrativeRegion.regionName`
- `slug` -> 可作为扩展字段或辅助映射键
- `level` -> `AdministrativeRegion.regionLevel`
- `parentName` -> 导入阶段查出 `parentRegionId`
- `source` -> 备注或扩展字段

## 哪些字段可直接导入

- Taxon 的 `scientificName`、`canonicalName`、`taxonRank`、`taxonomicStatus`、`family`、`genus`
- VernacularName 的 `languageCode`、`vernacularName`、`isPreferred`
- AdministrativeRegion 的 `regionName`、`regionLevel`

## 哪些字段需要导入时关联 id

- `taxon_synonym.csv` 需要把 synonym 的 `acceptedTaxonId` 关联到 accepted taxon
- `vernacular_names.csv` 需要通过学名匹配 `taxonId`
- `occurrence_clean.csv` 需要关联 `taxonId` 与 `regionId`
- `taxon_distribution.csv` 需要关联 `taxonId` 与 `regionId`
- `administrative_regions.csv` 的 `parentName` 需要解析为 `parentRegionId`

## 两阶段及三阶段导入建议

1. 第一阶段导入 accepted taxon，建立 `scientificName` / `canonicalName` -> `id` 索引。
2. 第二阶段导入 synonym，并通过 `canonicalName` 或 `acceptedGbifTaxonKey` 回填 `acceptedTaxonId`。
3. 第三阶段导入行政区、occurrence、distribution，并在导入层解析 `taxonId` 与 `regionId`。

## 特别说明

- 因为 CSV 内没有数据库 id，真实导入必须分阶段进行。
- 当前 processed 文件优先服务 Prisma 导入层，不建议把数据库 id 反写回清洗结果。
- 若现有 Prisma schema 与输出列名不一致，建议在导入脚本做映射，不直接改 schema。
