import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { fail, ok } from "@/lib/api/response";
import { createObservationInputSchema } from "@/lib/api/validation";
import { createObservationBundle, getObservationBundles } from "@/lib/services/observations-service";

export async function GET() {
  try {
    const bundles = await getObservationBundles();
    return NextResponse.json(ok(bundles));
  } catch {
    return NextResponse.json(fail("INTERNAL_ERROR", "查询 observations 失败"), { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const payload = createObservationInputSchema.parse(body);
    const created = await createObservationBundle(payload);
    return NextResponse.json(ok(created), { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(fail("VALIDATION_ERROR", "请求体参数不合法", error.flatten()), { status: 400 });
    }
    return NextResponse.json(fail("INTERNAL_ERROR", "创建 observation 失败"), { status: 500 });
  }
}
