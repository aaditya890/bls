import "server-only";
export const name = process.env.BUSINESS_NAME || "Bliss Spa Raipur";
export const phone = /^\+[1-9]\d{7,14}$/.test(process.env.PHONE_E164 || "")
  ? process.env.PHONE_E164
  : "";
export const address = process.env.STREET_ADDRESS;
export const base = process.env.SITE_URL?.replace(/\/$/, "");
export const maintenance = process.env.MAINTENANCE_MODE !== "false";
export const live = Boolean(
  !maintenance &&
  process.env.PUBLISH_SITE === "true" &&
  base?.startsWith("https://") &&
  phone &&
  address,
);
export const pages: Record<string, [string, string]> = {
  "": [
    "Home",
    "Explore spa treatments in Raipur, compare session lengths and plan your visit.",
  ],
  about: [
    "About",
    "A quieter part of your day. Learn how to plan your first visit to our Raipur spa.",
  ],
  services: [
    "Services",
    "Compare treatments, prices and durations before choosing a session in Raipur.",
  ],
  gallery: [
    "Gallery",
    "Explore the spaces at our Raipur spa before your visit.",
  ],
  contact: [
    "Contact",
    "Find us in Raipur and call to check availability or arrange a visit.",
  ],
};
export const samples = [
  {
    slug: "aromatherapy",
    title: "Aromatherapy",
    description:
      "Choose a scent you enjoy for a gentle, unhurried massage. Tell us about fragrance sensitivities before booking.",
    minutes: 60,
    price: null,
  },
  {
    slug: "swedish-massage",
    title: "Swedish massage",
    description:
      "Long, flowing strokes with adjustable pressure. Ask for a lighter touch or more time on your shoulders.",
    minutes: 75,
    price: null,
  },
];
import { client } from "./supabase";
export async function catalogue() {
  const db = client();
  if (!db) return live ? [] : samples;
  const { data, error } = await db
    .from("services")
    .select("slug,title,description,minutes,price")
    .eq("published", true)
    .order("title");
  if (!live && error?.code === "PGRST205") return samples;
  if (error) throw Error("Catalogue unavailable");
  return data as (Omit<(typeof samples)[number], "price"> & {
    price: number | null;
  })[];
}
export function meta(path: string, title: string, description: string) {
  return {
    title: title + " | " + name,
    description,
    robots: { index: live, follow: live },
    ...(live
      ? {
          alternates: { canonical: base + "/" + path },
          openGraph: {
            title,
            description,
            url: base + "/" + path,
            locale: "en_IN",
          },
        }
      : {}),
  };
}
