import { base, live } from "../lib/site";
export default function robots() {
  return live
    ? {
        rules: { userAgent: "*", allow: "/", disallow: "/admin" },
        sitemap: base + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
