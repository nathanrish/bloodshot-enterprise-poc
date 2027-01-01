import { NextResponse } from "next/server";
import { restoreJob } from "@/lib/orchestrator";
import type { Job } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { job?: Job };
    if (!body.job?.id || !body.job.brief) {
      return NextResponse.json({ error: "A job payload is required." }, { status: 400 });
    }
    const job = restoreJob(body.job);
    return NextResponse.json({ job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not restore job";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
