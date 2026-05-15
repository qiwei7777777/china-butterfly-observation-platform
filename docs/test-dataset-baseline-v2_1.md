# 测试主数据 V2.1 基线判断

## 当前测试主数据表与记录数

基于 2026-03-17 当前数据库实查，测试主数据现状如下：

| 表 | 记录数 |
| --- | ---: |
| taxa | 1232 |
| 其中 accepted species | 554 |
| 其中 synonym | 420 |
| vernacular_names | 1060 |
| administrative_regions | 35 |
| taxon_distributions | 2024 |
| taxon_descriptions | 0 |
| references | 0 |
| taxon_references | 0 |
| observation_events | 0 |
| observation_records | 0 |
| media_assets | 0 |
| users | 1 |
| collection_targets | 0 |

## 本轮已解决的问题

1. 将上一轮未收尾的 113 条 unmatched distribution 继续拆分为可自动修复、需人工复核、应永久排除三类，形成 V2.1 收尾报告。
2. 补强了学名 canonical 解析，对 `de Nicéville`、`von Nordmann` 这类旧组合名作者粒子不再错误吞入 canonicalName。
3. 将 6 条高优先级需剔除 taxa 单独整理为 V2.1 排除清单，并确认当前数据库中已无这 6 条记录残留。
4. 针对 554 条 accepted species 的中文名缺口，生成了第一批 100 条可执行优先补录名单。

## 当前仍未解决的问题

1. unmatched distribution 中仍有 70 条需要人工复核，主要是单条 occurrence 支撑或原始物种状态仍为 unresolved。
2. 中文名主字段仍整体缺失，虽然已完成第一批优先清单，但未进入系统化补录执行阶段。
3. 参考文献、描述、观察记录、媒体等增强表目前仍基本为空，说明 V2.1 更适合作为“测试主数据基线”，而非“内容完整基线”。
4. 可自动修复的 40 条中，有一部分需要后续受控扩库或回填流程接入，当前不建议直接在本轮盲目扩大 taxa 范围。

## 是否建议冻结为 V2.1 测试主数据基线

建议冻结为 V2.1 测试主数据基线。

判断理由：

1. 当前 accepted species、行政区、候选分布、同物异名链路和页面/API 基础展示已经稳定可用。
2. 高风险噪声项已经单独识别并从基线范围中排除，不再影响主数据可信度。
3. 剩余问题已从“结构性阻塞”下降为“受控扩库与人工补录”问题，适合冻结后增量推进。
4. 如果继续在冻结前扩大抓取规模，会重新放大 unmatched 与低支撑 taxa 的噪声，不利于回归测试。

## 冻结后如何继续扩库

1. 以 V2.1 为只读基线，新增 taxa 采用“小批量、白名单、可回滚”的方式推进。
2. 先消化 `unmatched_distribution_resolution_v2_1.json` 中的可自动修复项，再进入人工复核项。
3. 中文名补录按 batch 执行，每批补录后立即做页面抽检和数据库写入核验。
4. 所有新增物种都要附带进入原因、支撑来源和是否影响分布页面的说明，避免再次形成不可控噪声。
