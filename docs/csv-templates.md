# CSV 模板说明（真实数据建设）

本说明对应以下导入命令：

- `npm run import:regions -- <csv-file>`
- `npm run import:taxa -- <csv-file>`
- `npm run import:distribution -- <csv-file>`
- `npm run import:observations -- <csv-file>`

通用规则：

- 文件编码：UTF-8
- 第一行：必须为表头
- 严格模式：追加 `--strict`，首个错误即中止
- 可选错误阈值：`--max-errors=50`
- 导入报告：控制台摘要 + `import-report.json`（含错误行明细）

## 1. regions.csv

字段：

- `regionName`：区域名称，必填
- `regionCode`：区域编码，可选
- `regionLevel`：区域层级，必填，枚举：`country|province|city|county|custom`
- `parentRegionName`：父级区域名称，可选（有父级时建议填写）

示例：

```csv
regionName,regionCode,regionLevel,parentRegionName
中国,CN,country,
广东省,CN-GD,province,中国
云南省,CN-YN,province,中国
四川省,CN-SC,province,中国
```

## 2. taxa.csv

字段：

- `scientificName`：学名，必填
- `canonicalName`：规范名，必填
- `chineseName`：中文名，可选
- `authorship`：命名作者，可选
- `taxonRank`：分类阶元，必填，枚举参考 Prisma `TaxonRank`
- `taxonomicStatus`：分类状态，必填，枚举：`accepted|synonym|misapplied|unresolved`
- `family`：科名，必填
- `genus`：属名，必填
- `source`：来源说明，必填（文献/数据库/版本）

示例：

```csv
scientificName,canonicalName,chineseName,authorship,taxonRank,taxonomicStatus,family,genus,source
Papilio xuthus,Papilio xuthus,柑橘凤蝶,Linnaeus 1767,species,accepted,Papilionidae,Papilio,CoL
Pieris rapae,Pieris rapae,菜粉蝶,Linnaeus 1758,species,accepted,Pieridae,Pieris,CoL
Danaus chrysippus,Danaus chrysippus,虎斑蝶,Linnaeus 1758,species,accepted,Nymphalidae,Danaus,CoL
```

## 3. distribution.csv

字段：

- `scientificName`：学名，必填（必须匹配 `Taxon`）
- `regionName`：区域名称，必填（必须匹配 `AdministrativeRegion`）
- `distributionStatus`：分布状态，必填，枚举：`present|endemic|introduced|doubtful|historical`
- 兼容值：`native`（导入时自动映射到 `present`）
- `source`：来源说明，必填
- `notes`：备注，可选

示例：

```csv
scientificName,regionName,distributionStatus,source,notes
Papilio xuthus,广东省,native,中国蝴蝶志,常见
Papilio machaon,云南省,native,中国蝴蝶志,山区常见
Danaus chrysippus,海南省,native,观察记录,热带种
```

## 4. observations.csv

字段：

- `eventDate`：观察日期，必填，格式 `YYYY-MM-DD` 或 ISO-8601
- `province`：省级名称，必填（匹配 `AdministrativeRegion`）
- `city`：市级名称，可选（当前作为地点文本，不强制匹配行政区）
- `locality`：具体地点，必填
- `scientificName`：学名，必填（匹配 `Taxon`）
- `individualCount`：个体数，必填，非负整数
- `sex`：性别，可选，枚举：`male|female|mixed|unknown`，留空时默认 `unknown`
- `lifeStage`：虫态，可选，枚举：`egg|larva|pupa|adult|unknown`，留空时默认 `unknown`
- `latitude`：纬度，必填，范围 `-90~90`
- `longitude`：经度，必填，范围 `-180~180`
- `notes`：备注，可选

示例：

```csv
eventDate,province,city,locality,scientificName,individualCount,sex,lifeStage,latitude,longitude,notes
2024-05-12,广东省,广州市,白云山,Papilio xuthus,2,male,adult,23.162,113.295,花丛吸蜜
2024-06-02,广东省,深圳市,梧桐山,Pieris rapae,5,,adult,22.560,114.180,常见
2024-07-15,海南省,三亚市,亚龙湾,Danaus chrysippus,3,,adult,18.300,109.500,海岸林
```

