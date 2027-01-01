"use client";

import { PointerEvent, useEffect, useRef, useState } from "react";
import type { PreviewInput, StudioPreview } from "@/lib/preview/webgpu-scene";
import type { FilmParams, ProductId } from "@/lib/types";

function makeCanvas(frame: number) {
  const canvas = document.createElement("canvas");
  canvas.className = "still-canvas";
  canvas.setAttribute("aria-label", `Live preview frame ${frame}`);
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
  longEdge = 720,
  autoplay = true,
}: {
  productId: ProductId;
  params: FilmParams;
  frame: number;
  durationSec: number;
  aspect: string;
  longEdge?: number;
  autoplay?: boolean;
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
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const [backend, setBackend] = useState("starting");
  const [compute, setCompute] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(autoplay);
  const [playhead, setPlayhead] = useState(frame);

  inputRef.current = { productId, params, frame: playhead, durationSec, aspect, longEdge };
  const lastFrame = Math.max(1, Math.round(durationSec * 60) - 1);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let cancelled = false;
    let canvas = makeCanvas(inputRef.current.frame);
    let switching = false;
    stage.prepend(canvas);

    void (async () => {
      const { createStudioPreview } = await import("@/lib/preview/webgpu-scene");

      async function start(forceWebGL: boolean, enableBloom = true) {
        const preview = await createStudioPreview(canvas, aspect, longEdge, forceWebGL, enableBloom);
        if (cancelled) {
          preview.dispose();
          return null;
        }
        preview.onFrame((next) => setPlayhead(next));
        preview.setPlaying(playing);
        preview.update(inputRef.current);
        previewRef.current = preview;
        canvas.dataset.previewBackend = preview.backend;
        canvas.dataset.previewCompute = preview.compute ? "1" : "0";
        canvas.dataset.previewBloom = !forceWebGL && enableBloom ? "1" : "0";
        setBackend(preview.backend);
        setCompute(preview.compute);
        return preview;
      }

      async function recoverPreview() {
        if (cancelled || switching || previewRef.current?.backend !== "webgpu") return;
        switching = true;
        const usedBloom = canvas.dataset.previewBloom === "1";
        previewRef.current?.dispose();
        previewRef.current = null;
        canvas.remove();
        canvas = makeCanvas(inputRef.current.frame);
        stageRef.current?.prepend(canvas);
        try {
          if (usedBloom) await start(false, false);
          else await start(true, false);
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
        void recoverPreview();
      };
      window.addEventListener("unhandledrejection", onReject);

      try {
        await start(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "WebGPU preview failed to start.");
        }
      }

      stage.addEventListener(
        "preview-dispose",
        () => window.removeEventListener("unhandledrejection", onReject),
        { once: true },
      );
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
      frame: playhead,
      durationSec,
      aspect,
      longEdge,
    });
  }, [productId, params, durationSec, aspect, longEdge]);

  useEffect(() => {
    previewRef.current?.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    if (frame === playhead) return;
    setPlayhead(frame);
    previewRef.current?.seek(frame);
    // Only respond to external still-tab seeks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    dragRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    previewRef.current?.orbitBy(event.clientX - dragRef.current.x, event.clientY - dragRef.current.y);
    dragRef.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  const badge =
    error ??
    (backend === "webgpu"
      ? compute
        ? "WebGPU · TSL · compute"
        : "WebGPU · TSL"
      : backend === "webgl2"
        ? "WebGL2 fallback · TSL"
        : "Starting renderer");

  return (
    <div className="still-player">
      <div
        className="still-stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(event) => {
          event.preventDefault();
          previewRef.current?.dollyBy(event.deltaY);
        }}
      >
        <div className="still-badge mono">{badge}</div>
      </div>
      <div className="transport">
        <button className="ghost" type="button" onClick={() => setPlaying((value) => !value)}>
          {playing ? "Pause" : "Play"}
        </button>
        <input
          type="range"
          min={0}
          max={lastFrame}
          value={Math.min(playhead, lastFrame)}
          onChange={(event) => {
            const next = Number(event.target.value);
            setPlaying(false);
            setPlayhead(next);
            previewRef.current?.seek(next);
          }}
        />
        <span className="mono muted">
          f{Math.min(playhead, lastFrame)} / f{lastFrame}
        </span>
      </div>
      <p className="muted transport-hint">Drag to orbit, scroll to dolly, scrub the shot.</p>
    </div>
  );
}
