import Link from "next/link";

import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { ObservationTable } from "@/components/observation-table";
import { TaxaGrid } from "@/components/taxa-grid";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getObservationBundles } from "@/lib/services/observations-service";
import { listRegions } from "@/lib/services/regions-service";
import { searchTaxa } from "@/lib/services/taxa-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [taxaResult, observationBundles, provinces] = await Promise.all([
    searchTaxa({ rank: "species", page: 1, pageSize: 6 }),
    getObservationBundles(),
    listRegions()
  ]);
  const acceptedSpecies = taxaResult.items;

  return (
    <PageShell>
      <section className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="bg-hero-grid">
          <div className="space-y-6">
            <SectionHeading
              eyebrow="中国蝴蝶数据库"
              title="基于 Taxon / Region / Event / Record 的真实数据驱动平台"
              description="当前首页数据由 PostgreSQL + Prisma 查询实时提供，覆盖物种、分布、观测事件与记录，不再依赖演示内存数据。"
            />
            <div className="flex flex-wrap gap-3">
              <Link href="/taxa">
                <Button>浏览物种名录</Button>
              </Link>
              <Link href="/regions">
                <Button variant="secondary">查看区域进度</Button>
              </Link>
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardTitle>数据概览</CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">受认可物种</p>
              <p className="mt-2 text-3xl font-semibold">{taxaResult.total}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">观察事件</p>
              <p className="mt-2 text-3xl font-semibold">{observationBundles.length}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">省级区域</p>
              <p className="mt-2 text-3xl font-semibold">{provinces.length}</p>
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">核心实体表</p>
              <p className="mt-2 text-3xl font-semibold">12</p>
            </div>
          </div>
          <CardDescription>Taxon、Region、Distribution、ObservationEvent、ObservationRecord、Media 等核心实体已贯通页面链路。</CardDescription>
        </Card>
      </section>

      <ObservationTable items={observationBundles.slice(0, 4)} />

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Taxa"
            title="物种样本"
            description="用于开发验证的种子数据覆盖科、属、种、分布、参考文献与观测记录。"
          />
          <Link href="/taxa">
            <Button variant="outline">查看全部</Button>
          </Link>
        </div>
        <TaxaGrid items={acceptedSpecies.slice(0, 6)} />
      </section>
    </PageShell>
  );
}
