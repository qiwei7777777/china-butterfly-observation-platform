# 数据管线说明

## 原始数据放置位置

- GBIF 原始下载文件放在 `data/raw/gbif/`
- 名录、目录型数据放在 `data/raw/catalogs/`
- 人工维护的俗名表、synonym 对照表放在 `data/raw/manual/`

## 目录作用

- `data/raw/`: 原始输入，只读，不手改
- `data/interim/`: 中间清洗结果，例如 GBIF 核心字段抽取和名称归一化结果
- `data/processed/`: 可直接用于数据库导入的标准化表
- `data/exports/`: 可直接给前端、接口或统计模块消费的 JSON 结果
- `data/reports/`: 数据质量报告、缺失报告、重复报告、值分布统计
- `tools/`: Python 数据处理脚本
- `docs/`: 流程文档、字段映射说明

## 运行顺序

1. `tools/clean_gbif.py`
2. `tools/merge_synonyms.py`
3. `tools/validate_data.py`
4. `tools/build_taxon_table.py`
5. `tools/build_vernacular_table.py`
6. `tools/build_occurrence_table.py`
7. `tools/build_distribution_table.py`
8. `tools/build_region_table.py`
9. `tools/generate_stats.py`
10. 或直接运行 `tools/run_pipeline.py`

## 输出文件用途

- `data/interim/gbif_core.csv`: 从 GBIF 原始 occurrence 提取后的核心字段表
- `data/interim/gbif_normalized.csv`: 名称与状态归一化后的中间表
- `data/processed/taxon_accepted.csv`: accepted taxon 导入准备表
- `data/processed/taxon_synonym.csv`: synonym taxon 导入准备表
- `data/processed/vernacular_names.csv`: 俗名导入准备表
- `data/processed/occurrence_clean.csv`: occurrence 明细导入准备表
- `data/processed/taxon_distribution.csv`: 按 taxon + region 聚合后的分布表
- `data/processed/administrative_regions.csv`: 行政区草表
- `data/exports/*.json`: 前端统计数据
- `data/reports/*`: 清洗质量与异常概览

## 运行环境要求

- Python 3.10+
- `pandas`

## 安装依赖命令

```bash
pip install pandas
```

## 如何运行全流程

```bash
python tools/run_pipeline.py
```

## 如何单独运行某一步

```bash
python tools/clean_gbif.py
python tools/merge_synonyms.py
python tools/validate_data.py
python tools/build_taxon_table.py
python tools/build_vernacular_table.py
python tools/build_occurrence_table.py
python tools/build_distribution_table.py
python tools/build_region_table.py
python tools/generate_stats.py
```

## 下一步如何接到现有 Prisma / 数据库导入逻辑

- 先将 `taxon_accepted.csv` 导入 `Taxon`
- 再用 `taxon_synonym.csv` 通过 `canonicalName` 或 accepted 学名回填 `acceptedTaxonId`
- 然后导入 `administrative_regions.csv`
- 再导入 `occurrence_clean.csv` 和 `taxon_distribution.csv`
