"use client";

import type { TaxonomyFocusNode } from "@/lib/types";

type TaxonomyBreadcrumbProps = {
  items: TaxonomyFocusNode[];
  onSelect: (id: string) => void;
};

export function TaxonomyBreadcrumb({ items, onSelect }: TaxonomyBreadcrumbProps) {
  return (
    <nav aria-label="Taxonomy breadcrumb" className="overflow-x-auto">
      <ol className="flex min-w-max items-center gap-2 text-sm text-slate-300">
        {items.map((item, index) => {
          const label = item.chineseName ? `${item.chineseName} / ${item.scientificName}` : item.scientificName;

          return (
            <li key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className="rounded-full border border-cyan-400/20 bg-slate-950/35 px-3 py-1.5 transition hover:border-cyan-300/40 hover:bg-slate-900/60 hover:text-cyan-100"
              >
                {label}
              </button>
              {index < items.length - 1 ? <span className="text-slate-500">/</span> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
