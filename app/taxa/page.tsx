import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { TaxaGrid } from "@/components/taxa-grid";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { searchTaxa } from "@/lib/services/taxa-service";

export const dynamic = "force-dynamic";

export default async function TaxaPage() {
  const taxaResult = await searchTaxa({ rank: "species", pageSize: 24 });
  const taxa = taxaResult.items;
  const families = Array.from(new Set(taxa.map((item) => item.family).filter(Boolean))) as string[];
  const genera = Array.from(new Set(taxa.map((item) => item.genus).filter(Boolean))) as string[];

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Taxa"
        title="中国蝴蝶物种名录"
        description="/taxa 页面直接查询数据库中的 accepted species，可扩展到 rank/family/genus/region 条件筛选。"
      />
      <Card className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {families.map((family) => (
            <Badge key={family}>{family}</Badge>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {genera.map((genus) => (
            <Badge key={genus} className="bg-secondary/80">
              {genus}
            </Badge>
          ))}
        </div>
      </Card>
      <TaxaGrid items={taxa} />
    </PageShell>
  );
}
