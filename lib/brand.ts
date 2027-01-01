import brandKit from "../templates/default-brand-kit.json";
import type { FilmParams } from "./types";

export interface BrandKit {
  id: string;
  name: string;
  materials: {
    ceramic_glaze: { roughness: number; clearcoat: number; glaze: number };
  };
  lighting: {
    key_intensity: number;
    key_width: number;
    key_x: number;
    fill_intensity: number;
  };
  camera: {
    focal_mm: number;
    stop: number;
    orbit_deg: number;
  };
  policy: {
    max_duration_sec: number;
    allowed_aspects: string[];
    require_logo_when_listed: boolean;
    max_loudness_lufs: number;
    forbid_flash: boolean;
  };
}

export const DEFAULT_BRAND_KIT = brandKit as BrandKit;

export function brandDefaults(): FilmParams {
  const kit = DEFAULT_BRAND_KIT;
  return {
    glaze: kit.materials.ceramic_glaze.glaze,
    roughness: kit.materials.ceramic_glaze.roughness,
    clearcoat: kit.materials.ceramic_glaze.clearcoat,
    key_intensity: kit.lighting.key_intensity,
    key_width: kit.lighting.key_width,
    key_x: kit.lighting.key_x,
    fill_intensity: kit.lighting.fill_intensity,
    focal_mm: kit.camera.focal_mm,
    stop: kit.camera.stop,
    orbit_deg: kit.camera.orbit_deg,
    exposure: 1.12,
    albedo_r: 0.219,
    albedo_g: 0.415,
    albedo_b: 0.36,
    table_warmth: 0.62,
    logo_opacity: 1,
  };
}

export function clampParams(params: FilmParams): FilmParams {
  const next = { ...params };
  const limits: Record<keyof FilmParams, [number, number]> = {
    glaze: [0.05, 0.8],
    roughness: [0.08, 0.9],
    clearcoat: [0, 1],
    key_intensity: [0.2, 2.4],
    key_width: [0.5, 6],
    key_x: [-5, 5],
    fill_intensity: [0, 1.6],
    focal_mm: [24, 135],
    stop: [1.4, 16],
    orbit_deg: [0, 48],
    exposure: [0.4, 2.2],
    albedo_r: [0.02, 0.95],
    albedo_g: [0.02, 0.95],
    albedo_b: [0.02, 0.95],
    table_warmth: [0, 1],
    logo_opacity: [0, 1],
  };
  (Object.keys(limits) as (keyof FilmParams)[]).forEach((key) => {
    const [min, max] = limits[key];
    const value = Number(next[key]);
    next[key] = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  });
  return next;
}
