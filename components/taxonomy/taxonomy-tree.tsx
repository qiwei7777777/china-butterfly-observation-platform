"use client";

import { startTransition, useDeferredValue, useEffect, useState, useTransition } from "react";
import { ArrowUp, ChevronRight, LoaderCircle, LocateFixed, Search } from "lucide-react";

import type { ApiEnvelope } from "@/lib/api/response";
import type { TaxonDetail, TaxonomyFocusPayload } from "@/lib/types";
import { TaxonomyBreadcrumb } from "@/components/taxonomy/taxonomy-breadcrumb";
import { TaxonomyNetwork } from "@/components/taxonomy/taxonomy-network";
import { TaxonomyNodePanel } from "@/components/taxonomy/taxonomy-node-panel";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

type TaxonomySearchResult = {
  id: string;
  scientificName: string;
  chineseName?: string | null;
  taxonRank: string;
};

async function fetchJson<T>(url: string) {
  const response = await fetch(url);
  const payload = (await response.json()) as ApiEnvelope<T>;

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error?.message ?? "Request failed");
  }

  return payload.data;
}

export function TaxonomyTree({
  initialPayload,
  title,
  description
}: {
  initialPayload: TaxonomyFocusPayload;
  title: string;
  description?: string;
}) {
  const [payload, setPayload] = useState(initialPayload);
  const [selectedId, setSelectedId] = useState(initialPayload.focusNode.id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TaxonDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [focusLoading, setFocusLoading] = useState(false);
  const [focusPending, startFocusTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [searchResults, setSearchResults] = useState<TaxonomySearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDetailLoading(true);

    fetchJson<TaxonDetail>(`/api/taxa/${selectedId}`)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDetail(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  useEffect(() => {
    const keyword = deferredSearchQuery.trim();
    if (!keyword) {
      setSearchResults([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      fetchJson<TaxonomySearchResult[]>(`/api/taxa?q=${encodeURIComponent(keyword)}&pageSize=8`)
        .then((items) => {
          if (!cancelled) {
            setSearchResults(items);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearchLoading(false);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [deferredSearchQuery]);

  const focusNode = (id: string) => {
    setError(null);
    setSelectedId(id);
    setFocusLoading(true);

    fetchJson<TaxonomyFocusPayload>(`/api/taxonomy/focus?id=${encodeURIComponent(id)}`)
      .then((next) => {
        startFocusTransition(() => {
          startTransition(() => {
            setPayload(next);
          });
        });
      })
      .catch((focusError) => {
        setError(focusError instanceof Error ? focusError.message : "Unable to load taxonomy focus");
      })
      .finally(() => {
        setFocusLoading(false);
      });
  };

  const handleBackToParent = () => {
    if (payload.parentNode) {
      focusNode(payload.parentNode.id);
    }
  };

  const handleResetFocus = () => {
    if (payload.rootNodeId) {
      focusNode(payload.rootNodeId);
    }
  };

  const stats = [
    { label: "Ancestors", value: payload.ancestors.length },
    { label: "Children", value: payload.children.length },
    { label: "Visible Siblings", value: payload.siblings.length }
  ];

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-white/10 bg-[linear-gradient(135deg,_rgba(2,6,23,0.98),_rgba(7,17,29,0.96))] p-0 text-slate-100 shadow-[0_28px_90px_rgba(2,12,27,0.45)]">
        <div className="border-b border-white/10 px-6 py-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">Taxonomy Explorer</p>
              <CardTitle className="text-2xl font-semibold text-white md:text-3xl">{title}</CardTitle>
              {description ? <CardDescription className="max-w-3xl text-slate-300">{description}</CardDescription> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {stats.map((item) => (
                <div key={item.label} className="rounded-[20px] border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{item.label}</p>
                  <p className="mt-1 text-xl font-semibold text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-0 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
          <aside className="space-y-6 border-b border-white/10 px-6 py-6 xl:border-b-0 xl:border-r">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Navigation Console</p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search scientific or Chinese name"
                  className="w-full rounded-full border border-white/10 bg-slate-950/70 py-3 pl-11 pr-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40"
                />
              </div>
              <div className="rounded-[24px] border border-white/8 bg-white/5 p-3">
                {searchLoading ? (
                  <div className="flex items-center gap-2 px-2 py-4 text-sm text-slate-400">
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Searching...
                  </div>
                ) : searchResults.length ? (
                  <div className="space-y-2">
                    {searchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery(item.chineseName ?? item.scientificName);
                          setSearchResults([]);
                          focusNode(item.id);
                        }}
                        className="flex w-full items-center justify-between rounded-2xl border border-transparent bg-slate-950/50 px-3 py-3 text-left transition hover:border-cyan-300/20 hover:bg-slate-900"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">{item.chineseName ?? item.scientificName}</p>
                          <p className="text-xs italic text-slate-400">{item.scientificName}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="px-2 py-4 text-sm text-slate-400">
                    Search will match accepted taxonomy nodes by scientific name or Chinese name.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">View Controls</p>
              <div className="grid gap-2">
                <Button variant="outline" className="justify-start border-white/10 bg-white/5 text-slate-100 hover:bg-white/10" onClick={handleResetFocus}>
                  <LocateFixed className="mr-2 h-4 w-4" />
                  Reset Focus
                </Button>
                <Button
                  variant="outline"
                  className="justify-start border-white/10 bg-white/5 text-slate-100 hover:bg-white/10"
                  onClick={handleBackToParent}
                  disabled={!payload.parentNode}
                >
                  <ArrowUp className="mr-2 h-4 w-4" />
                  Back to Parent
                </Button>
              </div>
              {error ? <p className="text-sm text-rose-300">{error}</p> : null}
            </div>

            <div className="space-y-3 rounded-[24px] border border-white/8 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Current Focus</p>
              <div>
                <p className="text-lg font-semibold text-white">{payload.focusNode.chineseName ?? payload.focusNode.scientificName}</p>
                <p className="text-sm italic text-slate-400">{payload.focusNode.scientificName}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                <span className="rounded-full border border-cyan-400/15 bg-cyan-400/8 px-3 py-1">{payload.focusNode.rank}</span>
                <span className="rounded-full border border-emerald-400/15 bg-emerald-400/8 px-3 py-1">{payload.focusNode.taxonomicStatus}</span>
              </div>
            </div>
          </aside>

          <section className="space-y-4 px-4 py-4 md:px-6 md:py-6">
            <div className="rounded-[24px] border border-white/8 bg-white/5 px-4 py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Breadcrumb</p>
                  <div className="mt-3">
                    <TaxonomyBreadcrumb items={payload.breadcrumb} onSelect={focusNode} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Status</p>
                  <p className="mt-2 text-sm text-slate-300">
                    {focusPending || focusLoading ? "Updating focus graph..." : "Interaction ready"}
                  </p>
                </div>
              </div>
            </div>

            <TaxonomyNetwork
              payload={payload}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onHover={setHoveredId}
              onSelect={focusNode}
              loading={focusPending || focusLoading}
            />
          </section>

          <aside className="border-t border-white/10 px-4 py-4 md:px-6 md:py-6 xl:border-l xl:border-t-0">
            <TaxonomyNodePanel
              focusNode={payload.focusNode}
              parentNode={payload.parentNode}
              detail={detail}
              loading={detailLoading}
            />
          </aside>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-white/8 bg-[#08111b] text-slate-100">
          <CardTitle className="text-base text-white">Local Neighborhood</CardTitle>
          <CardDescription className="mt-2 text-slate-400">
            Only the focused node, ancestor chain, siblings, direct children, and limited grandchildren are rendered.
          </CardDescription>
        </Card>
        <Card className="border-white/8 bg-[#08111b] text-slate-100">
          <CardTitle className="text-base text-white">Graph-style Navigation</CardTitle>
          <CardDescription className="mt-2 text-slate-400">
            The center node is emphasized while surrounding nodes are weighted by relationship distance for fast exploration.
          </CardDescription>
        </Card>
        <Card className="border-white/8 bg-[#08111b] text-slate-100">
          <CardTitle className="text-base text-white">Linked Detail Panel</CardTitle>
          <CardDescription className="mt-2 text-slate-400">
            Selecting a node updates the side panel with taxonomy metadata, vernacular names, distribution counts, and observation summary.
          </CardDescription>
        </Card>
      </div>
    </div>
  );
}
