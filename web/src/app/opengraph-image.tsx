import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#F7F6F2",
          color: "#141B24",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#153B5E",
              color: "#F7F6F2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 42,
              fontWeight: 800,
            }}
          >
            R
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.02em" }}>
              ReSchool.uk
            </div>
            <div style={{ fontSize: 20, color: "#495566" }}>
              Research &amp; Review England Secondary Schools
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 980 }}>
          <div
            style={{
              fontSize: 56,
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.025em",
              color: "#141B24",
            }}
          >
            Transparent UK Secondary School Data, Rankings &amp; Reviews
          </div>
          <div style={{ fontSize: 26, color: "#495566", lineHeight: 1.4 }}>
            Compare 4,679 England schools &amp; 1,194 Multi-Academy Trusts by URN using official
            DfE GCSE, A-Level, Ofsted Report Cards, Admissions, and Workforce datasets.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {["Parents: Admissions & Ofsted", "Teachers: Pay, PTR & MATs", "100% Official OGL v3.0 Data"].map(
            (badge) => (
              <div
                key={badge}
                style={{
                  background: "#EAF1F8",
                  color: "#153B5E",
                  padding: "10px 20px",
                  borderRadius: 999,
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                {badge}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
