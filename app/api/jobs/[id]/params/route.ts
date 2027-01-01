import { NextResponse } from "next/server";
import { updateParams } from "@/lib/orchestrator";
import type { FilmParams, Job } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      params?: Partial<FilmParams>;
      job?: Job;
    };
    const job = updateParams(id, body.params ?? {}, body.job);
    return NextResponse.json({ job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update parameters";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
