# Agent Contract

The Agent Service receives a structured brief and must return a Bloodshot film that passes the CPU verifier.

## Input (Brief)
```json
{
  "job_id": "uuid",
  "product_id": "bottle-001",
  "intent": "Matte black ceramic bottle on wooden table, slow orbit, soft studio lighting",
  "duration_sec": 5,
  "aspect": "16:9",
  "brand_kit": "default-v1",
  "must_have": ["logo", "product"],
  "constraints": {
    "max_loudness_lufs": -14,
    "no_flash": true
  }
}
```

## Output
```json
{
  "blood_source": "...",
  "film_params_schema": { ... },
  "suggested_stills": ["f0", "f30", "f60"],
  "notes": "Used celadon patterns for ceramic material"
}
```

## Required Behavior
1. Load `skills/bloodshot/SKILL.md` and relevant templates.
2. Prefer starting from `celadon` or `copper_relay` patterns.
3. Expose tunable values via `FilmParams`.
4. Emit code that reaches `CLEAN` on the verifier.
5. On verifier failure, consume the structured defects and retry (max 3 attempts).

## Tools the Agent May Call
- `catalog` search
- `verify`
- `still` (for visual feedback)
- Template retrieval
