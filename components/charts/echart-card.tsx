"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export function EChartCard({
  title,
  description,
  option,
  className
}: {
  title: string;
  description?: string;
  option: echarts.EChartsOption;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }

    const chart = echarts.init(ref.current);
    chart.setOption(option);

    const resizeObserver = new ResizeObserver(() => chart.resize());
    resizeObserver.observe(ref.current);

    return () => {
      resizeObserver.disconnect();
      chart.dispose();
    };
  }, [option]);

  return (
    <Card className={className}>
      <div className="mb-4 space-y-1">
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </div>
      <div ref={ref} className="h-80 w-full" />
    </Card>
  );
}
