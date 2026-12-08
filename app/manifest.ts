import type { MetadataRoute } from "next";
import { THEME_COLOR } from "./theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Divina",
    short_name: "Divina",
    description: "A quiet space for lectio divina.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
