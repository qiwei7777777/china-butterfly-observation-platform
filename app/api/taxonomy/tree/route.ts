import { NextResponse } from "next/server";

import { fail, ok } from "@/lib/api/response";
import { getTaxonomyTree } from "@/lib/services/taxonomy-service";

export async function GET() {
  try {
    const tree = await getTaxonomyTree();
    return NextResponse.json(ok(tree));
  } catch {
    return NextResponse.json(fail("INTERNAL_ERROR", "查询 taxonomy tree 失败"), { status: 500 });
  }
}
