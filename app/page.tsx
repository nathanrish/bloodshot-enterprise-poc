import Link from "next/link";
import { BriefForm } from "@/components/BriefForm";

export default function HomePage() {
  return (
    <main className="page">
      <section className="hero">
        <div>
          <p className="kicker">Phase 1–4 working prototype</p>
          <h1>From a brief to a governed film.</h1>
          <p className="lede">
            Submit a structured product brief. The agent writes Bloodshot source and FilmParams,
            the verifier and brand policy fail closed, and you review deterministic stills before
            a farm render. Every step lands in an immutable audit trail.
          </p>
          <p className="footer-note">
            Demo jobs: <Link href="/jobs/job_celadon_demo">celadon cup</Link>
            {" · "}
            <Link href="/jobs/job_bottle_demo">matte bottle</Link>
          </p>
        </div>
        <BriefForm />
      </section>
    </main>
  );
}
