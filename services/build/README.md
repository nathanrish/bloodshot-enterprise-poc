# Build & Verify Service

Implemented in `lib/verify.ts` and `lib/renderer.ts`.

Checks film source structure, `FilmParams` ranges, duration, aspect, and flash constraints. Returns a structured verifier report. Key stills are rendered from the same parameters the farm hashes.
