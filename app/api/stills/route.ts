import { NextResponse } from "next/server";
import { clampParams } from "@/lib/brand";
import { encodePng } from "@/lib/png";
import { canvasSize, renderStill } from "@/lib/renderer";
import type { FilmParams, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/types";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const product = (url.searchParams.get("product") ?? "bottle-001") as ProductId;
    if (!PRODUCTS[product]) {
      return NextResponse.json({ error: "Unknown product" }, { status: 400 });
    }
    const aspect = url.searchParams.get("aspect") ?? "16:9";
    const frame = Number(url.searchParams.get("frame") ?? "0");
    const duration = Number(url.searchParams.get("duration") ?? "5");
    const longEdge = Math.min(720, Math.max(160, Number(url.searchParams.get("size") ?? "480")));
    const rawParams = url.searchParams.get("params");
    if (!rawParams) {
      return NextResponse.json({ error: "params are required" }, { status: 400 });
    }
    const params = clampParams(JSON.parse(rawParams) as FilmParams);
    const { width, height } = canvasSize(aspect, longEdge);
    const still = renderStill({
      product_id: product,
      params,
      frame: Number.isFinite(frame) ? frame : 0,
      duration_sec: Number.isFinite(duration) ? duration : 5,
      width,
      height,
    });
    const png = encodePng(still.width, still.height, still.pixels);
    return new NextResponse(Buffer.from(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "X-Still-Digest": still.digest,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Still render failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
