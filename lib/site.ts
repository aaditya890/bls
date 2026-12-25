import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Metadata } from "next";
import { base, live, site, googleProfile, businessDetails } from "../config/site";
import {
  printedMenu,
  type Treatment,
  guestReviews,
  type GuestQuote,
} from "../config/content";
import { client } from "./supabase";

// Only public, published menu data can be shared across requests.
export async function readServices(): Promise<Treatment[]> {
  const db = client();
  if (!db)
    return !live || process.env.MENU_SOURCE === "printed" ? printedMenu : [];
  const { data, error } = await db
    .from("services")
    .select(
      "slug,title,description,category,minutes,price,extended_minutes,extended_price",
    )
    .eq("published", true)
    .order("display_order")
    .order("title")
    .abortSignal(AbortSignal.timeout(5000));
  if (error) throw Error("Catalogue unavailable");
  return data.map(({ extended_minutes, extended_price, ...item }) => ({
    ...item,
    category: item.category ?? undefined,
    extended:
      extended_minutes == null
        ? undefined
        : {
            minutes: extended_minutes,
            price: extended_price,
          },
  }));
}

const menu = unstable_cache(
  readServices,
  ["published-services-v1", process.env.SUPABASE_URL || "offline"],
  { revalidate: 60, tags: ["spa-services"] },
);
export const catalogue = cache(async () =>
  process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
    ? menu()
    : readServices(),
);

// Shared across public pages only. Management queries always use the caller's session.
const publicContent = unstable_cache(
  async () => {
    const db = client();
    if (!db) return null;
    const { data, error } = await db
      .rpc("published_content")
      .abortSignal(AbortSignal.timeout(3500));
    if (error) {
      if (error.code === "PGRST202") return null;
      throw Error("Website details unavailable");
    }
    return data as {
      phone: string | null;
      email: string | null;
      street: string | null;
      announcement: string | null;
      reviews: GuestQuote[];
    } | null;
  },
  ["published-content-v1", process.env.SUPABASE_URL || "offline"],
  { revalidate: 60, tags: ["spa-content"] },
);

export const website = cache(async () => {
  const data = process.env.SUPABASE_URL
    ? await publicContent().catch(() => null)
    : null;
  return {
    site: businessDetails(
      data?.phone || site.phone,
      data?.email || site.email,
      data?.street || site.street,
    ),
    announcement: data?.announcement,
    reviews: data?.reviews ?? guestReviews,
  };
});

export function meta(
  path: string,
  title: string,
  description: string,
  photo?: string,
): Metadata {
  const url = live ? base + "/" + path : undefined;
  const image = photo
    ? { url: base + photo, alt: title }
    : {
        url: base + "/bliss/flow.jpg",
        width: 1600,
        height: 900,
        alt: `Massage and body therapies at ${site.name}, ${site.city}`,
      };
  const images = live ? [image] : undefined;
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
    // Read by local directories and map crawlers that do not parse JSON-LD.
    other: live
      ? {
          "geo.region": "IN-CT",
          "geo.placename": `${site.neighbourhood}, ${site.city}`,
          "geo.position": `${googleProfile.latitude};${googleProfile.longitude}`,
          ICBM: `${googleProfile.latitude}, ${googleProfile.longitude}`,
        }
      : undefined,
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
