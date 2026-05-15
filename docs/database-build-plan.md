# 数据库真实数据建设计划

## 数据建设目标

- 以 PostgreSQL + Prisma 为唯一权威数据源，逐步替代演示数据。
- 建立可重复执行、可回溯、可校验的 CSV 批量导入流程。
- 保障 Taxon、区域、分布、观察记录四条主线数据关联完整。
- 为后续 API 查询、页面展示与统计分析提供稳定数据基础。

## 数据层级

### 1) Taxon（分类单元）

- 对应表：`Taxon`
- 关键字段：`scientificName`、`canonicalName`、`taxonRank`、`taxonomicStatus`
- 作用：统一物种命名与分类树结构，为 Distribution / Observation 提供外键匹配基础。

### 2) Distribution（名录分布）

- 对应表：`TaxonDistribution`
- 关键字段：`taxonId`、`regionId`、`distributionStatus`
- 作用：存储公共分布信息，支撑区域 checklist 与分布分析。

### 3) Observation（观察记录）

- 对应表：`ObservationEvent` + `ObservationRecord`
- 关键字段：`eventDate`、`regionId`、`taxonId`、`individualCount`、坐标
- 作用：记录真实时间地点下的观察事实，形成可追踪证据链。

### 4) Knowledge（知识层）

- 对应表：`TaxonDescription`、`Reference`、`TaxonReference`、`VernacularName`
- 作用：沉淀描述文本、文献来源、中文名/俗名等知识性信息。
- 说明：本轮重点完成 Taxon/Distribution/Observation 主干，Knowledge 随数据来源逐步补齐。

## 导入顺序

1. 导入 `regions.csv`：先建立 `AdministrativeRegion` 层级。
2. 导入 `taxa.csv`：建立科/属/种及学名体系。
3. 导入 `distribution.csv`：将 `scientificName + regionName` 关联为分布记录。
4. 导入 `observations.csv`：写入观察事件与观察记录。
5. 导入后验证页面与 API：
   - `/regions`、`/regions/[id]`
   - `/taxa`、`/taxa/[id]`
   - `/observations`、`/observations/[id]`
   - `GET /api/taxa`、`GET /api/regions`、`GET /api/observations`

## 校验规则

导入脚本统一执行以下校验：

- 必填字段校验：空值直接记为错误行。
- `scientificName` 匹配 `Taxon`（distribution / observations）。
- `regionName`/`province`/`city` 匹配 `AdministrativeRegion`。
- 日期格式校验：仅接受 `YYYY-MM-DD` 或 ISO-8601。
- 经纬度范围校验：`latitude -90~90`，`longitude -180~180`。
- 枚举值校验：`taxonRank`、`taxonomicStatus`、`distributionStatus`、`sex`、`lifeStage`、`regionLevel`。
- 导入报告：输出成功/失败/错误行，落盘 `import-report.json`。
- 严格模式：`--strict` 下遇到错误立即中止本次导入。
- 事务写入：每行在事务内写入，避免半写入状态。

## 数据来源说明

建议来源分层管理：

- 分类学名录：国家生物物种名录、权威分类数据库、正式论文附录。
- 行政区划：国家统计局行政区划标准或政府公开数据。
- 分布数据：专著、区系论文、审校后的馆藏/数据库记录。
- 观察数据：标准化野外记录、监测项目数据、审核后的社区记录。

数据入库时应在 CSV `source` 字段填写可追溯来源（文献题名、数据库名称、版本或链接），以便后续审计和更新。

