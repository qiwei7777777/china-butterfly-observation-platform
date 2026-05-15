import { DistributionMap } from "@/components/maps/distribution-map";
import { ObservationTable } from "@/components/observation-table";
import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { getObservationBundles } from "@/lib/services/observations-service";
import type { ObservationBundle } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ObservationsPage() {
  const bundles = await getObservationBundles();

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Observations"
        title="事件 + 记录的观察流程"
        description="列表页由 ObservationEvent 与 ObservationRecord 联查生成，支持一条事件写入多条记录。"
      />
      <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <ObservationTable items={bundles} />
        <Card className="space-y-3">
          <CardTitle>已存储字段</CardTitle>
          <CardDescription>包含时间、地点、坐标、记录者、鉴定者、样线方式、观察备注及关联媒体。</CardDescription>
          {["HumanObservation", "坐标定位", "一事件多记录", "媒体可挂到事件或记录"].map((item) => (
            <div key={item} className="rounded-2xl bg-muted/50 px-4 py-3 text-sm">
              {item}
            </div>
          ))}
        </Card>
      </section>
      <DistributionMap
        title="观察事件地图"
        center={[28.5, 109]}
        markers={bundles
          .filter((item: ObservationBundle) => item.event.decimalLatitude && item.event.decimalLongitude)
          .map((item: ObservationBundle) => ({
            name: `${item.event.locality} / ${item.region?.regionName ?? "未知区域"}`,
            latitude: item.event.decimalLatitude!,
            longitude: item.event.decimalLongitude!
          }))}
      />
    </PageShell>
  );
}
