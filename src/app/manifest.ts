import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AgriProfit AI — Smart Selling Intelligence",
    short_name: "AgriProfit",
    description:
      "Deterministic crop selling comparisons, expense transparency, and offline-first selling tools for farmers in Bihar.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F8FAF7",
    theme_color: "#14532D",
    icons: [
      {
        src: "/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
