import { digestBytes } from "./hash";
import type { FilmParams, ProductId } from "./types";
import { PRODUCTS } from "./types";

export interface RenderRequest {
  product_id: ProductId;
  params: FilmParams;
  frame: number;
  duration_sec: number;
  width: number;
  height: number;
  fps?: number;
}

export interface RenderedStill {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  digest: string;
}

type Vec3 = [number, number, number];

const MAX_STEPS = 48;
const MAX_DIST = 18;

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function mul(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}
function norm(a: Vec3): Vec3 {
  const len = length(a) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}
function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function clamp(v: number, lo = 0, hi = 1): number {
  return Math.min(hi, Math.max(lo, v));
}
function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdSphere(p: Vec3, r: number): number {
  return length(p) - r;
}

function sdCappedCylinder(p: Vec3, r: number, h: number): number {
  const d = Math.hypot(p[0], p[2]) - r;
  const y = Math.abs(p[1]) - h;
  const outside = Math.hypot(Math.max(d, 0), Math.max(y, 0));
  return outside + Math.min(Math.max(d, y), 0);
}

function sdTorus(p: Vec3, R: number, r: number): number {
  const q: Vec3 = [Math.hypot(p[0], p[2]) - R, p[1], 0];
  return length(q) - r;
}

function opSmoothUnion(a: number, b: number, k: number): number {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
}

function productSdf(p: Vec3, kind: "bottle" | "cup" | "vial" | "mark"): number {
  if (kind === "cup") {
    const outer = sdCappedCylinder([p[0], p[1] - 0.42, p[2]], 0.52, 0.4);
    const inner = sdCappedCylinder([p[0], p[1] - 0.5, p[2]], 0.4, 0.4);
    const wall = Math.max(outer, -inner);
    const foot = sdTorus([p[0], p[1] - 0.04, p[2]], 0.38, 0.045);
    return Math.min(wall, foot);
  }
  if (kind === "vial") {
    const body = sdCappedCylinder([p[0], p[1] - 0.38, p[2]], 0.2, 0.32);
    const neck = sdCappedCylinder([p[0], p[1] - 0.78, p[2]], 0.09, 0.12);
    const cap = sdCappedCylinder([p[0], p[1] - 0.94, p[2]], 0.11, 0.06);
    return Math.min(opSmoothUnion(body, neck, 0.04), cap);
  }
  if (kind === "mark") {
    const ring = sdTorus([p[0], p[1] - 0.55, p[2]], 0.42, 0.07);
    const core = sdSphere([p[0], p[1] - 0.55, p[2]], 0.18);
    return Math.min(ring, core);
  }
  const body = sdCappedCylinder([p[0], p[1] - 0.55, p[2]], 0.34, 0.46);
  const shoulder = sdSphere([p[0], p[1] - 0.98, p[2]], 0.28);
  const neck = sdCappedCylinder([p[0], p[1] - 1.18, p[2]], 0.12, 0.16);
  const lip = sdTorus([p[0], p[1] - 1.34, p[2]], 0.13, 0.03);
  return Math.min(opSmoothUnion(opSmoothUnion(body, shoulder, 0.12), neck, 0.06), lip);
}

function sceneSdf(
  p: Vec3,
  kind: "bottle" | "cup" | "vial" | "mark",
): { dist: number; material: "product" | "table" | "foot" } {
  const product = productSdf(p, kind);
  const table = p[1];
  if (kind === "cup") {
    const foot = sdTorus([p[0], p[1] - 0.04, p[2]], 0.38, 0.045);
    if (foot < product && foot < table) return { dist: foot, material: "foot" };
  }
  if (product < table) return { dist: product, material: "product" };
  return { dist: table, material: "table" };
}

function estimateNormal(
  p: Vec3,
  kind: "bottle" | "cup" | "vial" | "mark",
): Vec3 {
  const e = 0.0015;
  const dx =
    sceneSdf([p[0] + e, p[1], p[2]], kind).dist -
    sceneSdf([p[0] - e, p[1], p[2]], kind).dist;
  const dy =
    sceneSdf([p[0], p[1] + e, p[2]], kind).dist -
    sceneSdf([p[0], p[1] - e, p[2]], kind).dist;
  const dz =
    sceneSdf([p[0], p[1], p[2] + e], kind).dist -
    sceneSdf([p[0], p[1], p[2] - e], kind).dist;
  return norm([dx, dy, dz]);
}

function march(
  origin: Vec3,
  dir: Vec3,
  kind: "bottle" | "cup" | "vial" | "mark",
): { hit: boolean; p: Vec3; material: "product" | "table" | "foot"; t: number } {
  let t = 0;
  for (let i = 0; i < MAX_STEPS; i += 1) {
    const p = add(origin, mul(dir, t));
    const sample = sceneSdf(p, kind);
    if (sample.dist < 0.0012) {
      return { hit: true, p, material: sample.material, t };
    }
    t += Math.max(sample.dist, 0.002);
    if (t > MAX_DIST) break;
  }
  return { hit: false, p: add(origin, mul(dir, t)), material: "table", t };
}

function tonemap(c: number): number {
  const x = Math.max(0, c);
  return x / (0.72 + x);
}

function agx(rgb: Vec3, exposure: number): Vec3 {
  const e = exposure * 1.35;
  const lift = (c: number) => {
    const mapped = tonemap(c * e);
    const lifted = Math.pow(mapped, 0.86);
    return clamp((lifted - 0.46) * 1.04 + 0.5);
  };
  return [lift(rgb[0]), lift(rgb[1]), lift(rgb[2])];
}

function shade(
  p: Vec3,
  n: Vec3,
  view: Vec3,
  material: "product" | "table" | "foot",
  params: FilmParams,
  kind: "bottle" | "cup" | "vial" | "mark",
): Vec3 {
  const albedo: Vec3 =
    material === "table"
      ? [
          mix(0.28, 0.52, params.table_warmth),
          mix(0.18, 0.32, params.table_warmth),
          mix(0.1, 0.16, params.table_warmth),
        ]
      : material === "foot"
        ? [0.76, 0.39, 0.122]
        : [params.albedo_r, params.albedo_g, params.albedo_b];

  const roughness =
    material === "table"
      ? 0.72
      : material === "foot"
        ? 0.23
        : kind === "vial"
          ? params.glaze * 0.55
          : mix(params.roughness, params.glaze, 0.65);

  const keyPos: Vec3 = [params.key_x, 3.4, 2.2];
  const fillPos: Vec3 = [2.6, 2.4, -1.2];
  const rimPos: Vec3 = [-1.4, 1.8, -2.6];

  const keyDir = norm(sub(keyPos, p));
  const fillDir = norm(sub(fillPos, p));
  const rimDir = norm(sub(rimPos, p));
  const half = (dir: Vec3) => norm(add(dir, view));

  const ndot = (dir: Vec3) => Math.max(0, dot(n, dir));
  const specPower = mix(96, 8, roughness);
  const spec = (dir: Vec3) => Math.pow(Math.max(0, dot(n, half(dir))), specPower);

  const keyWidthSoft = clamp(params.key_width / 6);
  const key = ndot(keyDir) * params.key_intensity * mix(1.45, 0.95, keyWidthSoft);
  const fill = ndot(fillDir) * params.fill_intensity * 0.85;
  const rim = Math.pow(1 - Math.max(0, dot(n, view)), 2.1) * (0.22 + ndot(rimDir) * 0.7);
  const hemi = 0.28 + 0.18 * n[1];

  const coat = material === "product" ? params.clearcoat * spec(keyDir) * 0.85 : 0;
  const specAmt =
    (material === "table" ? 0.08 : 0.18 + (1 - roughness) * 0.55) *
    (spec(keyDir) * params.key_intensity + spec(fillDir) * 0.25);

  const shadow = softShadow(p, keyDir, kind, params.key_width);
  const lit: Vec3 = [
    albedo[0] * (hemi + key * shadow + fill + rim) + specAmt + coat,
    albedo[1] * (hemi + key * shadow + fill + rim) + specAmt * 0.96 + coat,
    albedo[2] * (hemi + key * shadow + fill + rim) + specAmt * 0.9 + coat * 0.92,
  ];

  if (kind === "vial" && material === "product") {
    const fresnel = Math.pow(1 - Math.max(0, dot(n, view)), 3);
    lit[0] = mix(lit[0], 0.85, fresnel * 0.35);
    lit[1] = mix(lit[1], 0.55, fresnel * 0.28);
    lit[2] = mix(lit[2], 0.22, fresnel * 0.2);
  }

  return lit;
}

function softShadow(
  p: Vec3,
  lightDir: Vec3,
  kind: "bottle" | "cup" | "vial" | "mark",
  keyWidth: number,
): number {
  let t = 0.03;
  let shadeAmt = 1;
  const origin = add(p, mul(lightDir, 0.02));
  for (let i = 0; i < 12; i += 1) {
    const sample = sceneSdf(add(origin, mul(lightDir, t)), kind);
    if (sample.dist < 0.001) return mix(0.28, 0.5, clamp(keyWidth / 6));
    shadeAmt = Math.min(shadeAmt, (8 * sample.dist) / t);
    t += Math.max(sample.dist, 0.02);
    if (t > 6) break;
  }
  return clamp(shadeAmt, mix(0.3, 0.55, clamp(keyWidth / 6)), 1);
}

function sky(dir: Vec3): Vec3 {
  const h = clamp(dir[1] * 0.5 + 0.5);
  return [mix(0.08, 0.2, h), mix(0.07, 0.18, h), mix(0.06, 0.16, h)];
}

function drawLogo(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  opacity: number,
  frameT: number,
) {
  if (opacity <= 0.01) return;
  const cx = width * 0.88;
  const cy = height * 0.16;
  const pulse = 0.96 + 0.04 * Math.sin(frameT * Math.PI * 2);
  const radius = Math.min(width, height) * 0.055 * pulse;
  for (let y = Math.floor(cy - radius - 2); y <= Math.ceil(cy + radius + 2); y += 1) {
    for (let x = Math.floor(cx - radius - 2); x <= Math.ceil(cx + radius + 2); x += 1) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const d = Math.hypot(x - cx, y - cy);
      const ring = 1 - smooth(1.1, 2.2, Math.abs(d - radius * 0.72));
      const core = 1 - smooth(radius * 0.18, radius * 0.32, d);
      const a = clamp(Math.max(ring, core)) * opacity * 0.95;
      if (a <= 0) continue;
      const i = (y * width + x) * 4;
      pixels[i] = mix(pixels[i], 239, a);
      pixels[i + 1] = mix(pixels[i + 1], 230, a);
      pixels[i + 2] = mix(pixels[i + 2], 210, a);
    }
  }
}

export function canvasSize(aspect: string, longEdge = 640): { width: number; height: number } {
  if (aspect === "9:16") {
    return { width: Math.round(longEdge * (9 / 16)), height: longEdge };
  }
  if (aspect === "1:1") {
    return { width: longEdge, height: longEdge };
  }
  return { width: longEdge, height: Math.round(longEdge * (9 / 16)) };
}

export function frameIndex(stillId: string, durationSec: number, fps = 60): number {
  const match = /^f(\d+)$/.exec(stillId);
  if (match) return Number(match[1]);
  if (stillId === "mid") return Math.round((durationSec * fps) / 2);
  if (stillId === "end") return Math.max(0, Math.round(durationSec * fps) - 1);
  return 0;
}

export function suggestedStillIds(durationSec: number, fps = 60): string[] {
  const last = Math.max(0, Math.round(durationSec * fps) - 1);
  const mid = Math.round(last / 2);
  return [`f0`, `f${mid}`, `f${last}`];
}

export function renderStill(request: RenderRequest): RenderedStill {
  const { width, height, params, product_id } = request;
  const fps = request.fps ?? 60;
  const kind = PRODUCTS[product_id].kind;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const totalFrames = Math.max(1, Math.round(request.duration_sec * fps));
  const t = totalFrames <= 1 ? 0 : request.frame / (totalFrames - 1);
  const orbit = ((params.orbit_deg * Math.PI) / 180) * (t - 0.5);
  const lift = 0.08 * Math.sin(t * Math.PI);

  const fov = (2 * Math.atan(24 / params.focal_mm) * 180) / Math.PI;
  const aspect = width / height;
  const camDist = kind === "mark" ? 2.8 : 3.15;
  const eye: Vec3 = [
    Math.sin(orbit) * camDist,
    1.18 + lift,
    Math.cos(orbit) * camDist,
  ];
  const target: Vec3 = [0, kind === "vial" ? 0.52 : 0.58, 0];
  const forward = norm(sub(target, eye));
  const right = norm([forward[2], 0, -forward[0]]);
  const up = norm([
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ]);
  const focal = 1 / Math.tan(((fov * Math.PI) / 180) / 2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = ((x + 0.5) / width) * 2 - 1;
      const v = 1 - ((y + 0.5) / height) * 2;
      const dir = norm(
        add(forward, add(mul(right, (u * aspect) / focal), mul(up, v / focal))),
      );
      const hit = march(eye, dir, kind);
      let color: Vec3;
      if (!hit.hit) {
        color = sky(dir);
      } else {
        const n = estimateNormal(hit.p, kind);
        const view = mul(dir, -1);
        color = shade(hit.p, n, view, hit.material, params, kind);
        const fog = smooth(7.5, 12, hit.t);
        const bg = sky(dir);
        color = [
          mix(color[0], bg[0], fog),
          mix(color[1], bg[1], fog),
          mix(color[2], bg[2], fog),
        ];
      }
      const vignette = 1 - 0.28 * Math.pow(Math.hypot(u, v), 1.6);
      const mapped = agx(
        [color[0] * vignette, color[1] * vignette, color[2] * vignette],
        params.exposure,
      );
      const i = (y * width + x) * 4;
      pixels[i] = Math.round(mapped[0] * 255);
      pixels[i + 1] = Math.round(mapped[1] * 255);
      pixels[i + 2] = Math.round(mapped[2] * 255);
      pixels[i + 3] = 255;
    }
  }

  if (kind !== "mark") {
    drawLogo(pixels, width, height, params.logo_opacity, t);
  }

  return {
    width,
    height,
    pixels,
    digest: digestBytes(pixels),
  };
}
