import { NextResponse } from "next/server";
import { createJob, seedDemoJobs } from "@/lib/orchestrator";
import { listJobs } from "@/lib/store";
import type { Brief } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  seedDemoJobs();
  return NextResponse.json({ jobs: listJobs() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<Brief>;
    const job = createJob(body);
    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create job";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
