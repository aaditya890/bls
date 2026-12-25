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
function publicEmail(input?: string) {
  const value = input?.trim() || "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : "";
}
const email = publicEmail(env.CONTACT_EMAIL);
const city = env.CITY?.trim() || "Raipur";
const region = env.REGION?.trim() || "Chhattisgarh";
// Keep publishing gated on an explicitly configured address.
const configuredStreet = env.STREET_ADDRESS?.trim();
// Spelled as the Google Business Profile spells it. Local search matches
// the name, street and phone across the site, the listing and directories.
const neighbourhood = "Mahoba Bazar";
const street =
  configuredStreet ||
  `4th Floor, Shriram Tower, Opposite Urban Biryani, Kabir Nagar Road, ${neighbourhood}`;

export const googleProfile = {
  url: "https://share.google/JT42kUZyvNt6HPu3q",
  map: "https://www.google.com/maps/place/Bliss+Spa+-+Spa+in+Raipur+%7C+Spa+in+Mahoba+Bazar/data=!4m2!3m1!1s0x3a28dfbabe74ef73:0x9be8809b63c6f342",
  embed:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3718.2267513056654!2d81.5881979!3d21.262490099999997!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a28dfbabe74ef73%3A0x9be8809b63c6f342!2sBliss%20Spa%20-%20Spa%20in%20Raipur%20%7C%20Spa%20in%20Mahoba%20Bazar!5e0!3m2!1sen!2sin!4v1797531008741!5m2!1sen!2sin",
  opens: "11:00",
  closes: "22:00",
  hours: "Open daily, 11 AM – 10 PM",
  latitude: 21.2624901,
  longitude: 81.5881979,
  postalCode: "492099",
  // Snapshot from the supplied Google Maps listing, 19 December 2026.
  score: 4.7,
  reviewCount: 26,
} as const;
const location = [city, region].join(", ");
const name = env.BUSINESS_NAME?.trim() || "Bliss Spa";

export function businessDetails(phone: string, email: string, street: string) {
  const whatsapp = phone ? "https://wa.me/" + phone.slice(1) : "";
  return {
    name,
    city,
    region,
    location,
    street,
    neighbourhood,
    email,
    address: [street, location].filter(Boolean).join(", "),
    phone,
    phoneLabel: phone.replace(/^(\+91)(\d{5})(\d{5})$/, "$1 $2 $3"),
    whatsapp,
    bookingHref:
      (whatsapp ? whatsapp + "?text=" : "mailto:" + email + "?body=") +
      encodeURIComponent(
        "Hello " +
          name +
          ", I’d like to book a spa session. What times are available?",
      ),
    tagline: "Relax · Rejuvenate · Revive",
    theme: env.WEB_THEME === "espresso" ? "espresso" : "ivory",
  } as const;
}
export const site = businessDetails(phone, email, street);
export type Business = typeof site;
export const base = httpsOrigin(env.SITE_URL);
export const maintenance = env.MAINTENANCE_MODE === "true";
export const live = Boolean(
  !maintenance &&
  env.PUBLISH_SITE === "true" &&
  base &&
  phone &&
  configuredStreet,
);
