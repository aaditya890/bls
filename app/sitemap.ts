import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
import { pages, spaces, policies, treatmentImage } from "../config/content";
import { catalogue } from "../lib/site";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!live) return [];
  const services = await catalogue();
  return [
    ...Object.keys({ ...pages, ...policies }).map((path) => ({
      url: base + "/" + path,
      images:
        path === "gallery"
          ? spaces.map(({ image }) => base + "/bliss/" + image)
          : undefined,
    })),
    ...services.map(({ slug }) => ({
      url: base + "/services/" + slug,
      images: [base + treatmentImage(slug).src],
    })),
  ];
}
