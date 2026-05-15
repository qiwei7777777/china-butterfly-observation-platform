import { NextResponse } from "next/server";

import { fail, ok } from "@/lib/api/response";
import { buildRegionOverlap } from "@/lib/services/analysis-service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const regionA = searchParams.get("provinceA") ?? "";
  const regionB = searchParams.get("provinceB") ?? "";

  const result = await buildRegionOverlap(regionA, regionB);

  if (!result) {
    return NextResponse.json(fail("NOT_FOUND", "无效的省份参数"), { status: 404 });
  }

  return NextResponse.json(ok(result, {
    deprecated: true,
    replacement: "/api/analysis/region-overlap"
  }));
}
