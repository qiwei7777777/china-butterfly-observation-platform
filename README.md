# 中国蝴蝶记录数据库（PostgreSQL + Prisma）

本项目是一个中国蝴蝶观察与物种管理网站雏形，核心目标是把页面、API、数据库链路真正打通：

`页面 -> API -> Prisma Service -> PostgreSQL`

当前已完成从演示模型向专业模型升级：

- 术语统一为 `Taxon / Region / Observation / Taxonomy`
- 数据库主干为 `Taxon / AdministrativeRegion / ObservationEvent / ObservationRecord`
- 五大模块 `taxonomy / taxa / regions / observations / analysis` 使用真实数据库查询

## 技术栈

- 前端：Next.js 15（App Router） + React 19 + TypeScript
- 样式：Tailwind CSS
- 图表与可视化：ECharts、D3、Leaflet
- 数据层：PostgreSQL + Prisma
- 校验：Zod
- 脚本：TSX + 自定义 CSV 导入脚本

## 项目目录说明

```text
app/                 页面与 API 路由
components/          UI、布局、图表、地图、分类树、业务组件
lib/
  api/               API 返回结构与参数校验
  services/          Prisma 服务层（五大模块）
  prisma.ts          Prisma Client
  mock-data.ts       可选 fallback 数据（仅 ENABLE_MOCK_FALLBACK=true 时使用）
prisma/
  schema.prisma      数据模型
  seed.ts            种子数据脚本（独立于 mock）
scripts/             CSV 导入脚本
docs/
  csv-templates.md   CSV 字段模板说明
```

## 数据库结构概览

核心实体：

- `Taxon`：分类层级与学名体系（accepted/synonym）
- `AdministrativeRegion`：中国行政区划层级
- `TaxonDistribution`：公共分布名录
- `ObservationEvent`：一次观察事件
- `ObservationRecord`：事件内物种记录
- `MediaAsset`：图片/音频/视频资源

支撑实体：

- `VernacularName`
- `TaxonDescription`
- `Reference` / `TaxonReference`
- `User`
- `CollectionTarget`

## 本地运行步骤

1. 安装依赖

```bash
npm install
```

2. 复制环境变量

```bash
copy .env.example .env
```

3. 执行迁移

```bash
npx prisma migrate dev
```

4. 写入种子数据

```bash
npm run db:seed
```

5. 启动开发服务

```bash
npm run dev
```

## PostgreSQL 配置说明

`.env` 至少需要：

- `DATABASE_URL`：PostgreSQL 连接串
- `ENABLE_MOCK_FALLBACK`：可选，默认 `false`

示例：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/butterfly_platform?schema=public"
ENABLE_MOCK_FALLBACK="false"
```

说明：

- `ENABLE_MOCK_FALLBACK=false`：数据库不可用时直接报错（推荐）
- `ENABLE_MOCK_FALLBACK=true`：数据库不可用时回退到 `lib/mock-data.ts`（仅开发临时使用）

## Prisma migrate 说明

常用命令：

- 生成迁移并应用：`npx prisma migrate dev`
- 查看数据：`npx prisma studio`
- 重新生成客户端：`npm run db:generate`

## Seed 说明

`prisma/seed.ts` 为独立数据源，不依赖 `lib/mock-data.ts`。

当前 seed 最小闭环包括：

- 中国 + 多个省级区域
- 多个科/属/种（accepted）
- 俗名、描述、参考文献
- 分布记录
- 观察事件 + 观察记录
- 媒体资源
- 用户与采集目标

## CSV 导入说明

导入命令：

```bash
npm run import:regions -- ./data/templates/regions.csv
npm run import:taxa -- ./data/taxa.csv
npm run import:distribution -- ./data/distribution.csv
npm run import:observations -- ./data/observations.csv
```

可选参数：

- `--strict`：严格模式，遇到第一条错误立即中止

导入报告：

- 控制台打印：总行数、成功数、失败数、是否中止
- 文件输出：`import-report.json`（包含错误行明细）

详细模板见：`docs/csv-templates.md`

## 真实数据导入流程

按以下顺序执行，避免外键依赖错误：

1. 第一步导入 `regions`

```bash
npm run import:regions -- ./data/templates/regions.csv --strict
```

2. 第二步导入 `taxa`

```bash
npm run import:taxa -- ./data/templates/taxa.csv --strict
```

3. 第三步导入 `distribution`

```bash
npm run import:distribution -- ./data/templates/distribution.csv --strict
```

4. 第四步导入 `observations`

```bash
npm run import:observations -- ./data/templates/observations.csv --strict
```

5. 第五步验证页面与 API

- 页面验证：`/regions`、`/taxa`、`/observations`
- 详情页验证：`/regions/[id]`、`/taxa/[id]`、`/observations/[id]`
- API 验证：`/api/regions`、`/api/taxa`、`/api/observations`
- 检查每次导入后的 `import-report.json`，确认错误行为 0 或已修复

## 自动构建数据集

项目已提供“自动抓取 -> 清洗标准化 -> 生成 CSV -> 导入数据库”的可重复流水线。

数据目录：

- `data/raw`：原始 API 下载数据
- `data/intermediate`：清洗中间文件（可审查）
- `data/generated`：最终导入 CSV
- `data/reports`：构建总报告

一键构建：

```bash
npm run build:dataset
```

一键导入：

```bash
npm run import:generated
```

一键构建 + 导入：

```bash
npm run dataset:full
```

严格模式（关键错误立即中止）：

```bash
npm run build:dataset -- --strict
npm run import:generated -- --strict
```

构建报告：

- 输出文件：`data/reports/build-report.json`
- 包含：开始/结束时间、数据源、taxonomy 条数、distribution 条数、失败数量、错误摘要、生成文件列表

更多说明见：[docs/auto-build-guide.md](docs/auto-build-guide.md)

## 当前功能模块说明

- `/taxonomy`：从 Taxon 表构建分类树
- `/taxa`：查询 accepted species，支持 `q/rank/family/genus/regionId`
- `/taxa/[id]`：详情含俗名、描述、分布、文献、观察摘要、媒体
- `/regions`：省级区域列表与进度
- `/regions/[id]`：区域 checklist 与 observed 对比
- `/observations`：事件列表与地图
- `/observations/[id]`：事件详情与记录
- `/analysis`：区域重叠分析（overlap/unique）

## API 规范

所有新 API 统一返回：

```json
{
  "success": true,
  "data": {},
  "meta": null,
  "error": null
}
```

错误返回示例：

```json
{
  "success": false,
  "data": null,
  "meta": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请求参数不合法",
    "details": {}
  }
}
```

## 当前项目状态

当前阶段：**数据库驱动雏形可运行**

已完成：

- 五大主模块切换到 Prisma service
- 页面/API 脱离 mock 主依赖
- 统一 API envelope + 参数校验
- `POST /api/observations` 真写库
- seed 独立化
- CSV 导入增强（校验、事务、报告、中止）

待继续：

- 用户登录与权限
- 观察审核流
- 更细粒度索引与性能压测
- 媒体上传与对象存储
