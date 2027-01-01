import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});

const serif = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-serif",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Bloodshot Enterprise POC",
  description:
    "Working prototype of a governed, deterministic film pipeline: brief, verify, preview, approve, and audit.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
        <div className="shell">
          <header className="topbar">
            <Link href="/" className="brand">
              <span>Enterprise control plane</span>
              <strong>Bloodshot Studio</strong>
            </Link>
            <nav className="nav">
              <Link href="/">New brief</Link>
              <Link href="/jobs">Jobs</Link>
            </nav>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
