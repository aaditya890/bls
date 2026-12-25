import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return live
    ? {
        rules: {
          userAgent: "*",
          allow: "/",
          // The workspace and the booking endpoints hold no public content.
          disallow: ["/admin", "/api/"],
        },
        sitemap: base + "/sitemap.xml",
        host: base,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
