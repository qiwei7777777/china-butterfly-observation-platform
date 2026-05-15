# 第一批数据清洗增强 V2 指南

## 1. 当前第一批数据存在的问题
- accepted species 被固定截断在 200 条，无法覆盖当前中国 occurrence 中已经出现的大量物种。
- distribution 过度依赖 `scientificName` 精确匹配，导致很多可用记录因为 accepted 清单过窄或学名带作者而被丢弃。
- 香港、澳门、自治区英文别名和区县级名称没有集中映射，`Tai Po`、`Tuen Mun`、`Ilhas`、`Nei Mongol` 等记录无法稳定落到省级。
- CoL 搜索结果原先允许模糊回退，可能把非目标中国种误补进主表。
- 中文名几乎没有覆盖，`vernacular_names.csv` 仍以英文和其他欧洲语言为主。

## 2. V2 修复目标
- 保留现有第一批构建流水线，在其基础上做清洗增强，不额外扩大 occurrence 抓取范围。
- accepted species 扩容到更合理的首批规模，并附带质量报告与人工复核名单。
- 建立基于 `canonicalName` 的 taxonomy/distribution 归一化匹配链。
- 提升省级地区映射能力，并区分“映射规则不足”和“明显非中国地区”。
- 输出更适合导入正式测试库的审计报告。

## 3. 地区别名映射规则
V2 将省级别名集中放在 [scripts/config/region-aliases.ts](/D:/butterfly-site/scripts/config/region-aliases.ts)。

已覆盖的重点规则包括：
- `Tai Po`、`Tuen Mun`、`Yuen Long`、`North`、`Islands`、`Tsuen Wan` -> `香港特别行政区`
- `Ilhas`、`Macau`、`Macao` -> `澳门特别行政区`
- `Nei Mongol`、`Inner Mongolia` -> `内蒙古自治区`
- `Xinjiang Uygur` -> `新疆维吾尔自治区`
- `Xizang`、`Tibet` -> `西藏自治区`
- `Guangxi` -> `广西壮族自治区`
- `Ningxia Hui` -> `宁夏回族自治区`

同时将 `Kachin` 等明显非中国地区单独判为 `outside-china`，不再和中国境内映射失败混在一起。

## 4. Taxonomy 修复策略
- 先抓取中国范围 occurrence 支撑过的 accepted species，再拉取 GBIF Species 详情。
- `canonicalName` 作为归一化键，`scientificName` 保留完整作者串，`authorship` 单独保存。
- CoL 查询仅接受精确 canonical 命中，不再用“只要是鳞翅目就回填”的宽松策略。
- accepted species 过滤优先依据中国 occurrence 支撑，低支撑或无省级支撑的记录写入 `taxa_review_needed.json`。
- 疑似非中国种单独写入 `non_china_taxa_candidates.json`，避免静默混入主表。
- 中文名缺失不伪造，统一写入 `chinese_name_gaps.json`。

## 5. Distribution 修复策略
- 匹配顺序改为：
  1. 原始学名归一化
  2. `canonicalName` 匹配 accepted
  3. synonym -> accepted 映射
  4. 最后才判定 unmatched
- 省级映射统一通过别名配置处理，避免散落硬编码。
- `distribution.csv` 继续保留原字段，但在 `notes` 中明确写入：
  - `occurrence记录数`
  - `年份范围`
  - `alias映射=是/否`
  - `候选分布=是`
  - `source=GBIF occurrence aggregation`
- 新增报告：
  - `unmapped_region_aliases.json`
  - `outside_china_distribution_rows.json`
  - `unmatched_distribution_taxa.json`

## 6. 仍需人工复核的部分
- `taxa_review_needed.json` 中 occurrence 支撑为 1 或无省级支撑的 accepted species。
- `non_china_taxa_candidates.json` 中带有 `Kachin` 等外部地区迹象的记录。
- `unmatched_distribution_taxa.json` 中仍未能落到 accepted/synonym 链的学名，尤其是亚种、旧组合和属级记录。
- `chinese_name_gaps.json` 中所有 accepted species 的中文名补录。

## 7. 如何决定是否可以导入正式测试库
建议同时满足以下条件后再导入：
- `build-report-v2.json` 中 accepted species、distribution、mappedProvinceCount 已达到当前批次预期。
- `distribution-errors.json` 的 dropped 主因不再是 accepted 清单过窄，而主要集中在待补 taxonomy 或原始数据异常。
- `non_china_taxa_candidates.json` 与 `outside_china_distribution_rows.json` 已完成人工筛除或确认。
- `taxa_review_needed.json` 中高风险项已人工复核。
- 中文名缺口已接受“先空值导入、后续补录”的策略，并明确后续补录任务。

## 8. 命令
构建 V2：

```bash
npm run build:first-batch:v2
```

查看 V2 审核摘要：

```bash
npm run dataset:review:v2
```
