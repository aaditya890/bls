import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { base, live, site } from "../config/site";
import { printedMenu, type Treatment } from "../config/content";
import { client } from "./supabase";

export const catalogue = cache(async (): Promise<Treatment[]> => {
  if (!live || process.env.MENU_SOURCE === "printed") return printedMenu;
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
  title: string,
  description: string,
): Metadata {
  const url = live ? base + "/" + path : undefined;
  const images = live
    ? [
        {
          url: base + "/bliss/flow.jpg",
          width: 1600,
          height: 900,
          alt: `Massage and body therapies at ${site.name}, ${site.city}`,
        },
      ]
    : undefined;
  return {
    title,
    description,
    robots: live
      ? { index: true, follow: true, "max-image-preview": "large" }
      : { index: false, follow: false },
    verification:
      live && !path && process.env.GOOGLE_SITE_VERIFICATION?.trim()
        ? { google: process.env.GOOGLE_SITE_VERIFICATION.trim() }
        : undefined,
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
