import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { AppProvider } from "@/components/CompareContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["600", "700"],
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

function resolveMetadataBase(): URL {
  const raw = process.env.APP_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    try {
      return new URL(raw);
    } catch {
      // Fallback below
    }
  }
  return new URL("https://schoollens.co.uk");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "SchoolLens England — Secondary School Review, Comparison & Ranking",
    template: "%s | SchoolLens England",
  },
  description:
    "Compare England state-funded and independent secondary schools by URN using official DfE Attainment 8, A-Level, Admissions, Attendance, Ofsted Report Cards, Workforce, and Financial data.",
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: "SchoolLens England",
    title: "SchoolLens England — Secondary School Review, Comparison & Ranking",
    description:
      "Compare England state-funded and independent secondary schools using official DfE, Ofsted, and ONS open datasets.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${plusJakarta.variable} ${sourceSerif.variable} ${ibmMono.variable}`}
    >
      <body>
        <AppProvider>
          <AppHeader />
          <main className="main-wrap">
            <div className="container">{children}</div>
          </main>
          <footer className="site-footer">
            <div className="container footer-inner">
              <div>
                <strong>SchoolLens England</strong> · Built for parents reviewing admissions and
                teachers evaluating recruitment across England secondary schools.
              </div>
              <nav className="footer-links" aria-label="Legal and methodology">
                <Link href="/methodology">Methodology</Link>
                <span aria-hidden="true">·</span>
                <Link href="/privacy">Privacy Policy</Link>
                <span aria-hidden="true">·</span>
                <Link href="/terms">Terms of Use</Link>
              </nav>
              <div>
                Contains public sector information licensed under the{" "}
                <a
                  href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: "underline" }}
                >
                  Open Government Licence v3.0
                </a>{" "}
                (DfE, Ofsted, ONS).
              </div>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
