import Link from "next/link";

import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getRegionProgress, listRegions } from "@/lib/services/regions-service";

export const dynamic = "force-dynamic";

export default async function RegionsPage() {
  const provinces = await listRegions();
  const progressList = await Promise.all(provinces.map((region) => getRegionProgress(region.id)));

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Regions"
        title="省级区域分布与观测进度"
        description="区域数据来自 AdministrativeRegion、TaxonDistribution 与 ObservationEvent/Record 的真实查询。"
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {provinces.map((region, index) => {
          const progress = progressList[index];
          if (!progress) {
            return null;
          }

          return (
            <Card key={region.id} className="space-y-4">
              <div>
                <CardTitle>{region.regionName}</CardTitle>
                <CardDescription>{region.regionCode}</CardDescription>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-muted/60 p-3">
                  <p className="text-xs text-muted-foreground">公共分布总种数</p>
                  <p className="mt-1 text-2xl font-semibold">{progress.checklistTaxaCount}</p>
                </div>
                <div className="rounded-2xl bg-muted/60 p-3">
                  <p className="text-xs text-muted-foreground">已观察覆盖种数</p>
                  <p className="mt-1 text-2xl font-semibold">{progress.observedTaxaCount}</p>
                </div>
              </div>
              <Link href={`/regions/${region.id}`}>
                <Button variant="outline">查看详情</Button>
              </Link>
            </Card>
          );
        })}
      </div>
    </PageShell>
  );
}
