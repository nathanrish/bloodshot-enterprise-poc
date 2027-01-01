import Link from "next/link";
import { HomeStage } from "@/components/HomeStage";

export default function HomePage() {
  return (
    <main className="page">
      <HomeStage />
      <p className="footer-note">
        Demo jobs: <Link href="/jobs/job_celadon_demo">celadon cup</Link>
        {" · "}
        <Link href="/jobs/job_bottle_demo">matte bottle</Link>
      </p>
    </main>
  );
}
