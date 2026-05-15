# 第一批数据集建设指南

## 1. 第一批数据建设目标
本阶段目标是生成一批可观、可审查、可导入的中国蝴蝶基础数据，不追求一次性全国满库。

- 区域范围：`中国 + 34 个省级行政区`
- 分类范围：5 个主要蝶科（`Papilionidae`、`Pieridae`、`Nymphalidae`、`Lycaenidae`、`Hesperiidae`）
- 规模目标：20~50 个属，100~300 个 accepted species
- 分布定位：省级候选分布（基于 GBIF occurrence 聚合），不是最终权威分布

## 2. 数据来源说明
- 分类学主干：
  - Catalogue of Life API（补充校验）
  - GBIF Species API（主数据）
- 分布候选：
  - GBIF Occurrence API（中国范围，按 5 个蝶科聚合）

所有输出 CSV 均包含 `source` 字段。

## 3. 各脚本作用
- `scripts/build-regions.ts`：生成 `regions.csv`
- `scripts/fetch-gbif-occurrence.ts`：抓取中国 5 科 occurrence 原始数据
- `scripts/fetch-gbif-species.ts`：基于 occurrence 选取第一批 species，并抓取 GBIF 物种详情/同物异名/俗名
- `scripts/fetch-col-taxa.ts`：按第一批学名查询 CoL，补充分类信息
- `scripts/normalize-taxa.ts`：分类数据清洗、标准化、去重、accepted/synonym 划分、输出 `taxa.csv` 与 `vernacular_names.csv`
- `scripts/normalize-distribution.ts`：省级映射与候选分布聚合，输出 `distribution.csv`
- `scripts/build-first-batch-dataset.ts`：一键串联抓取、清洗、校验与报告输出

## 4. 如何运行
1. 构建第一批数据集：

```bash
npm run build:first-batch
```

2. 严格模式（有校验错误即失败）：

```bash
npm run build:first-batch -- --strict
```

3. 构建并导入数据库：

```bash
npm run dataset:first-batch
```

## 5. 生成哪些文件
- 原始数据：`data/raw/*.json`
- 中间结果：`data/intermediate/*.json`
- 目标 CSV：
  - `data/generated/regions.csv`
  - `data/generated/taxa.csv`
  - `data/generated/vernacular_names.csv`
  - `data/generated/distribution.csv`
- 报告：
  - `data/reports/build-report.json`
  - `data/reports/taxa-errors.json`
  - `data/reports/distribution-errors.json`

## 6. 如何人工抽查
建议每次构建后至少抽查以下项目：

1. `taxa.csv`：
- `taxonomicStatus=accepted` 的 species 数量是否在 100~300
- family 是否仅为 5 个目标蝶科
- genus 数量是否在 20~50
- 同名是否重复

2. `distribution.csv`：
- `regionName` 是否都能匹配省级行政区
- `notes` 是否标记为“候选分布（GBIF出现记录聚合）”
- `distributionStatus` 是否为 `native_candidate`

3. `vernacular_names.csv`：
- 是否有明显乱码、空名、语言代码异常

## 7. 如何导入数据库
项目导入脚本已对接：

```bash
npm run import:regions -- data/generated/regions.csv
npm run import:taxa -- data/generated/taxa.csv
npm run import:distribution -- data/generated/distribution.csv
```

或直接使用：

```bash
npm run import:generated
```

## 8. 数据风险和局限
- 省级分布来自 occurrence 聚合，属于候选分布，不等于最终权威分布。
- CoL 接口可能存在网络波动，导致部分学名补充失败。
- 中文名字段可能覆盖不足，需要后续人工补充或接入更多中文来源。
- 同物异名和接受名关系仍需专家复核，尤其是历史命名与区域性处理。
