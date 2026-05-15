import { NextResponse } from "next/server";

import { ok } from "@/lib/api/response";
import { listRegions } from "@/lib/services/regions-service";

export async function GET() {
  const regions = await listRegions();
  return NextResponse.json(ok(regions, {
    deprecated: true,
    replacement: "/api/regions"
  }));
}
