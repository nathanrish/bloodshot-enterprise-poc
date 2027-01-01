import type { AgentOutput, Brief, FilmParams, VerifierDefect, VerifierReport } from "./types";
import { PARAM_LIMITS } from "./types";

function defect(frame: string, rule: string, detail: string): VerifierDefect {
  return { frame, rule, detail };
}

export function verifyFilm(
  brief: Brief,
  agent: AgentOutput,
  params: FilmParams,
): VerifierReport {
  const started = Date.now();
  const defects: VerifierDefect[] = [];
  const frames = Math.max(1, Math.round(brief.duration_sec * 60));

  if (!agent.blood_source.includes("namespace bloodshot.")) {
    defects.push(defect("compile", "Namespace", "Film source is missing a bloodshot namespace."));
  }
  if (!agent.blood_source.includes("bloodshot.FilmParams")) {
    defects.push(defect("compile", "FilmParams", "Tunable look values must be exposed through FilmParams."));
  }
  if (!agent.blood_source.includes("controls(")) {
    defects.push(defect("compile", "Controls", "Film is missing a controls() binder."));
  }
  if (brief.duration_sec <= 0 || brief.duration_sec > 15) {
    defects.push(defect("f0", "Duration", "Duration must be between 0 and 15 seconds for this prototype."));
  }
  if (!["16:9", "9:16", "1:1"].includes(brief.aspect)) {
    defects.push(defect("f0", "Aspect", `Unsupported aspect ${brief.aspect}.`));
  }

  (Object.keys(PARAM_LIMITS) as (keyof FilmParams)[]).forEach((name) => {
    const spec = PARAM_LIMITS[name];
    const value = params[name];
    if (!Number.isFinite(value) || value < spec.min || value > spec.max) {
      defects.push(
        defect(
          "f0",
          "ParamRange",
          `${name}=${value} is outside ${spec.min}..${spec.max}.`,
        ),
      );
    }
  });

  if (params.orbit_deg > 36 && brief.duration_sec < 3) {
    defects.push(
      defect("f12", "Jump", "Orbit travel is too fast for a short duration; the camera would jump."),
    );
  }
  if (params.key_intensity > 2.1 && params.exposure > 1.8) {
    defects.push(
      defect("f0", "Clip", "Key intensity and exposure together clip the display transform."),
    );
  }
  if (brief.constraints.no_flash && params.key_intensity > 2.2) {
    defects.push(defect("f8", "Flash", "Key intensity can strobe above the flash-safety gate."));
  }

  return {
    clean: defects.length === 0,
    frames,
    elapsed_ms: Math.max(1, Date.now() - started),
    findings: defects.length === 0 ? ["CLEAN"] : defects.map((item) => item.rule),
    defects,
    first_defect: defects[0] ?? null,
  };
}
