import type { Metadata } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { AppProvider } from "@/components/CompareContext";
import { getSiteUrl, SITE_DOMAIN, SITE_NAME } from "@/lib/site";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "600", "700"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["700"],
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    template: "%s | ReSchool",
  },
  description:
    "Every official record on every secondary school in England—decoded for parents, students, and teachers. Compare 4,679 schools and 1,194 Multi-Academy Trusts by 6-digit URN using verified DfE, Ofsted, and workforce data.",
  keywords: [
    "UK secondary school comparison",
    "England secondary school rankings",
    "Ofsted report cards",
    "GCSE Attainment 8",
    "Progress 8",
    "Multi-Academy Trust comparison",
    "school catchment postcode search",
    "teacher recruitment school data",
    "ReSchool UK",
  ],
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/updates/feed.xml",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: siteUrl,
    siteName: SITE_NAME,
    title: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    description:
      "Every official record on every secondary school in England—decoded for families, students, and educators across 4,679 schools and 1,194 Multi-Academy Trusts.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    description:
      "Every official record on every secondary school in England—decoded for families, students, and educators.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: siteUrl,
        logo: `${siteUrl}/icon.svg`,
        email: "hello@reschool.uk",
        description:
          "Independent UK education data platform helping parents choose secondary schools and teachers research employers across England.",
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: `${SITE_NAME} (${SITE_DOMAIN})`,
        publisher: { "@id": `${siteUrl}/#organization` },
        inLanguage: "en-GB",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${siteUrl}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html
      lang="en-GB"
      className={`${plusJakarta.variable} ${sourceSerif.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <AppProvider>
          <AppHeader />
          <main className="main-wrap">
            <div className="container">{children}</div>
          </main>
          <footer className="site-footer">
            <div className="container footer-inner">
              <div>
                <strong>ReSchool</strong> (<span className="mono">reschool.uk</span>) · Independent
                secondary school intelligence for parents, students, teachers, and school leaders
                across England.
              </div>
              <nav className="footer-links" aria-label="Site and legal links">
                <Link href="/compare">Compare Schools Side-by-Side</Link>
                <span aria-hidden="true">·</span>
                <Link href="/trusts">Browse MAT Directory</Link>
                <span aria-hidden="true">·</span>
                <Link href="/updates">Latest School Releases</Link>
                <span aria-hidden="true">·</span>
                <Link href="/methodology">Ranking Methodology &amp; Data Freshness Audit Log</Link>
                <span aria-hidden="true">·</span>
                <Link href="/about">About Us</Link>
                <span aria-hidden="true">·</span>
                <Link href="/contact">Contact Us</Link>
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
                from the Department for Education and Ofsted.
              </div>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
