import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { fail, ok } from "@/lib/api/response";
import { idSchema } from "@/lib/api/validation";
import { getObservationBundle } from "@/lib/services/observations-service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const eventId = idSchema.parse(id);
    const bundle = await getObservationBundle(eventId);

    if (!bundle) {
      return NextResponse.json(fail("NOT_FOUND", "未找到对应 ObservationEvent"), { status: 404 });
    }

    return NextResponse.json(ok(bundle));
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(fail("VALIDATION_ERROR", "id 参数不合法", error.flatten()), { status: 400 });
    }
    return NextResponse.json(fail("INTERNAL_ERROR", "查询 observation 详情失败"), { status: 500 });
  }
}
