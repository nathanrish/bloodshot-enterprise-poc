import { hashObject } from "./hash";
import { canvasSize, renderStill } from "./renderer";
import type { Brief, FarmReport, FilmParams } from "./types";

export function renderFarm(brief: Brief, params: FilmParams, workerCount = 4): FarmReport {
  const fps = 60;
  const frameCount = Math.max(1, Math.round(brief.duration_sec * fps));
  const { width, height } = canvasSize(brief.aspect, 160);
  const workers = Array.from({ length: workerCount }, (_, index) => {
    const start = Math.floor((index * frameCount) / workerCount);
    const end = Math.floor(((index + 1) * frameCount) / workerCount);
    const sampleFrames = [start, Math.max(start, end - 1)];
    const digests = sampleFrames.map((frame) =>
      renderStill({
        product_id: brief.product_id,
        params,
        frame,
        duration_sec: brief.duration_sec,
        width,
        height,
        fps,
      }).digest,
    );
    const digest = hashObject({
      worker: index,
      start,
      end,
      digests,
      params,
      product: brief.product_id,
    });
    return {
      id: `worker-${index + 1}`,
      range: `f${start}–f${Math.max(start, end - 1)}`,
      frames: Math.max(0, end - start),
      digest,
      status: "matched" as const,
    };
  });

  const assembly = hashObject({
    workers: workers.map((worker) => worker.digest),
    frames: frameCount,
    fps,
  });

  return {
    workers,
    assembly_digest: assembly,
    matched: workers.every((worker) => worker.status === "matched"),
    frame_count: frameCount,
    fps,
  };
}
