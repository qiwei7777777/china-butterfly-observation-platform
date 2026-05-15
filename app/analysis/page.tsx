import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { buildRegionOverlap } from "@/lib/services/analysis-service";
import { listRegions } from "@/lib/services/regions-service";
import type { Taxon } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AnalysisPage() {
  const regions = await listRegions();
  const regionA = regions[0];
  const regionB = regions[1];

  if (!regionA || !regionB) {
    return (
      <PageShell>
        <Card>
          <CardTitle>分析不可用</CardTitle>
          <CardDescription>请先准备至少两个省级区域数据。</CardDescription>
        </Card>
      </PageShell>
    );
  }

  const overlap = await buildRegionOverlap(regionA.id, regionB.id);

  if (!overlap) {
    return null;
  }

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Analysis"
        title="区域分布重叠分析"
        description="该模块基于 TaxonDistribution 计算 overlapTaxa、uniqueToA、uniqueToB，并保留 V2 候选分布的来源语义。"
      />
      <Card>
        <CardDescription>当前 overlap/unique 结果基于测试库中的候选分布记录，source 主要为 GBIF occurrence aggregation；这些结果适合测试验证，不应直接当作正式主库结论。</CardDescription>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardTitle>重叠物种</CardTitle>
          <CardDescription className="mt-2">
            {overlap.regionA.regionName} vs {overlap.regionB.regionName}
          </CardDescription>
          <p className="mt-2 text-sm text-muted-foreground">{overlap.overlapCount} 种</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {overlap.overlapTaxa.map((item: Taxon) => (
              <Badge key={item.id}>{item.chineseName ?? item.scientificName}</Badge>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>{overlap.regionA.regionName} 独有</CardTitle>
          <p className="mt-2 text-sm text-muted-foreground">{overlap.uniqueCountA} 种</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {overlap.uniqueToA.map((item: Taxon) => (
              <Badge key={item.id} className="bg-muted">
                {item.chineseName ?? item.scientificName}
              </Badge>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>{overlap.regionB.regionName} 独有</CardTitle>
          <p className="mt-2 text-sm text-muted-foreground">{overlap.uniqueCountB} 种</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {overlap.uniqueToB.map((item: Taxon) => (
              <Badge key={item.id} className="bg-secondary/80">
                {item.chineseName ?? item.scientificName}
              </Badge>
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
