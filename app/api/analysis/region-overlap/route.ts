import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { fail, ok } from "@/lib/api/response";
import { regionOverlapQuerySchema } from "@/lib/api/validation";
import { buildRegionOverlap } from "@/lib/services/analysis-service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { regionA, regionB } = regionOverlapQuerySchema.parse({
      regionA: searchParams.get("regionA") ?? "",
      regionB: searchParams.get("regionB") ?? ""
    });

    const overlap = await buildRegionOverlap(regionA, regionB);

    if (!overlap) {
      return NextResponse.json(fail("NOT_FOUND", "无效的 regionA/regionB"), { status: 404 });
    }

    return NextResponse.json(
      ok({
        overlapTaxa: overlap.overlapTaxa,
        uniqueToA: overlap.uniqueToA,
        uniqueToB: overlap.uniqueToB,
        overlapCount: overlap.overlapCount,
        uniqueCountA: overlap.uniqueCountA,
        uniqueCountB: overlap.uniqueCountB
      })
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(fail("VALIDATION_ERROR", "查询参数不合法", error.flatten()), { status: 400 });
    }
    return NextResponse.json(fail("INTERNAL_ERROR", "执行 overlap 分析失败"), { status: 500 });
  }
}
