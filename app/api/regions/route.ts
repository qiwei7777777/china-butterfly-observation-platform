import { NextResponse } from "next/server";

import { fail, ok } from "@/lib/api/response";
import { listRegions } from "@/lib/services/regions-service";

export async function GET() {
  try {
    const regions = await listRegions();
    return NextResponse.json(ok(regions));
  } catch {
    return NextResponse.json(fail("INTERNAL_ERROR", "查询 regions 失败"), { status: 500 });
  }
}
