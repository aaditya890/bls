import type { MetadataRoute } from "next";
import { base, live } from "../config/site";
import { pages, spaces, policies, treatmentImage } from "../config/content";
import { catalogue } from "../lib/site";

export const revalidate = 60;

// Dated from the build rather than the current time. Search engines drop a
// lastmod that moves on every fetch or every server start, and the pages only
// change when the site is published again. next.config.mjs sets the date.
const deployed = process.env.BUILD_DATE;

type Hint = {
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
};
const hints: Record<string, Hint> = {
  "": { changeFrequency: "weekly", priority: 1 },
  services: { changeFrequency: "weekly", priority: 0.9 },
  contact: { changeFrequency: "monthly", priority: 0.8 },
  gallery: { changeFrequency: "monthly", priority: 0.7 },
  about: { changeFrequency: "monthly", priority: 0.6 },
};
const policyHint: Hint = { changeFrequency: "yearly", priority: 0.3 };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!live) return [];
  const services = await catalogue();
  return [
    ...Object.keys({ ...pages, ...policies }).map((path) => ({
      url: base + "/" + path,
      lastModified: deployed,
      ...(hints[path] ?? policyHint),
      images:
        path === "gallery"
          ? spaces.map(({ image }) => base + "/bliss/" + image)
          : undefined,
    })),
    ...services.map(({ slug }) => ({
      url: base + "/services/" + slug,
      lastModified: deployed,
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [base + treatmentImage(slug).src],
    })),
  ];
}
