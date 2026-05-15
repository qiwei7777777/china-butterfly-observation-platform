"use client";

import type { TaxonDetail, TaxonomyFocusNode } from "@/lib/types";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

function MetaRow({
  label,
  value
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/8 py-3">
      <dt className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</dt>
      <dd className="text-right text-sm text-slate-100">{value ?? "-"}</dd>
    </div>
  );
}

export function TaxonomyNodePanel({
  focusNode,
  parentNode,
  detail,
  loading
}: {
  focusNode: TaxonomyFocusNode;
  parentNode: TaxonomyFocusNode | null;
  detail: TaxonDetail | null;
  loading: boolean;
}) {
  const taxon = detail?.taxon;
  const title = focusNode.chineseName ?? taxon?.chineseName ?? focusNode.scientificName;
  const parentName = parentNode ? parentNode.chineseName ?? parentNode.scientificName : null;

  return (
    <Card className="h-full border-white/10 bg-[#07111d]/95 text-slate-100 shadow-[0_24px_80px_rgba(2,12,27,0.45)]">
      <div className="space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-cyan-500/10 text-cyan-100 ring-1 ring-cyan-400/20">{focusNode.rank}</Badge>
            <Badge className="bg-emerald-500/10 text-emerald-100 ring-1 ring-emerald-400/20">
              {focusNode.taxonomicStatus}
            </Badge>
            {loading ? (
              <Badge className="bg-amber-500/10 text-amber-100 ring-1 ring-amber-400/20">Loading</Badge>
            ) : null}
          </div>
          <div className="space-y-1">
            <CardTitle className="text-2xl font-semibold tracking-tight text-white">{title}</CardTitle>
            <CardDescription className="text-base italic text-slate-300">
              {taxon?.scientificName ?? focusNode.scientificName}
            </CardDescription>
          </div>
        </div>

        <dl>
          <MetaRow label="Scientific Name" value={taxon?.scientificName ?? focusNode.scientificName} />
          <MetaRow label="Chinese Name" value={taxon?.chineseName ?? focusNode.chineseName} />
          <MetaRow label="Rank" value={focusNode.rank} />
          <MetaRow label="Status" value={focusNode.taxonomicStatus} />
          <MetaRow label="Parent" value={parentName} />
          <MetaRow label="Children" value={focusNode.childCount} />
          <MetaRow label="Distributions" value={detail?.distributions.length ?? focusNode.distributionCount} />
          <MetaRow label="Vernaculars" value={detail?.vernacularNames.length ?? focusNode.vernacularCount} />
        </dl>

        <div className="space-y-3 rounded-[24px] border border-white/8 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Preferred Names</p>
          <div className="flex flex-wrap gap-2">
            {detail?.vernacularNames.length ? (
              detail.vernacularNames.slice(0, 8).map((item) => (
                <span
                  key={`${item.languageCode}-${item.vernacularName}`}
                  className="rounded-full border border-cyan-400/15 bg-cyan-400/8 px-3 py-1 text-xs text-cyan-50"
                >
                  {item.vernacularName}
                </span>
              ))
            ) : (
              <span className="text-sm text-slate-400">No vernacular names available.</span>
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-[24px] border border-white/8 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Observational Snapshot</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/8 bg-slate-950/50 p-3">
              <p className="text-xs text-slate-500">Records</p>
              <p className="mt-1 text-xl font-semibold text-white">{detail?.observationSummary.totalRecords ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-slate-950/50 p-3">
              <p className="text-xs text-slate-500">Events</p>
              <p className="mt-1 text-xl font-semibold text-white">{detail?.observationSummary.totalEvents ?? 0}</p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
