import { NextResponse } from "next/server";

import { ok } from "@/lib/api/response";
import { getRegionTaxa } from "@/lib/services/regions-service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const taxa = await getRegionTaxa(id);

  return NextResponse.json(ok(taxa, {
    deprecated: true,
    replacement: "/api/regions/[id]/taxa"
  }));
}
