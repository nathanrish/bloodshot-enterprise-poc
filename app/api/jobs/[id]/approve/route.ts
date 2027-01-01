import { NextResponse } from "next/server";
import { approveJob, rejectJob } from "@/lib/orchestrator";
import type { Job } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: "approve" | "reject";
      approver?: string;
      reason?: string;
      job?: Job;
    };
    const job =
      body.action === "reject"
        ? rejectJob(id, body.reason ?? "Rejected in review.", body.job)
        : approveJob(id, body.approver ?? "brand-reviewer", body.job);
    return NextResponse.json({ job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not record the decision";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
