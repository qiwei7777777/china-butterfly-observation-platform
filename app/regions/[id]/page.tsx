import { notFound } from "next/navigation";

import { TaxaGrid } from "@/components/taxa-grid";
import { EChartCard } from "@/components/charts/echart-card";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getObservationBundles } from "@/lib/services/observations-service";
import { getRegionById, getRegionProgress, getRegionTaxa } from "@/lib/services/regions-service";

export const dynamic = "force-dynamic";

export default async function RegionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [region, progress, taxa, bundles] = await Promise.all([
    getRegionById(id),
    getRegionProgress(id),
    getRegionTaxa(id),
    getObservationBundles()
  ]);

  if (!region || !progress) {
    notFound();
  }

  const regionBundles = bundles.filter((item) => item.event.regionId === id);

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Region"
        title={region.regionName}
        description="进度统计以“公共分布总种数 / 个人观察覆盖种数 / 完成率”计算。"
      />
      <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="space-y-4">
          <CardTitle>进度概览</CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">公共分布总种数</p>
              <p className="mt-2 text-3xl font-semibold">{progress.checklistTaxaCount}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">已观察覆盖种数</p>
              <p className="mt-2 text-3xl font-semibold">{progress.observedTaxaCount}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">观察事件数</p>
              <p className="mt-2 text-3xl font-semibold">{progress.observationEventCount}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">完成率</p>
              <p className="mt-2 text-3xl font-semibold">{Math.round(progress.completionRatio * 100)}%</p>
            </div>
          </div>
          <CardDescription>Checklist 来自 TaxonDistribution，observed 来自 ObservationEvent + ObservationRecord。</CardDescription>
          <CardDescription>当前 V2 测试库中的分布记录保留候选性质，source 主要为 GBIF occurrence aggregation，详细 source / 备注见物种详情页的区域分布卡片。</CardDescription>
        </Card>

        <EChartCard
          title="Checklist 与 Observed 对比"
          option={{
            xAxis: { type: "category", data: ["Checklist", "Observed"] },
            yAxis: { type: "value" },
            series: [
              {
                type: "bar",
                data: [progress.checklistTaxaCount, progress.observedTaxaCount],
                itemStyle: { color: "#315c43", borderRadius: [8, 8, 0, 0] }
              }
            ]
          }}
        />
      </section>

      <Card className="space-y-4">
        <CardTitle>本区域近期观察事件</CardTitle>
        {regionBundles.map((bundle) => (
          <div key={bundle.event.id} className="rounded-2xl bg-muted/50 p-4">
            <p className="font-medium">{bundle.event.locality}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {bundle.records.map((record) => record.taxon.chineseName ?? record.taxon.scientificName).join(" / ")}
            </p>
          </div>
        ))}
      </Card>

      <TaxaGrid items={taxa} />
    </PageShell>
  );
}
