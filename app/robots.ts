import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return live
    ? {
        rules: {
          userAgent: "*",
          allow: "/",
          // The booking endpoints hold no public content. The workspace asks not
          // to be indexed in its own headers, and naming it here would publish
          // its address.
          disallow: "/api/",
        },
        sitemap: base + "/sitemap.xml",
        host: base,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
