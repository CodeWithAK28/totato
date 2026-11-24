import { ImageResponse } from "next/og";

/** Home-screen icon for iPhones/iPads (they round the corners themselves). */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#b9532e",
        }}
      >
        <svg width="112" height="112" viewBox="0 0 24 24">
          <path
            fill="#ffffff"
            d="M12 3v10.55A3.96 3.96 0 0 0 10 13c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6Z"
          />
        </svg>
      </div>
    ),
    size,
  );
}
