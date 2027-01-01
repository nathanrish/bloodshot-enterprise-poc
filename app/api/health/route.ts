import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "bloodshot-enterprise-poc",
    renderer: "poc-deterministic-preview-0.1",
  });
}
