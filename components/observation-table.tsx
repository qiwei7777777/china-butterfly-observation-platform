import Link from "next/link";

import type { ObservationBundle } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";

export function ObservationTable({ items }: { items: ObservationBundle[] }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-border/70 px-6 py-5">
        <CardTitle>观察事件</CardTitle>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left text-muted-foreground">
            <tr>
              <th className="px-6 py-4 font-medium">日期</th>
              <th className="px-6 py-4 font-medium">区域</th>
              <th className="px-6 py-4 font-medium">地点</th>
              <th className="px-6 py-4 font-medium">观察物种</th>
              <th className="px-6 py-4 font-medium">记录类型</th>
            </tr>
          </thead>
          <tbody>
            {items.map((bundle) => (
              <tr key={bundle.event.id} className="border-t border-border/70">
                <td className="px-6 py-4 text-muted-foreground">{formatDate(bundle.event.eventDate)}</td>
                <td className="px-6 py-4">{bundle.region?.regionName ?? "未知区域"}</td>
                <td className="px-6 py-4 text-muted-foreground">
                  <Link href={`/observations/${bundle.event.id}`} className="font-medium hover:underline">
                    {bundle.event.locality ?? "未命名地点"}
                  </Link>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-2">
                    {bundle.records.map((record) => (
                      <Badge key={record.id} className="bg-muted">
                        {record.taxon.chineseName ?? record.taxon.scientificName}
                      </Badge>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4 text-muted-foreground">{bundle.event.basisOfRecord}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
