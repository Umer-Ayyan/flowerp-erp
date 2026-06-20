import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "FlowERP — Pakistan's #1 Cloud ERP Software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          background: "linear-gradient(135deg, #0a0a0f 0%, #0f0a1f 50%, #0a0a0f 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background glow */}
        <div
          style={{
            position: "absolute",
            top: "-100px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "800px",
            height: "600px",
            background: "radial-gradient(ellipse, rgba(124,58,237,0.25) 0%, transparent 70%)",
          }}
        />

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "32px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "linear-gradient(135deg, #7c3aed, #f97316)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ color: "white", fontSize: "32px", fontWeight: "900" }}>F</span>
          </div>
          <span style={{ color: "white", fontSize: "40px", fontWeight: "800", letterSpacing: "-1px" }}>
            FlowERP
          </span>
        </div>

        {/* Tagline */}
        <div
          style={{
            fontSize: "58px",
            fontWeight: "900",
            color: "white",
            textAlign: "center",
            lineHeight: 1.1,
            letterSpacing: "-2px",
            marginBottom: "20px",
            maxWidth: "900px",
          }}
        >
          Pakistan&apos;s #1{" "}
          <span style={{ color: "#a78bfa" }}>Cloud ERP</span>
        </div>

        <div
          style={{
            fontSize: "26px",
            color: "#9ca3af",
            textAlign: "center",
            marginBottom: "48px",
            maxWidth: "700px",
          }}
        >
          18 Industry Presets · PKR Pricing · 14-Day Free Trial
        </div>

        {/* Pills */}
        <div style={{ display: "flex", gap: "12px" }}>
          {["Textile", "Indenting", "Freight", "Pharma", "Restaurant", "Trading"].map((label) => (
            <div
              key={label}
              style={{
                background: "rgba(124,58,237,0.15)",
                border: "1px solid rgba(124,58,237,0.4)",
                borderRadius: "100px",
                padding: "8px 20px",
                color: "#c4b5fd",
                fontSize: "16px",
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
            bottom: "32px",
            color: "#4b5563",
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
