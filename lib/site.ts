import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { base, live, site } from "../config/site";
import { previewMenu, type Treatment } from "../config/content";
import { client } from "./supabase";

export const catalogue = cache(async (): Promise<Treatment[]> => {
  if (!live) return previewMenu;
  const db = client();
  if (!db) return [];
  const { data, error } = await db
    .from("services")
    .select("slug,title,description,minutes,price")
    .eq("published", true)
    .order("title");
  if (error) throw Error("Catalogue unavailable");
  return data;
});

export function meta(
  path: string,
  heading: string,
  description: string,
): Metadata {
  const title = heading + " | " + site.name;
  const url = live ? base + "/" + path : undefined;
  const images = live
    ? [
        {
          url: base + "/bliss/flow.jpg",
          alt: "Massage and body therapies at " + site.name,
        },
      ]
    : undefined;
  return {
    title,
    description,
    robots: { index: live, follow: live },
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      title,
      description,
      siteName: site.name,
      type: "website",
      locale: "en_IN",
      url,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
