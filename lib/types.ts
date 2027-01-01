export type AspectRatio = "16:9" | "9:16" | "1:1";

export type JobStatus =
  | "submitted"
  | "authoring"
  | "verifying"
  | "policy"
  | "preview"
  | "iterating"
  | "approved"
  | "farm"
  | "delivered"
  | "rejected"
  | "failed";

export type ProductId =
  | "bottle-001"
  | "cup-celadon"
  | "vial-amber"
  | "logo-pulse";

export interface BriefConstraints {
  max_loudness_lufs: number;
  no_flash: boolean;
}

export interface Brief {
  job_id?: string;
  product_id: ProductId;
  intent: string;
  duration_sec: number;
  aspect: AspectRatio;
  brand_kit: string;
  must_have: string[];
  constraints: BriefConstraints;
}

export interface FilmParams {
  glaze: number;
  roughness: number;
  clearcoat: number;
  key_intensity: number;
  key_width: number;
  key_x: number;
  fill_intensity: number;
  focal_mm: number;
  stop: number;
  orbit_deg: number;
  exposure: number;
  albedo_r: number;
  albedo_g: number;
  albedo_b: number;
  table_warmth: number;
  logo_opacity: number;
}

export interface FilmParamsSchema {
  [name: string]: {
    domain: "Look" | "Camera" | "Brand";
    min: number;
    max: number;
    help: string;
  };
}

export interface AgentOutput {
  blood_source: string;
  film_params: FilmParams;
  film_params_schema: FilmParamsSchema;
  suggested_stills: string[];
  notes: string;
  pattern: "celadon" | "copper_relay" | "product_orbit";
}

export interface VerifierDefect {
  frame: string;
  rule: string;
  detail: string;
}

export interface VerifierReport {
  clean: boolean;
  frames: number;
  elapsed_ms: number;
  findings: string[];
  defects: VerifierDefect[];
  first_defect: VerifierDefect | null;
}

export interface PolicyFinding {
  rule: string;
  severity: "block" | "warn";
  detail: string;
}

export interface PolicyReport {
  passed: boolean;
  findings: PolicyFinding[];
}

export interface StillRef {
  id: string;
  frame: number;
  digest: string;
}

export interface FarmWorker {
  id: string;
  range: string;
  frames: number;
  digest: string;
  status: "queued" | "rendered" | "matched";
}

export interface FarmReport {
  workers: FarmWorker[];
  assembly_digest: string;
  matched: boolean;
  frame_count: number;
  fps: number;
}

export interface AuditEvent {
  at: string;
  actor: string;
  action: string;
  detail: string;
  hash: string;
}

export interface Provenance {
  brief_hash: string;
  agent_version: string;
  binary_hash: string;
  params_hash: string;
  brand_kit: string;
  approver: string | null;
  renderer: string;
}

export interface Job {
  id: string;
  created_at: string;
  updated_at: string;
  status: JobStatus;
  brief: Brief;
  agent: AgentOutput | null;
  params: FilmParams | null;
  verifier: VerifierReport | null;
  policy: PolicyReport | null;
  stills: StillRef[];
  farm: FarmReport | null;
  audit: AuditEvent[];
  provenance: Provenance | null;
  error: string | null;
}

export const PARAM_LIMITS: FilmParamsSchema = {
  glaze: {
    domain: "Look",
    min: 0.05,
    max: 0.8,
    help: "Coat roughness of the ceramic or glass surface",
  },
  roughness: {
    domain: "Look",
    min: 0.08,
    max: 0.9,
    help: "Base roughness of the product body",
  },
  clearcoat: {
    domain: "Look",
    min: 0,
    max: 1,
    help: "Clearcoat strength on the glaze",
  },
  key_intensity: {
    domain: "Look",
    min: 0.2,
    max: 2.4,
    help: "Key light intensity",
  },
  key_width: {
    domain: "Look",
    min: 0.5,
    max: 6,
    help: "Width of the key in scene units, at fixed flux",
  },
  key_x: {
    domain: "Look",
    min: -5,
    max: 5,
    help: "Left or right position of the key",
  },
  fill_intensity: {
    domain: "Look",
    min: 0,
    max: 1.6,
    help: "Fill light intensity",
  },
  focal_mm: {
    domain: "Camera",
    min: 24,
    max: 135,
    help: "Focal length in millimetres",
  },
  stop: {
    domain: "Camera",
    min: 1.4,
    max: 16,
    help: "Aperture f-stop",
  },
  orbit_deg: {
    domain: "Camera",
    min: 0,
    max: 48,
    help: "Orbit travel across the shot, in degrees",
  },
  exposure: {
    domain: "Look",
    min: 0.4,
    max: 2.2,
    help: "Linear exposure before the display transform",
  },
  albedo_r: { domain: "Brand", min: 0.02, max: 0.95, help: "Product albedo red" },
  albedo_g: { domain: "Brand", min: 0.02, max: 0.95, help: "Product albedo green" },
  albedo_b: { domain: "Brand", min: 0.02, max: 0.95, help: "Product albedo blue" },
  table_warmth: {
    domain: "Look",
    min: 0,
    max: 1,
    help: "Warmth of the wooden table",
  },
  logo_opacity: {
    domain: "Brand",
    min: 0,
    max: 1,
    help: "Opacity of the brand mark",
  },
};

export const PRODUCTS: Record<
  ProductId,
  { label: string; kind: "bottle" | "cup" | "vial" | "mark"; blurb: string }
> = {
  "bottle-001": {
    label: "Bottle 001",
    kind: "bottle",
    blurb: "Matte ceramic bottle, studio table, slow orbit",
  },
  "cup-celadon": {
    label: "Celadon cup",
    kind: "cup",
    blurb: "Turned celadon cup with a copper foot ring",
  },
  "vial-amber": {
    label: "Amber vial",
    kind: "vial",
    blurb: "Small amber glass vial with a paper label",
  },
  "logo-pulse": {
    label: "Logo pulse",
    kind: "mark",
    blurb: "Kinetic brand mark on a dark stage",
  },
};
