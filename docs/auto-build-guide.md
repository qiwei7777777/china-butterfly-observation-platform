# 中国蝴蝶数据库自动构建与导入指南

## 1. 系统目标

本系统用于构建一条可重复运行的数据管道，完成以下任务：

- 自动抓取中国蝴蝶基础分类数据（CoL + GBIF）
- 自动抓取中国范围 GBIF occurrence 记录并聚合省级分布候选
- 生成可审查的中间文件与可导入 CSV
- 对接现有导入脚本写入 PostgreSQL
- 保留来源、日志、错误摘要与总报告

说明：本系统输出的是“基础可用数据包”，不是最终权威名录，必须保留人工复核环节。

## 2. 数据来源说明

分类学主干来源（优先级）：

1. Catalogue of Life API
2. GBIF Species API

分布候选来源（优先级）：

1. GBIF Occurrence API（中国范围）
2. 人工维护省级 checklist（后续可追加）

观察数据来源（接口预留）：

- `data/generated/observations.csv`（用户自有数据）
- iNaturalist 导出（后续扩展）

关键风险说明：GBIF occurrence 是“出现证据”，不等于完整官方名录，导出的分布默认标记为 `native_candidate`。

## 3. 目录结构

```text
data/
  raw/            原始抓取 JSON
  intermediate/   清洗中间产物（可审查）
  generated/      最终导入 CSV
  reports/        构建报告与错误摘要
```

## 4. 脚本说明

- `scripts/fetch-col-taxa.ts`：抓取 CoL 蝴蝶相关物种原始数据
- `scripts/fetch-gbif-species.ts`：抓取 GBIF Species 中国蝴蝶相关原始数据
- `scripts/normalize-taxa.ts`：合并去重、区分 accepted/synonym，生成 `taxa.csv` 与 `vernacular_names.csv`
- `scripts/build-taxonomy.ts`：taxonomy 子流程总控
- `scripts/fetch-gbif-occurrence.ts`：抓取 GBIF Occurrence 中国蝴蝶记录
- `scripts/normalize-distribution.ts`：聚合省级分布候选，生成 `distribution.csv`
- `scripts/build-distribution.ts`：distribution 子流程总控
- `scripts/run-full-build.ts`：全流程总控，含 regions 生成、CSV 校验、总报告输出
- `scripts/build-butterfly-dataset.ts`：`run-full-build` 的别名入口
- `scripts/import-generated-dataset.ts`：按顺序导入 `generated` 目录数据

## 5. 运行顺序

推荐直接执行一键流程：

```bash
npm run dataset:full
```

分步执行：

```bash
npm run build:dataset
npm run import:generated
```

严格模式：

```bash
npm run build:dataset -- --strict
npm run import:generated -- --strict
```

## 6. 输出文件说明

构建输出（核心）：

- `data/generated/regions.csv`
- `data/generated/taxa.csv`
- `data/generated/vernacular_names.csv`
- `data/generated/distribution.csv`

原始数据：

- `data/raw/col_taxa_raw.json`
- `data/raw/gbif_species_raw.json`
- `data/raw/gbif_occurrence_raw.json`

中间文件：

- `data/intermediate/taxa_normalized.json`
- `data/intermediate/distribution_normalized.json`

总报告：

- `data/reports/build-report.json`

## 7. 如何审查 generated CSV

建议按以下要点人工抽检：

1. `taxa.csv`：
- `scientificName` 是否重复
- `taxonomicStatus` 是否区分 accepted/synonym
- `family/genus` 是否为空

2. `distribution.csv`：
- `regionName` 是否全部落在中国 34 省级范围
- `distributionStatus` 是否为 `native_candidate` 或 `present`
- `notes` 是否标注“GBIF出现记录聚合”

3. 来源字段：
- `source` 是否可追溯到 API/数据源

## 8. 如何导入数据库

确保数据库可连接后执行：

```bash
npm run import:generated
```

内部顺序：

1. `import:regions`
2. `import:taxa`
3. `import:distribution`

如需导入个人观察数据：

```bash
npm run import:observations -- data/templates/observations.csv --strict
```

## 9. 常见报错排查

1. API 抓取失败（429/5xx）
- 现象：`fetch-*` 脚本报错或数据量偏小
- 处理：重试；必要时降低单页 limit 或分时段执行

2. `taxa.csv` 为空
- 现象：`normalize-taxa` 报关键错误
- 处理：检查 `data/raw/col_taxa_raw.json` 与 `data/raw/gbif_species_raw.json` 是否有 `rows`

3. `distribution.csv` 行数过少
- 现象：大量记录被丢弃
- 处理：检查 `stateProvince` 映射规则与 `taxa.csv` 学名覆盖率

4. 导入 distribution 失败
- 现象：`scientificName 未匹配 Taxon` 或 `regionName 未匹配 AdministrativeRegion`
- 处理：确认已按顺序导入；确认 CSV 名称与数据库名称一致

## 10. 数据质量风险说明

- occurrence 聚合只能作为“基础候选分布”，不能替代专家审定区系名录。
- 同物异名、拼写差异、旧分类体系可能导致匹配偏差。
- `stateProvince` 字段存在噪声，省级映射存在漏配风险。
- 中文名并非所有来源都稳定，`vernacular_names.csv` 需人工确认首选名。

建议在每次扩库后进行人工复核，并把复核结果维护到人工 checklist 文件中再回灌系统。
