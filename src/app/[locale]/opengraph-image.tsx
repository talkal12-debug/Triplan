import { ImageResponse } from "next/og";

/** The default link preview: the app's mark and name, no other text. Pages with a photo of their own override it. */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "TripZazu";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 56,
          background: "#fbf9f5",
        }}
      >
        <svg width="280" height="280" viewBox="0 0 512 512">
          <rect width="512" height="512" rx="112" fill="#2a8fa3" />
          <circle cx="256" cy="256" r="150" fill="none" stroke="#fbf9f5" strokeWidth="28" />
          <polygon points="256,120 296,256 256,392 216,256" fill="#f4a25a" />
          <polygon points="256,120 296,256 216,256" fill="#fbf9f5" />
          <circle cx="256" cy="256" r="22" fill="#2a8fa3" />
        </svg>
        <div style={{ fontSize: 132, fontWeight: 700, color: "#1f6f80", letterSpacing: -2 }}>TripZazu</div>
      </div>
    ),
    size,
  );
}
