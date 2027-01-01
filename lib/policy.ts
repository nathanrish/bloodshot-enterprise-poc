import { DEFAULT_BRAND_KIT } from "./brand";
import type { Brief, FilmParams, PolicyFinding, PolicyReport, VerifierReport } from "./types";

export function evaluatePolicy(
  brief: Brief,
  params: FilmParams,
  verifier: VerifierReport,
): PolicyReport {
  const findings: PolicyFinding[] = [];
  const kit = DEFAULT_BRAND_KIT;

  if (!verifier.clean) {
    findings.push({
      rule: "fail_closed_verify",
      severity: "block",
      detail: "CPU verification did not return CLEAN, so policy will not promote the film.",
    });
  }
  if (brief.brand_kit !== kit.id) {
    findings.push({
      rule: "brand_kit",
      severity: "block",
      detail: `Unknown brand kit ${brief.brand_kit}. This prototype ships ${kit.id}.`,
    });
  }
  if (brief.duration_sec > kit.policy.max_duration_sec) {
    findings.push({
      rule: "duration_cap",
      severity: "block",
      detail: `Duration ${brief.duration_sec}s exceeds the ${kit.policy.max_duration_sec}s brand cap.`,
    });
  }
  if (!kit.policy.allowed_aspects.includes(brief.aspect)) {
    findings.push({
      rule: "aspect",
      severity: "block",
      detail: `Aspect ${brief.aspect} is not in the brand kit.`,
    });
  }
  if (brief.must_have.includes("product") && !brief.product_id) {
    findings.push({
      rule: "product",
      severity: "block",
      detail: "Brief requires a product, but no product_id was supplied.",
    });
  }
  if (kit.policy.require_logo_when_listed && brief.must_have.includes("logo") && params.logo_opacity < 0.85) {
    findings.push({
      rule: "logo",
      severity: "block",
      detail: "Brand kit requires a readable logo when the brief lists logo as must-have.",
    });
  }
  if (brief.constraints.max_loudness_lufs > kit.policy.max_loudness_lufs) {
    findings.push({
      rule: "loudness",
      severity: "block",
      detail: `Loudness target ${brief.constraints.max_loudness_lufs} LUFS is hotter than ${kit.policy.max_loudness_lufs}.`,
    });
  }
  if (kit.policy.forbid_flash && !brief.constraints.no_flash) {
    findings.push({
      rule: "flash_safety",
      severity: "warn",
      detail: "Brand kit forbids flash; the brief should set no_flash.",
    });
  }
  if (params.glaze < 0.05 || params.glaze > 0.8) {
    findings.push({
      rule: "glaze_range",
      severity: "block",
      detail: "Glaze is outside the brand material range.",
    });
  }

  return {
    passed: findings.every((item) => item.severity !== "block"),
    findings,
  };
}
