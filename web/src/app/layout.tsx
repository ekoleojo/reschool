import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { AppProvider } from "@/components/CompareContext";
import { getSiteUrl, SITE_DOMAIN, SITE_NAME } from "@/lib/site";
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

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    template: "%s | ReSchool",
  },
  description:
    "Compare England state-funded and independent secondary schools by URN using official DfE GCSE Attainment 8, A-Level, Admissions, Attendance, Ofsted Report Cards, Workforce, and Multi-Academy Trust data.",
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
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: siteUrl,
    siteName: SITE_NAME,
    title: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    description:
      "Compare 4,679 England secondary schools and 1,194 Multi-Academy Trusts using official DfE, Ofsted, and ONS open datasets.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ReSchool (reschool.uk) — Research & Review England Secondary Schools",
    description:
      "Transparent UK secondary school data, rankings, Ofsted Report Cards, and teacher workforce insights across England.",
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
      className={`${plusJakarta.variable} ${sourceSerif.variable} ${ibmMono.variable}`}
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
                <strong>ReSchool</strong> (<span className="mono">reschool.uk</span>) · Research
                &amp; review England secondary schools for parents and teachers.
              </div>
              <nav className="footer-links" aria-label="Site and legal links">
                <Link href="/about">About Us</Link>
                <span aria-hidden="true">·</span>
                <Link href="/contact">Contact Us</Link>
                <span aria-hidden="true">·</span>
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
                from the Department for Education and Ofsted.
              </div>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
