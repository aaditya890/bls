import "server-only";

function httpsOrigin(input?: string) {
  if (!input || !URL.canParse(input)) return "";
  const url = new URL(input);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    return "";
  return url.origin;
}

const env = process.env;
const phone = /^\+[1-9]\d{7,14}$/.test(env.PHONE_E164 || "")
  ? env.PHONE_E164!
  : "";
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.CONTACT_EMAIL || "")
  ? env.CONTACT_EMAIL!
  : "";
const city = env.CITY?.trim() || "Raipur";
const region = env.REGION?.trim() || "Chhattisgarh";
const street = env.STREET_ADDRESS?.trim() || "";
const location = [city, region].join(", ");
const name = env.BUSINESS_NAME?.trim() || "Bliss Spa";

export const site = {
  name,
  city,
  region,
  location,
  street,
  email,
  address: [street, location].filter(Boolean).join(", "),
  phone,
  phoneLabel: phone.replace(/^(\+91)(\d{5})(\d{5})$/, "$1 $2 $3"),
  whatsapp: phone ? "https://wa.me/" + phone.slice(1) : "",
  tagline: "Relax · Rejuvenate · Revive",
  theme: env.WEB_THEME === "espresso" ? "espresso" : "ivory",
} as const;
export type Business = typeof site;
export const base = httpsOrigin(env.SITE_URL);
export const maintenance = env.MAINTENANCE_MODE !== "false";
export const live = Boolean(
  !maintenance && env.PUBLISH_SITE === "true" && base && phone && street,
);
