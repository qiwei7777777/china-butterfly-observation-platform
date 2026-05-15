import { notFound } from "next/navigation";

import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { getObservationBundle } from "@/lib/services/observations-service";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ObservationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = await getObservationBundle(id);

  if (!bundle) {
    notFound();
  }

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Observation Event"
        title={bundle.event.locality ?? bundle.event.fieldNumber ?? bundle.event.id}
        description={`${formatDate(bundle.event.eventDate)} / ${bundle.region?.regionName ?? "未知区域"}`}
      />
      <Card className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Badge>{bundle.event.basisOfRecord}</Badge>
          {bundle.event.fieldNumber ? <Badge className="bg-muted">{bundle.event.fieldNumber}</Badge> : null}
          {bundle.event.samplingProtocol ? <Badge className="bg-secondary/80">{bundle.event.samplingProtocol}</Badge> : null}
        </div>
        {bundle.records.map((record) => (
          <div key={record.id} className="rounded-2xl bg-muted/50 p-4">
            <p className="font-medium">{record.taxon.chineseName ?? record.taxon.scientificName}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {record.behavior ?? "无行为备注"} / 数量 {record.individualCount ?? 0} / {record.lifeStage}
            </p>
          </div>
        ))}
      </Card>
    </PageShell>
  );
}
