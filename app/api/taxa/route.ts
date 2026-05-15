import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { fail, ok } from "@/lib/api/response";
import { taxaQuerySchema } from "@/lib/api/validation";
import { searchTaxa } from "@/lib/services/taxa-service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = taxaQuerySchema.parse({
      q: searchParams.get("q") ?? undefined,
      rank: searchParams.get("rank") ?? undefined,
      family: searchParams.get("family") ?? undefined,
      genus: searchParams.get("genus") ?? undefined,
      regionId: searchParams.get("regionId") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 12
    });

    const result = await searchTaxa(parsed);
    return NextResponse.json(ok(result.items, {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages
    }));
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(fail("VALIDATION_ERROR", "请求参数不合法", error.flatten()), { status: 400 });
    }
    return NextResponse.json(fail("INTERNAL_ERROR", "查询 taxa 失败"), { status: 500 });
  }
}
