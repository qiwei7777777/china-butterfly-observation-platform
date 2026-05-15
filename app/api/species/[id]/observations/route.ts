import { NextResponse } from "next/server";

import { fail, ok } from "@/lib/api/response";
import { getTaxonDetail } from "@/lib/services/taxa-service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getTaxonDetail(id);

  if (!detail) {
    return NextResponse.json(fail("NOT_FOUND", "未找到对应 Taxon"), { status: 404 });
  }

  return NextResponse.json(ok(detail.observations, {
    deprecated: true,
    replacement: "/api/taxa/[id]"
  }));
}
