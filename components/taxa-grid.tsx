import Link from "next/link";

import type { Taxon } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export function TaxaGrid({ items }: { items: Taxon[] }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Link key={item.id} href={`/taxa/${item.id}`}>
          <Card className="h-full transition-transform duration-200 hover:-translate-y-1">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle>{item.chineseName ?? item.scientificName}</CardTitle>
                  <CardDescription className="italic">{item.scientificName}</CardDescription>
                </div>
                <Badge>{item.taxonRank}</Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {item.family ? <Badge className="bg-muted">{item.family}</Badge> : null}
                {item.genus ? <Badge className="bg-muted">{item.genus}</Badge> : null}
                <Badge className="bg-secondary/80">{item.taxonomicStatus}</Badge>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}
