import { NextResponse } from "next/server";

import { ok } from "@/lib/api/response";
import { searchTaxa } from "@/lib/services/taxa-service";

export async function GET() {
  const result = await searchTaxa({ rank: "species", page: 1, pageSize: 200 });
  return NextResponse.json(ok(result.items, {
    deprecated: true,
    replacement: "/api/taxa"
  }));
}
