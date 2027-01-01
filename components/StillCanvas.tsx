"use client";

import { useEffect, useRef, useState } from "react";
import type { PreviewInput, StudioPreview } from "@/lib/preview/webgpu-scene";
import type { FilmParams, ProductId } from "@/lib/types";

function makeCanvas(frame: number) {
  const canvas = document.createElement("canvas");
  canvas.className = "still-canvas";
  canvas.setAttribute("aria-label", `Still frame ${frame}`);
  return canvas;
}

function isWebGpuFailure(reason: unknown) {
  const text = String(
    reason && typeof reason === "object" && "message" in reason
      ? (reason as { message: unknown }).message
      : reason ?? "",
  );
  return text.includes("popErrorScope") || text.includes("WebGPU");
}

export function StillCanvas({
  productId,
  params,
  frame,
  durationSec,
  aspect,
  longEdge = 640,
}: {
  productId: ProductId;
  params: FilmParams;
  frame: number;
  durationSec: number;
  aspect: string;
  longEdge?: number;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<StudioPreview | null>(null);
  const inputRef = useRef<PreviewInput>({
    productId,
    params,
    frame,
    durationSec,
    aspect,
    longEdge,
  });
  const [backend, setBackend] = useState<string>("starting");
  const [error, setError] = useState<string | null>(null);

  inputRef.current = { productId, params, frame, durationSec, aspect, longEdge };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let cancelled = false;
    let canvas = makeCanvas(inputRef.current.frame);
    let switching = false;
    stage.prepend(canvas);

    void (async () => {
      const { createStudioPreview } = await import("@/lib/preview/webgpu-scene");

      async function start(forceWebGL: boolean) {
        const preview = await createStudioPreview(canvas, aspect, longEdge, forceWebGL);
        if (cancelled) {
          preview.dispose();
          return null;
        }
        preview.update(inputRef.current);
        previewRef.current = preview;
        canvas.dataset.previewBackend = preview.backend;
        setBackend(preview.backend);
        return preview;
      }

      async function fallbackToWebGL() {
        if (cancelled || switching || previewRef.current?.backend !== "webgpu") return;
        switching = true;
        previewRef.current?.dispose();
        previewRef.current = null;
        canvas.remove();
        canvas = makeCanvas(inputRef.current.frame);
        stageRef.current?.prepend(canvas);
        try {
          await start(true);
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Preview renderer failed to start.");
          }
        } finally {
          switching = false;
        }
      }

      const onReject = (event: PromiseRejectionEvent) => {
        if (!isWebGpuFailure(event.reason)) return;
        event.preventDefault();
        void fallbackToWebGL();
      };
      window.addEventListener("unhandledrejection", onReject);

      try {
        await start(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "WebGPU preview failed to start.");
        }
      }

      const cleanup = () => {
        window.removeEventListener("unhandledrejection", onReject);
      };
      stage.addEventListener("preview-dispose", cleanup, { once: true });
    })();

    return () => {
      cancelled = true;
      stage.dispatchEvent(new Event("preview-dispose"));
      previewRef.current?.dispose();
      previewRef.current = null;
      stage.querySelectorAll("canvas").forEach((node) => node.remove());
    };
  }, [aspect, longEdge]);

  useEffect(() => {
    previewRef.current?.update({
      productId,
      params,
      frame,
      durationSec,
      aspect,
      longEdge,
    });
    stageRef.current
      ?.querySelector("canvas")
      ?.setAttribute("aria-label", `Still frame ${frame}`);
  }, [productId, params, frame, durationSec, aspect, longEdge]);

  return (
    <div className="still-stage" ref={stageRef}>
      <div className="still-badge mono">
        {error
          ? error
          : backend === "webgpu"
            ? "WebGPU · TSL"
            : backend === "webgl2"
              ? "WebGL2 fallback · TSL"
              : "Starting renderer"}
      </div>
    </div>
  );
}
