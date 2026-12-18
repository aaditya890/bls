import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return live
    ? {
        rules: { userAgent: "*", allow: "/", disallow: "/admin" },
        sitemap: base + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
