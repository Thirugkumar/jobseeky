import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JobSeeky",
    short_name: "JobSeeky",
    description: "Track job applications, interviews and daily progress.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6f8",
    theme_color: "#1b64be",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
