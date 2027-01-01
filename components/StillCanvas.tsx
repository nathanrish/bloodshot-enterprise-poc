"use client";

import { useEffect, useRef } from "react";
import { canvasSize, renderStill } from "@/lib/renderer";
import type { FilmParams, ProductId } from "@/lib/types";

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
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const { width, height } = canvasSize(aspect, longEdge);
    canvas.width = width;
    canvas.height = height;
    const still = renderStill({
      product_id: productId,
      params,
      frame,
      duration_sec: durationSec,
      width,
      height,
    });
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(width, height);
    image.data.set(still.pixels);
    ctx.putImageData(image, 0, 0);
  }, [productId, params, frame, durationSec, aspect, longEdge]);

  return <canvas ref={ref} className="still-canvas" aria-label={`Still frame ${frame}`} />;
}
