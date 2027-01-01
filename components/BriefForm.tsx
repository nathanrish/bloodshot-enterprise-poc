"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { writeLocalJob } from "@/lib/client-store";
import type { AspectRatio, Job, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/types";

const DEFAULT_INTENT =
  "Matte black ceramic bottle on wooden table, slow orbit, soft studio lighting";

export function BriefForm() {
  const router = useRouter();
  const [productId, setProductId] = useState<ProductId>("bottle-001");
  const [intent, setIntent] = useState(DEFAULT_INTENT);
  const [duration, setDuration] = useState(5);
  const [aspect, setAspect] = useState<AspectRatio>("16:9");
  const [logo, setLogo] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId,
          intent,
          duration_sec: duration,
          aspect,
          brand_kit: "default-v1",
          must_have: logo ? ["logo", "product"] : ["product"],
          constraints: { max_loudness_lufs: -14, no_flash: true },
        }),
      });
      const data = (await response.json()) as { job?: Job; error?: string };
      if (!response.ok || !data.job) {
        throw new Error(data.error ?? "The pipeline rejected the brief.");
      }
      writeLocalJob(data.job);
      router.push(`/jobs/${data.job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the brief.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={onSubmit}>
      <label>
        Product
        <select
          value={productId}
          onChange={(event) => {
            const next = event.target.value as ProductId;
            setProductId(next);
            setIntent(PRODUCTS[next].blurb);
          }}
        >
          {Object.entries(PRODUCTS).map(([id, product]) => (
            <option key={id} value={id}>
              {product.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Duration (seconds)
        <input
          type="number"
          min={1}
          max={12}
          value={duration}
          onChange={(event) => setDuration(Number(event.target.value))}
        />
      </label>
      <label>
        Aspect
        <select value={aspect} onChange={(event) => setAspect(event.target.value as AspectRatio)}>
          <option value="16:9">16:9</option>
          <option value="9:16">9:16</option>
          <option value="1:1">1:1</option>
        </select>
      </label>
      <label>
        Brand kit
        <input value="default-v1" readOnly />
      </label>
      <label className="full">
        Intent
        <textarea value={intent} onChange={(event) => setIntent(event.target.value)} />
      </label>
      <div className="full checks">
        <label>
          <input type="checkbox" checked={logo} onChange={(event) => setLogo(event.target.checked)} />
          Require logo
        </label>
        <label>
          <input type="checkbox" checked readOnly />
          No flash
        </label>
      </div>
      {error ? <p className="error full">{error}</p> : null}
      <div className="full">
        <button className="primary" type="submit" disabled={busy}>
          {busy ? "Running agent → verify → policy…" : "Submit brief"}
        </button>
      </div>
    </form>
  );
}
