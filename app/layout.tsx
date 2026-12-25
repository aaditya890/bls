import type { Metadata } from "next";
import { site } from "../config/site";
import "./globals.css";

// Page-level metadata overrides the title and description. These defaults give
// the icons, the manifest and the installed app name a single home. No
// metadataBase: the public pages already build absolute URLs, and setting one
// makes Next drop the trailing slash from the home page's canonical.
export const metadata: Metadata = {
  title: `${site.name} | Spa in ${site.city}`,
  description: `${site.name}, ${site.neighbourhood}, ${site.city}.`,
  applicationName: site.name,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: site.name, statusBarStyle: "default" },
};

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
