import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Job Tracker",
    short_name: "Jobs",
    description: "Track job applications, interviews and daily progress.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6f8",
    theme_color: "#1b64be",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
