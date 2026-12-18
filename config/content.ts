import { site } from "./site";

type PageInfo = { label: string; title: string; description: string };
export const pages: Record<string, PageInfo> = {
  "": {
    label: "Home",
    title: `${site.name} in ${site.city} | Body Massage & Spa Packages`,
    description: `Visit ${site.name} ${site.city} in ${site.neighbourhood} for Swedish, deep tissue or couple massage. Compare prices and book your spa session on WhatsApp.`,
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
    description: `Take a look inside ${site.name} in ${site.neighbourhood}, ${site.city}. See the reception, the wood suite and the green massage room before your visit.`,
  },
  contact: {
    label: "Contact",
    title: `Contact ${site.name} | ${site.neighbourhood}, ${site.city}`,
    description: `Find ${site.name} on Kabir Nagar Road in ${site.neighbourhood}, ${site.city}. Get directions, check opening hours or call to book a massage.`,
  },
};

export const spaces = [
  { image: "reception.jpg", name: "Reception", width: 720, height: 1280 },
  { image: "hallway.webp", name: "The corridor", width: 841, height: 1871 },
  { image: "suite.webp", name: "The wood suite", width: 841, height: 1870 },
  { image: "garden.webp", name: "The green room", width: 841, height: 1870 },
] as const;

export type Session = { minutes: number; price: number | null };
export type Treatment = Session & {
  slug: string;
  title: string;
  description: string;
  extended?: Session;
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
];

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
];

function showcase<T extends { slug: string }>(
  items: Treatment[],
  photos: T[],
  maintenance: boolean,
) {
  return photos.flatMap((photo) => {
    const item = items.find(({ slug }) => slug === photo.slug);
    if (!item) return [];
    const { title, description, minutes, price, extended } = item;
    return [
      {
        ...photo,
        title,
        description,
        booking: maintenance ? null : { title, minutes, price, extended },
      },
    ];
  });
}

export function homeMenu(items: Treatment[], maintenance: boolean) {
  return {
    treatments: showcase(
      items,
      maintenance ? portraits : [...portraits, ...morePortraits],
      maintenance,
    ),
    bundles: showcase(items, packages, maintenance),
  };
}
export type FeaturedTherapy = ReturnType<typeof homeMenu>["treatments"][number];
export type SpaPackage = ReturnType<typeof homeMenu>["bundles"][number];
