import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: {
    default: "SchoolLens England — Secondary School Review, Comparison & Ranking",
    template: "%s | SchoolLens England",
  },
  description:
    "Compare England state-funded and independent secondary schools by URN using official DfE Attainment 8, A-Level, Admissions, Attendance, Ofsted Report Cards, Workforce, and Financial data.",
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
