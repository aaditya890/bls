import { site } from "./site";

type PageInfo = { label: string; title: string; description: string };
export const pages: Record<string, PageInfo> = {
  "": {
    label: "Home",
    title: `${site.name} in ${site.city} | Body Massage & Spa Packages`,
    description: `Compare massage prices and spa packages at ${site.name} in ${site.neighbourhood}, ${site.city}. Request a time for Swedish, deep tissue or couple massage.`,
  },
  about: {
    label: "About",
    title: `About ${site.name} in ${site.city} | Your First Visit`,
    description: `Plan a massage at ${site.name} in ${site.city}. Learn how to choose your treatment, discuss pressure with your therapist and prepare for your appointment.`,
  },
  services: {
    label: "Services",
    title: `Massage Prices & Spa Packages in ${site.city} | ${site.name}`,
    description: `Compare body massage prices in ${site.city} at ${site.name}. Explore Swedish, deep tissue and Ayurvedic massage, hot stone therapy and spa packages.`,
  },
  gallery: {
    label: "Gallery",
    title: `Spa Rooms in ${site.city} | ${site.name} Gallery`,
    description: `Take a look inside ${site.name} in ${site.neighbourhood}, ${site.city}. See our reception, Buddha corner, wood-panelled treatment room and shower area before your visit.`,
  },
  contact: {
    label: "Contact",
    title: `Contact ${site.name} | ${site.neighbourhood}, ${site.city}`,
    description: `Find ${site.name} on Kabir Nagar Road in ${site.neighbourhood}, ${site.city}. Get directions, check opening hours or call to book a massage.`,
  },
};

export const policies: Record<string, PageInfo> = {
  privacy: {
    label: "Privacy policy",
    title: "Privacy policy | " + site.name + " " + site.city,
    description:
      "How " +
      site.name +
      " handles your contact details, appointment requests and website preferences, and how to contact the team about your data.",
  },
  terms: {
    label: "Terms & conditions",
    title: "Booking terms & conditions | " + site.name + " " + site.city,
    description:
      "Read the booking terms for " +
      site.name +
      " in " +
      site.city +
      ", including appointment confirmation, arrival times, pricing and unused sessions.",
  },
};

export const spaces = [
  {
    image: "gallery/reception.webp",
    alt: "The marble reception desk under a brass pendant light at Bliss Spa",
    wide: true,
  },
  {
    image: "gallery/hallway.webp",
    alt: "Plants and a tree mural along the passage to the treatment rooms",
    wide: false,
  },
  {
    image: "gallery/wood-suite.webp",
    alt: "A towel-covered massage bed beside an illuminated oval mirror",
    wide: false,
  },
  {
    image: "gallery/treatment-room.webp",
    alt: "A private treatment room with wood panelling and a blue cushion",
    wide: false,
  },
  {
    image: "gallery/brass-lights.webp",
    alt: "Five golden pendant lights above the reception desk",
    wide: true,
  },
  {
    image: "gallery/shower.webp",
    alt: "Chrome showerhead beside cream and wood-grain tiles",
    wide: false,
  },
  {
    image: "gallery/wall-art.webp",
    alt: "Gold wall sculpture with a blue mountain motif in reception",
    wide: false,
  },
  {
    image: "gallery/green-room.webp",
    alt: "The green treatment room with a recessed shelf and backlit mirror",
    wide: true,
  },
  {
    image: "gallery/mirror.webp",
    alt: "An oval mirror and a shelf of spa products beside the massage bed",
    wide: false,
  },
  {
    image: "gallery/flowers.webp",
    alt: "White, pink and red flowers on the marble counter",
    wide: true,
  },
  {
    image: "gallery/bamboo.webp",
    alt: "Bamboo stems in a glass bowl on the marble counter",
    wide: false,
  },
  {
    image: "gallery/buddha-corner.webp",
    alt: "Seated Buddha between two flowering plants",
    wide: false,
  },
  {
    image: "gallery/massage-table.webp",
    alt: "A massage table and its reflection in a round mirror",
    wide: true,
  },
  {
    image: "gallery/shower-tiles.webp",
    alt: "Brass-toned swirls in the tiled shower wall",
    wide: false,
  },
  {
    image: "gallery/bliss-sign.webp",
    alt: "The backlit Bliss Spa sign on the timber wall",
    wide: false,
  },
] as const;

export type Session = { minutes: number; price: number | null };
export type Treatment = Session & {
  slug: string;
  title: string;
  description: string;
  extended?: Session;
  // Set on a prepaid package. The site and the panel then show this number
  // and never the minutes, which the booking functions still need.
  sessions?: number;
  category?: "Body massage" | "Special therapies" | "Packages";
};

// Prices and session lengths from the printed Bliss Spa menu.
function massage(
  slug: string,
  title: string,
  price: number,
  longPrice: number,
  description: string,
): Treatment {
  return {
    slug,
    title,
    description,
    category: "Body massage",
    minutes: 60,
    price,
    extended: { minutes: 90, price: longPrice },
  };
}

function special(
  slug: string,
  title: string,
  minutes: number,
  price: number,
  description: string,
): Treatment {
  return {
    slug,
    title,
    description,
    minutes,
    price,
    category: "Special therapies",
  };
}

export const printedMenu: Treatment[] = [
  massage(
    "swedish-massage",
    "Swedish massage",
    1499,
    1999,
    "Long, flowing strokes with adjustable pressure. Ask for a lighter touch or more time on your shoulders.",
  ),
  massage(
    "deep-tissue-massage",
    "Deep tissue therapy",
    1599,
    2199,
    "Slow, focused pressure on the areas you choose with your therapist.",
  ),
  massage(
    "aromatherapy",
    "Aromatherapy massage",
    1599,
    2199,
    "Choose a scent you enjoy for a gentle, unhurried massage. Tell us about fragrance sensitivities before booking.",
  ),
  massage(
    "relaxation-massage",
    "Relaxation massage",
    1399,
    1899,
    "A gentle massage with light pressure and a slow, even rhythm.",
  ),
  massage(
    "ayurvedic-massage",
    "Ayurvedic massage",
    1499,
    1999,
    "An oil massage inspired by traditional Ayurvedic techniques. Ask which oils are available.",
  ),
  massage(
    "potli-massage",
    "Potli massage",
    1699,
    2399,
    "Your therapist presses warm cloth bundles filled with herbs along your muscles, pausing where you prefer more warmth.",
  ),
  massage(
    "balinese-massage",
    "Balinese massage",
    1699,
    2399,
    "A combination of flowing massage strokes and gentle stretches.",
  ),
  massage(
    "thai-massage",
    "Thai massage",
    1699,
    2399,
    "Guided stretches alternate with rhythmic pressure. Let your therapist know how far you feel comfortable stretching.",
  ),
  special(
    "hot-stone-therapy",
    "Hot stone therapy",
    90,
    2499,
    "Smooth, warmed stones bring gentle heat to a slow massage. Tell your therapist what temperature feels comfortable.",
  ),
  special(
    "chocolate-massage",
    "Chocolate massage",
    90,
    2499,
    "A cocoa-scented massage with slow, sweeping strokes. Ask about the ingredients if you have any sensitivities.",
  ),
  special(
    "couple-massage",
    "Couple massage",
    60,
    2999,
    "Enjoy a massage together, each with your own pressure preferences.",
  ),
  special(
    "four-hand-massage",
    "Four hand massage",
    60,
    2999,
    "Two therapists work together in a coordinated rhythm throughout your massage.",
  ),
  special(
    "body-polishing",
    "Body polishing",
    60,
    1999,
    "A full-body exfoliating treatment with a gentle polishing motion.",
  ),
  special(
    "detox-therapy",
    "Detox therapy",
    90,
    2499,
    "Ask the team about the steps and products included in this 90-minute session.",
  ),
  {
    slug: "bliss-relax-package",
    title: "Bliss Relax Package",
    category: "Packages",
    minutes: 90,
    price: 2199,
    description: "Massage + Steam",
  },
  {
    slug: "bliss-rejuvenate-package",
    title: "Bliss Rejuvenate Package",
    category: "Packages",
    minutes: 120,
    price: 2999,
    description: "Massage + Scrub + Steam",
  },
  {
    slug: "bliss-ultimate-package",
    title: "Bliss Ultimate Package",
    category: "Packages",
    minutes: 150,
    price: 3999,
    description: "Massage + Scrub + Steam + Facial",
  },
  {
    slug: "silver-package",
    title: "Silver Package",
    category: "Packages",
    minutes: 60,
    sessions: 4,
    price: 6999,
    description: "4 therapy sessions to begin a regular spa routine.",
  },
  {
    slug: "gold-package",
    title: "Gold Package",
    category: "Packages",
    minutes: 60,
    sessions: 8,
    price: 9999,
    description:
      "8 therapy sessions, so your next visit is already taken care of.",
  },
  {
    slug: "platinum-package",
    title: "Platinum Package",
    category: "Packages",
    minutes: 60,
    sessions: 13,
    price: 14999,
    description: "13 therapy sessions for guests who make time to unwind.",
  },
  {
    slug: "diamond-package",
    title: "Diamond Package",
    category: "Packages",
    minutes: 60,
    sessions: 30,
    price: 34999,
    description: "30 therapy sessions for guests who love coming back.",
  },
];

export const categoryFor = (item: Treatment) =>
  item.category ??
  printedMenu.find((t) => t.slug === item.slug)?.category ??
  "Treatments";

const portraits = [
  { slug: "swedish-massage", src: "massage.webp", position: "31%" },
  { slug: "potli-massage", src: "potli.webp", position: "50% 48%" },
  { slug: "hot-stone-therapy", src: "ritual.webp", position: "84%" },
  { slug: "chocolate-massage", src: "chocolate.webp", position: "50% 42%" },
];

const morePortraits = [
  { slug: "deep-tissue-massage", src: "deep-tissue.webp", position: "50%" },
  { slug: "aromatherapy", src: "aromatherapy.webp", position: "50%" },
  { slug: "relaxation-massage", src: "relaxation.webp", position: "50%" },
  { slug: "ayurvedic-massage", src: "ayurvedic.webp", position: "50%" },
  { slug: "balinese-massage", src: "balinese.webp", position: "50%" },
  { slug: "thai-massage", src: "thai.webp", position: "50%" },
  { slug: "couple-massage", src: "couple.webp", position: "50%" },
  { slug: "four-hand-massage", src: "four-hand.webp", position: "50%" },
  { slug: "body-polishing", src: "polishing.webp", position: "50%" },
  { slug: "detox-therapy", src: "detox.webp", position: "50%" },
];

const packages = [
  { slug: "bliss-relax-package", src: "relax.webp" },
  { slug: "bliss-rejuvenate-package", src: "rejuvenate.webp" },
  { slug: "bliss-ultimate-package", src: "ultimate-facial.webp" },
  { slug: "silver-package", src: "difference-linen.webp", position: "88%" },
  { slug: "gold-package", src: "difference-oils.webp", position: "84%" },
  {
    slug: "platinum-package",
    src: "difference-ambience.webp",
    position: "92%",
  },
  { slug: "diamond-package", src: "visit-lotus.webp", position: "94%" },
];

const menuImages = [...portraits, ...morePortraits, ...packages];

// Wide pictures for links shared on WhatsApp and social media, made by
// scripts/share-images.mjs. A treatment added later shares its own photo.
export function shareImage(slug: string) {
  return menuImages.some((item) => item.slug === slug)
    ? "/bliss/share/" + slug + ".jpg"
    : undefined;
}

export function treatmentImage(slug: string) {
  const photo = menuImages.find((item) => item.slug === slug);
  return {
    src: "/bliss/" + (photo?.src ?? "difference-linen.webp"),
    position: photo && "position" in photo ? String(photo.position) : "50%",
  };
}

function showcase<T extends { slug: string }>(
  items: Treatment[],
  photos: T[],
  maintenance: boolean,
) {
  return photos.flatMap((photo) => {
    const item = items.find(({ slug }) => slug === photo.slug);
    if (!item) return [];
    const { title, description, minutes, price, extended, sessions } = item;
    return [
      {
        ...photo,
        title,
        description,
        sessions,
        booking: maintenance
          ? null
          : { slug: item.slug, title, minutes, price, extended, sessions },
      },
    ];
  });
}

export function homeMenu(items: Treatment[], maintenance: boolean) {
  return {
    treatments: showcase(items, [...portraits, ...morePortraits], false),
    bundles: showcase(items, packages, maintenance),
  };
}
export type FeaturedTherapy = ReturnType<typeof homeMenu>["treatments"][number];
export type SpaPackage = ReturnType<typeof homeMenu>["bundles"][number];

// Booking notes from the printed Bliss Spa charge list.
export const visitQuestions = [
  [
    "Do I need an appointment?",
    "We recommend booking ahead. Call or WhatsApp us with your preferred massage, date and time so we can confirm your slot.",
  ],
  [
    "How early should I arrive?",
    "Please arrive 10 minutes before your appointment so you have time to settle in.",
  ],
  [
    "How long is a session?",
    "Allow 60 or 90 minutes for a massage. A spa package for one visit takes 90 to 150 minutes, depending on the treatments you choose.",
  ],
  [
    "Are taxes included in the price?",
    "Yes. All prices on our spa menu include taxes.",
  ],
  [
    "Can I get a refund for an unused session?",
    "We don’t offer refunds for unused sessions.",
  ],
] as const;

// Selected excerpts from the supplied Google Business Profile and screenshots.
// Preserve the guests' original language and spelling.
export const guestReviews = [
  {
    name: "Kumar Nk",
    stars: 5,
    text: "The therapist was very skilled, and I felt refreshed and stress-free after the session.",
  },
  {
    name: "Altaf Raza",
    stars: 5,
    text: "Staff ka behaviour bahut friendly tha aur room bhi excellent thi.",
  },
  { name: "Rahul Yadav", stars: 5, text: "Very good therapy" },
  {
    name: "Shabnam Nisha",
    stars: 5,
    text: "Visiting kijiye perfect bliss spa h body relaxation ke liye",
  },
  { name: "Jay Sahu", stars: 5, text: "Hygienic room" },
  {
    name: "dk yadav",
    stars: 5,
    text: "The Bliss service was excellent, very relaxing and refreshing.",
  },
  { name: "Anil Bisla", stars: 5, text: "Bahot acchi therepy h tnk uh" },
  { name: "Basirul Khan", stars: 5, text: "Very good massage" },
  {
    name: "Sunny Agrwala",
    stars: 5,
    text: "Go to bliss spa and apni body ko aaram dijiye!",
  },
  { name: "Ram Prakash", stars: 5, text: "Best spa" },
  {
    name: "Daitya Og",
    stars: 4,
    text: "Great experience and i found one of the most excellent in there work to do",
  },
  { name: "rizwan khan", stars: 5, text: "Best spa in body relaxation😍😍" },
  { name: "Pranay Sahu", stars: 5, text: "स्पेशल रूम फुल फैसिलिटी" },
] as const;
export type GuestQuote = { name: string; stars: number; text: string };
