import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { fail, ok } from "@/lib/api/response";
import { taxonomyFocusQuerySchema } from "@/lib/api/validation";
import { getTaxonomyFocus } from "@/lib/services/taxonomy-service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = taxonomyFocusQuerySchema.parse({
      id: searchParams.get("id") ?? undefined,
      siblingLimit: searchParams.get("siblingLimit") ?? undefined,
      childLimit: searchParams.get("childLimit") ?? undefined,
      grandchildLimit: searchParams.get("grandchildLimit") ?? undefined
    });

    const payload = await getTaxonomyFocus(parsed.id, parsed);
    if (!payload) {
      return NextResponse.json(fail("NOT_FOUND", "未找到对应的 taxonomy focus 节点"), { status: 404 });
    }

    return NextResponse.json(ok(payload));
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(fail("VALIDATION_ERROR", "taxonomy focus 参数不合法", error.flatten()), {
        status: 400
      });
    }

    return NextResponse.json(fail("INTERNAL_ERROR", "查询 taxonomy focus 失败"), { status: 500 });
  }
}
