"use client";

import { useMemo, useState } from "react";
import { BriefForm } from "@/components/BriefForm";
import { StillCanvas } from "@/components/StillCanvas";
import { brandDefaults } from "@/lib/brand";
import type { AspectRatio, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/types";

export function HomeStage() {
  const [productId, setProductId] = useState<ProductId>("bottle-001");
  const [duration, setDuration] = useState(5);
  const [aspect, setAspect] = useState<AspectRatio>("16:9");
  const [logo, setLogo] = useState(true);
  const params = useMemo(() => {
    const next = brandDefaults();
    if (productId === "bottle-001") {
      next.albedo_r = 0.08;
      next.albedo_g = 0.08;
      next.albedo_b = 0.085;
      next.roughness = 0.58;
      next.glaze = 0.42;
    }
    if (productId === "vial-amber") {
      next.albedo_r = 0.55;
      next.albedo_g = 0.28;
      next.albedo_b = 0.08;
      next.glaze = 0.08;
    }
    next.logo_opacity = logo ? 1 : 0;
    return next;
  }, [productId, logo]);

  return (
    <section className="hero">
      <div>
        <p className="kicker">Phase 1–4 working prototype</p>
        <h1>From a brief to a governed film.</h1>
        <p className="lede">
          The homepage preview is a live studio. Change the product and the shot keeps playing
          while the camera, lighting, and FilmParams stay in sync. WebGPU runs the compute bake
          and bloom when the browser exposes an adapter.
        </p>
        <div className="hero-preview">
          <StillCanvas
            productId={productId}
            params={params}
            frame={0}
            durationSec={duration}
            aspect={aspect}
            autoplay
          />
          <p className="muted">{PRODUCTS[productId].label} · live look preview</p>
        </div>
      </div>
      <BriefForm
        onPreviewChange={(next) => {
          setProductId(next.productId);
          setDuration(next.duration);
          setAspect(next.aspect);
          setLogo(next.logo);
        }}
      />
    </section>
  );
}
