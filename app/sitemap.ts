import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
import { pages, spaces } from "../config/content";
import { catalogue } from "../lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!live) return [];
  const services = await catalogue();
  return [
    ...Object.keys(pages).map((path) => ({
      url: base + "/" + path,
      images:
        path === "gallery"
          ? spaces.map(({ image }) => base + "/bliss/" + image)
          : undefined,
    })),
    ...services.map(({ slug }) => ({ url: base + "/services/" + slug })),
  ];
}
