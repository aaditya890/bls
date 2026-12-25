import type { MetadataRoute } from "next";
import { live, site } from "../config/site";
import { pages } from "../config/content";

// Lets Android and Chrome install the site and gives search results a named,
// branded icon. The URLs stay relative so previews and the live host both work.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} · Spa in ${site.city}`,
    short_name: site.name,
    description: pages[""].description,
    lang: "en-IN",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    orientation: "portrait",
    categories: ["health", "lifestyle", "wellness"],
    background_color: site.theme === "espresso" ? "#1c1715" : "#fbf5eb",
    theme_color: site.theme === "espresso" ? "#1c1715" : "#fbf5eb",
    prefer_related_applications: false,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/bliss/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/bliss/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/bliss/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: live
      ? [
          { name: pages.services.label, url: "/services" },
          { name: pages.gallery.label, url: "/gallery" },
          { name: pages.contact.label, url: "/contact" },
        ]
      : undefined,
  };
}
