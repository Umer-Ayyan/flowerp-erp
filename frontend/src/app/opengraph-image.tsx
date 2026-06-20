import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "FlowERP - Pakistan Cloud ERP Software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          background: "#0a0a0f",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "sans-serif",
        }}
      >
        {/* Purple glow */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            marginLeft: "-400px",
            width: "800px",
            height: "400px",
            background: "radial-gradient(ellipse, rgba(124,58,237,0.3) 0%, transparent 70%)",
          }}
        />

        {/* Logo row */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "28px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #7c3aed, #f97316)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ color: "white", fontSize: "34px", fontWeight: "900" }}>F</span>
          </div>
          <span style={{ color: "white", fontSize: "42px", fontWeight: "800" }}>FlowERP</span>
        </div>

        {/* Main headline */}
        <div
          style={{
            fontSize: "60px",
            fontWeight: "900",
            color: "white",
            textAlign: "center",
            lineHeight: 1.1,
            marginBottom: "18px",
            maxWidth: "900px",
          }}
        >
          Pakistan&apos;s Cloud ERP{" "}
          <span style={{ color: "#a78bfa" }}>Software</span>
        </div>

        <div style={{ fontSize: "26px", color: "#9ca3af", marginBottom: "44px" }}>
          18 Industry Presets · PKR Pricing · 14-Day Free Trial
        </div>

        {/* Industry pills */}
        <div style={{ display: "flex", gap: "12px" }}>
          {["Textile", "Indenting", "Freight", "Pharma", "Restaurant", "Trading"].map((label) => (
            <div
              key={label}
              style={{
                background: "rgba(124,58,237,0.18)",
                border: "1px solid rgba(124,58,237,0.45)",
                borderRadius: "999px",
                padding: "8px 22px",
                color: "#c4b5fd",
                fontSize: "17px",
                fontWeight: "600",
              }}
            >
              {label}
            </div>
          ))}
        </div>

        {/* URL */}
        <div
          style={{
            position: "absolute",
            bottom: "28px",
            color: "#374151",
            fontSize: "18px",
          }}
        >
          flowerp.suvora.tech
        </div>
      </div>
    ),
    { ...size }
  );
}
