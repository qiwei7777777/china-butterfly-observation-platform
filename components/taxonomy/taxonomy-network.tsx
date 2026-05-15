"use client";

import { useEffect, useMemo, useRef } from "react";
import * as d3 from "d3";
import { RefreshCcw, ZoomIn, ZoomOut } from "lucide-react";

import type { TaxonomyFocusPayload } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type PositionedNode = {
  id: string;
  label: string;
  sublabel?: string | null;
  rank: string;
  group: "ancestor" | "focus" | "sibling" | "child" | "grandchild";
  x: number;
  y: number;
  r: number;
  width: number;
  height: number;
};

type PositionedLink = {
  id: string;
  sourceId: string;
  targetId: string;
  path: string;
};

function clampSpread(index: number, count: number, gap: number) {
  const offset = index - (count - 1) / 2;
  return offset * gap;
}

function buildNetwork(payload: TaxonomyFocusPayload) {
  const nodes: PositionedNode[] = [];
  const links: PositionedLink[] = [];
  const nodeMap = new Map<string, PositionedNode>();

  const pushNode = (node: PositionedNode) => {
    nodeMap.set(node.id, node);
    nodes.push(node);
  };

  pushNode({
    id: payload.focusNode.id,
    label: payload.focusNode.chineseName ?? payload.focusNode.scientificName,
    sublabel: payload.focusNode.chineseName ? payload.focusNode.scientificName : payload.focusNode.rank,
    rank: payload.focusNode.rank,
    group: "focus",
    x: 0,
    y: 0,
    r: 44,
    width: 220,
    height: 92
  });

  const ancestorChain = [...payload.ancestors, ...(payload.parentNode ? [payload.parentNode] : [])];
  ancestorChain.forEach((item, index) => {
    const y = -270 + index * 118;
    pushNode({
      id: item.id,
      label: item.chineseName ?? item.scientificName,
      sublabel: item.chineseName ? item.scientificName : item.rank,
      rank: item.rank,
      group: "ancestor",
      x: 0,
      y,
      r: 24,
      width: 180,
      height: 66
    });
  });

  payload.siblings.forEach((item, index) => {
    const count = payload.siblings.length;
    const side = index % 2 === 0 ? -1 : 1;
    const band = Math.floor(index / 2);
    pushNode({
      id: item.id,
      label: item.chineseName ?? item.scientificName,
      sublabel: item.chineseName ? item.scientificName : item.rank,
      rank: item.rank,
      group: "sibling",
      x: side * (260 + band * 92),
      y: -90 + band * 90,
      r: 20,
      width: 168,
      height: 60
    });
    if (count === 1) {
      const only = nodeMap.get(item.id);
      if (only) {
        only.x = 280;
        only.y = 0;
      }
    }
  });

  payload.children.forEach((item, index) => {
    pushNode({
      id: item.id,
      label: item.chineseName ?? item.scientificName,
      sublabel: item.chineseName ? item.scientificName : item.rank,
      rank: item.rank,
      group: "child",
      x: clampSpread(index, payload.children.length, 190),
      y: 210,
      r: 24,
      width: 180,
      height: 68
    });
  });

  payload.grandchildren.forEach((group) => {
    const parentNode = nodeMap.get(group.parentId);
    if (!parentNode) {
      return;
    }

    group.items.forEach((item, index) => {
      pushNode({
        id: item.id,
        label: item.chineseName ?? item.scientificName,
        sublabel: item.chineseName ? item.scientificName : item.rank,
        rank: item.rank,
        group: "grandchild",
        x: parentNode.x + clampSpread(index, group.items.length, 130),
        y: 382,
        r: 18,
        width: 150,
        height: 56
      });
    });
  });

  const linkPath = (source: PositionedNode, target: PositionedNode) => {
    const midY = (source.y + target.y) / 2;
    return `M ${source.x} ${source.y} C ${source.x} ${midY}, ${target.x} ${midY}, ${target.x} ${target.y}`;
  };

  ancestorChain.forEach((item, index) => {
    const current = nodeMap.get(item.id);
    const next = index === ancestorChain.length - 1 ? nodeMap.get(payload.focusNode.id) : nodeMap.get(ancestorChain[index + 1].id);
    if (current && next) {
      links.push({
        id: `${current.id}-${next.id}`,
        sourceId: current.id,
        targetId: next.id,
        path: linkPath(current, next)
      });
    }
  });

  payload.siblings.forEach((item) => {
    const source = nodeMap.get(payload.focusNode.id);
    const target = nodeMap.get(item.id);
    if (source && target) {
      links.push({
        id: `${source.id}-${target.id}`,
        sourceId: source.id,
        targetId: target.id,
        path: linkPath(source, target)
      });
    }
  });

  payload.children.forEach((item) => {
    const source = nodeMap.get(payload.focusNode.id);
    const target = nodeMap.get(item.id);
    if (source && target) {
      links.push({
        id: `${source.id}-${target.id}`,
        sourceId: source.id,
        targetId: target.id,
        path: linkPath(source, target)
      });
    }
  });

  payload.grandchildren.forEach((group) => {
    group.items.forEach((item) => {
      const source = nodeMap.get(group.parentId);
      const target = nodeMap.get(item.id);
      if (source && target) {
        links.push({
          id: `${source.id}-${target.id}`,
          sourceId: source.id,
          targetId: target.id,
          path: linkPath(source, target)
        });
      }
    });
  });

  return { nodes, links };
}

function nodeClasses(group: PositionedNode["group"], emphasized: boolean, dimmed: boolean) {
  if (dimmed) {
    return "opacity-20";
  }

  if (emphasized) {
    return "opacity-100";
  }

  if (group === "focus") {
    return "opacity-100";
  }

  if (group === "grandchild") {
    return "opacity-75";
  }

  return "opacity-90";
}

export function TaxonomyNetwork({
  payload,
  selectedId,
  hoveredId,
  onHover,
  onSelect,
  loading
}: {
  payload: TaxonomyFocusPayload;
  selectedId: string | null;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  loading: boolean;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<SVGGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const { nodes, links } = useMemo(() => buildNetwork(payload), [payload]);
  const connectedIds = useMemo(() => {
    const map = new Map<string, Set<string>>();

    links.forEach((link) => {
      const source = map.get(link.sourceId) ?? new Set<string>();
      const target = map.get(link.targetId) ?? new Set<string>();
      source.add(link.targetId);
      target.add(link.sourceId);
      map.set(link.sourceId, source);
      map.set(link.targetId, target);
    });

    return map;
  }, [links]);

  useEffect(() => {
    const svg = svgRef.current;
    const viewport = viewportRef.current;
    if (!svg || !viewport) {
      return;
    }

    const selection = d3.select(svg);
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.6])
      .on("zoom", (event) => {
        d3.select(viewport).attr("transform", event.transform.toString());
      });

    zoomBehaviorRef.current = zoom;
    selection.call(zoom).on("dblclick.zoom", null);
    selection.call(zoom.transform, d3.zoomIdentity.translate(620, 360).scale(1));

    return () => {
      selection.on(".zoom", null);
    };
  }, []);

  useEffect(() => {
    if (!svgRef.current || !zoomBehaviorRef.current) {
      return;
    }

    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }

    transitionTimerRef.current = window.setTimeout(() => {
      d3.select(svgRef.current!)
        .transition()
        .duration(550)
        .call(zoomBehaviorRef.current!.transform, d3.zoomIdentity.translate(620, 360).scale(1));
    }, 20);

    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, [payload.focusNode.id]);

  const stepZoom = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) {
      return;
    }

    d3.select(svgRef.current)
      .transition()
      .duration(220)
      .call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const resetView = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) {
      return;
    }

    d3.select(svgRef.current)
      .transition()
      .duration(320)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(620, 360).scale(1));
  };

  return (
    <div className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.14),_transparent_28%),radial-gradient(circle_at_bottom,_rgba(16,185,129,0.12),_transparent_24%),linear-gradient(180deg,_#07111c,_#020817)] shadow-[0_28px_90px_rgba(2,12,27,0.55)]">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-[size:42px_42px] opacity-35" />
      <div className="absolute left-5 top-5 z-10 flex items-center gap-2">
        <Button variant="outline" className="border-white/10 bg-slate-950/55 text-slate-100 hover:bg-slate-900" onClick={() => stepZoom(1.18)}>
          <ZoomIn className="mr-2 h-4 w-4" />
          Zoom In
        </Button>
        <Button variant="outline" className="border-white/10 bg-slate-950/55 text-slate-100 hover:bg-slate-900" onClick={() => stepZoom(1 / 1.18)}>
          <ZoomOut className="mr-2 h-4 w-4" />
          Zoom Out
        </Button>
        <Button variant="outline" className="border-white/10 bg-slate-950/55 text-slate-100 hover:bg-slate-900" onClick={resetView}>
          <RefreshCcw className="mr-2 h-4 w-4" />
          Reset View
        </Button>
      </div>

      <div className="absolute bottom-5 left-5 z-10 rounded-full border border-cyan-400/15 bg-slate-950/60 px-4 py-2 text-xs uppercase tracking-[0.24em] text-slate-300">
        Drag to pan, scroll to zoom, click node to refocus, double-click empty space to reset
      </div>

      <div className="absolute right-5 top-5 z-10 rounded-[20px] border border-cyan-400/15 bg-slate-950/55 px-4 py-3 text-right text-xs text-slate-300">
        <p className="uppercase tracking-[0.24em] text-cyan-200">Focus Node</p>
        <p className="mt-1 text-sm font-medium text-white">
          {payload.focusNode.chineseName ?? payload.focusNode.scientificName}
        </p>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 1240 760"
        className="h-[760px] w-full cursor-grab active:cursor-grabbing"
        onDoubleClick={(event) => {
          if (event.target === event.currentTarget) {
            resetView();
          }
        }}
      >
        <defs>
          <filter id="focusGlow">
            <feGaussianBlur stdDeviation="10" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 0.8 0 0 0.3  0 0 1 0 0.65  0 0 0 0.85 0"
            />
          </filter>
        </defs>
        <g ref={viewportRef}>
          {links.map((link) => {
            const emphasized = hoveredId ? link.sourceId === hoveredId || link.targetId === hoveredId : false;
            const dimmed = hoveredId ? !emphasized : false;

            return (
              <path
                key={link.id}
                d={link.path}
                fill="none"
                stroke={emphasized ? "rgba(103,232,249,0.92)" : "rgba(125,211,252,0.28)"}
                strokeWidth={emphasized ? 2.4 : 1.4}
                className={cn("transition-all duration-500", dimmed ? "opacity-12" : "opacity-100")}
              />
            );
          })}

          {nodes.map((node) => {
            const isSelected = selectedId === node.id;
            const neighborIds = hoveredId ? connectedIds.get(hoveredId) ?? new Set<string>() : new Set<string>();
            const emphasized = Boolean(hoveredId && (node.id === hoveredId || neighborIds.has(node.id)));
            const dimmed = Boolean(hoveredId && !emphasized && node.id !== payload.focusNode.id);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className={cn("transition-all duration-500", nodeClasses(node.group, emphasized, dimmed))}
                onMouseEnter={() => onHover(node.id)}
                onMouseLeave={() => onHover(null)}
                onClick={() => onSelect(node.id)}
              >
                {node.group === "focus" ? <circle r={node.r + 18} fill="rgba(34,211,238,0.14)" filter="url(#focusGlow)" /> : null}
                <rect
                  x={-node.width / 2}
                  y={-node.height / 2}
                  rx={node.group === "focus" ? 26 : 20}
                  width={node.width}
                  height={node.height}
                  fill={
                    node.group === "focus"
                      ? "rgba(6,182,212,0.18)"
                      : node.group === "ancestor"
                        ? "rgba(15,23,42,0.82)"
                        : node.group === "sibling"
                          ? "rgba(17,24,39,0.78)"
                          : node.group === "child"
                            ? "rgba(6,95,70,0.18)"
                            : "rgba(15,23,42,0.72)"
                  }
                  stroke={isSelected ? "rgba(251,191,36,0.9)" : "rgba(148,163,184,0.18)"}
                  strokeWidth={isSelected ? 1.8 : 1.2}
                />
                <circle
                  cx={-node.width / 2 + 22}
                  cy={0}
                  r={node.group === "focus" ? 8 : 5}
                  fill={
                    node.group === "focus"
                      ? "#67e8f9"
                      : node.group === "child"
                        ? "#6ee7b7"
                        : node.group === "ancestor"
                          ? "#f8fafc"
                          : "#94a3b8"
                  }
                />
                <text x={-node.width / 2 + 40} y={-4} fill="#f8fafc" fontSize={node.group === "focus" ? 18 : 14} fontWeight={600}>
                  {node.label.length > 20 ? `${node.label.slice(0, 20)}...` : node.label}
                </text>
                <text x={-node.width / 2 + 40} y={16} fill="rgba(191,219,254,0.82)" fontSize={12}>
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {loading ? (
        <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/5">
          <div className="h-full w-1/3 animate-pulse bg-cyan-400/70" />
        </div>
      ) : null}
    </div>
  );
}
