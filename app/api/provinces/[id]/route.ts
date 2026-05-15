import { NextResponse } from "next/server";

import { fail, ok } from "@/lib/api/response";
import { getRegionById } from "@/lib/services/regions-service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const region = await getRegionById(id);

  if (!region) {
    return NextResponse.json(fail("NOT_FOUND", "未找到对应 Region"), { status: 404 });
  }

  return NextResponse.json(ok(region, {
    deprecated: true,
    replacement: "/api/regions/[id]"
  }));
}
