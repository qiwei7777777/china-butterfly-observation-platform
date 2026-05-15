import Link from "next/link";
import { notFound } from "next/navigation";

import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getTaxonDetail } from "@/lib/services/taxa-service";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TaxonDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getTaxonDetail(id);

  if (!detail) {
    notFound();
  }

  return (
    <PageShell>
      <SectionHeading
        eyebrow={detail.taxon.family ?? detail.taxon.taxonRank}
        title={detail.taxon.chineseName ?? detail.taxon.scientificName}
        description={`${detail.taxon.scientificName}${detail.taxon.authorship ? ` / ${detail.taxon.authorship}` : ""}`}
      />

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <Badge>{detail.taxon.taxonRank}</Badge>
            <Badge>{detail.taxon.taxonomicStatus}</Badge>
            {detail.taxon.family ? <Badge className="bg-muted">{detail.taxon.family}</Badge> : null}
            {detail.taxon.genus ? <Badge className="bg-secondary/80">{detail.taxon.genus}</Badge> : null}
          </div>
          <div>
            <CardTitle>别名与俗名</CardTitle>
            <div className="mt-2 flex flex-wrap gap-2">
              {detail.vernacularNames.map((item) => (
                <Badge key={item.id} className={item.isPreferred ? "" : "bg-muted"}>
                  {item.vernacularName}
                </Badge>
              ))}
              {detail.vernacularNames.length === 0 ? <p className="text-sm text-muted-foreground">暂无俗名记录</p> : null}
            </div>
          </div>
          <div className="space-y-2">
            <CardTitle>分类关系</CardTitle>
            {detail.taxon.taxonomicStatus === "synonym" && detail.acceptedTaxon ? (
              <p className="text-sm text-muted-foreground">
                当前记录为 synonym，对应 accepted taxon：
                <Link className="ml-1 underline" href={`/taxa/${detail.acceptedTaxon.id}`}>
                  {detail.acceptedTaxon.chineseName ?? detail.acceptedTaxon.scientificName}
                </Link>
              </p>
            ) : null}
            {detail.taxon.taxonomicStatus === "accepted" ? (
              <div className="flex flex-wrap gap-2">
                {detail.synonyms.map((item) => (
                  <Badge key={item.id} className="bg-muted">
                    {item.scientificName}
                  </Badge>
                ))}
                {detail.synonyms.length === 0 ? <p className="text-sm text-muted-foreground">当前未关联 synonym</p> : null}
              </div>
            ) : null}
          </div>
          <div>
            <CardTitle>鉴别特征</CardTitle>
            <CardDescription className="mt-2">{detail.description?.diagnosis ?? "暂无描述"}</CardDescription>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <CardTitle className="text-base">寄主植物</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">{detail.description?.hostPlantsText ?? "-"}</p>
            </div>
            <div>
              <CardTitle className="text-base">栖息地</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">{detail.description?.habitat ?? "-"}</p>
            </div>
            <div>
              <CardTitle className="text-base">物候期</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">{detail.description?.phenology ?? "-"}</p>
            </div>
            <div>
              <CardTitle className="text-base">行为</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">{detail.description?.behavior ?? "-"}</p>
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardTitle>区域分布</CardTitle>
          <div className="space-y-3">
            {detail.distributions.map((item) => (
              <div key={item.id} className="rounded-2xl bg-muted/50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{item.region.regionName}</Badge>
                  <Badge className="bg-secondary/80">{item.distributionStatus}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{item.note ?? "未记录 source / note"}</p>
              </div>
            ))}
            {detail.distributions.length === 0 ? <p className="text-sm text-muted-foreground">暂无区域分布</p> : null}
          </div>
          <CardTitle className="pt-2">参考文献</CardTitle>
          <div className="space-y-3">
            {detail.references.map((item) => (
              <div key={item.id} className="rounded-2xl bg-muted/50 p-4 text-sm">
                <p className="font-medium">{item.reference.title}</p>
                <p className="mt-1 text-muted-foreground">{item.reference.authors ?? "未知作者"}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card className="space-y-4">
        <CardTitle>观察记录</CardTitle>
        {detail.observations.map((item) => (
          <div key={item.id} className="rounded-2xl bg-muted/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium">{item.event.locality ?? "未命名地点"}</p>
              <p className="text-sm text-muted-foreground">{formatDate(item.event.eventDate)}</p>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {item.behavior ?? "无行为备注"} / 数量 {item.individualCount ?? 0}
            </p>
            <p className="mt-2 text-sm">{item.remarks}</p>
          </div>
        ))}
      </Card>
    </PageShell>
  );
}
