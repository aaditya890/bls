import { site } from "./site";

export const pages: Record<string, [string, string]> = {
  "": [
    "Home",
    `Explore massage and body therapies at ${site.name} in ${site.location}. Take a room tour, compare treatments and enquire about available times.`,
  ],
  about: [
    "About",
    `Plan your first visit to ${site.name} in ${site.city} and learn what to discuss with your massage therapist.`,
  ],
  services: [
    "Services",
    `Compare massage treatments, session lengths and prices at ${site.name} in ${site.city}.`,
  ],
  gallery: [
    "Gallery",
    `Explore the reception and treatment rooms at ${site.name} in ${site.city} before your visit.`,
  ],
  contact: [
    "Contact",
    `Find ${site.name} in ${site.location} and contact the team to check availability or arrange a visit.`,
  ],
};

export type Treatment = {
  slug: string;
  title: string;
  minutes: number;
  price: number | null;
  description: string;
};

// These examples are never returned by the published catalogue.
export const previewMenu: Treatment[] = [
  {
    slug: "swedish-massage",
    title: "Swedish massage",
    minutes: 60,
    price: 1499,
    description:
      "Long, flowing strokes with adjustable pressure. Ask for a lighter touch or more time on your shoulders.",
  },
  {
    slug: "deep-tissue-massage",
    title: "Deep tissue massage",
    minutes: 60,
    price: 1599,
    description:
      "A firmer session with slow, focused pressure. Discuss the areas you would like your therapist to focus on.",
  },
  {
    slug: "aromatherapy",
    title: "Aromatherapy",
    minutes: 60,
    price: 1599,
    description:
      "Choose a scent you enjoy for a gentle, unhurried massage. Tell us about fragrance sensitivities before booking.",
  },
  {
    slug: "relaxation-massage",
    title: "Relaxation massage",
    minutes: 60,
    price: 1399,
    description:
      "A gentle massage with light pressure and a slow, even rhythm.",
  },
  {
    slug: "ayurvedic-massage",
    title: "Ayurvedic massage",
    minutes: 60,
    price: 1499,
    description:
      "An oil massage inspired by traditional Ayurvedic techniques. Ask which oils are available.",
  },
  {
    slug: "balinese-massage",
    title: "Balinese massage",
    minutes: 60,
    price: 1699,
    description:
      "A combination of flowing massage strokes and gentle stretches.",
  },
  {
    slug: "couple-massage",
    title: "Couple massage",
    minutes: 60,
    price: 2999,
    description:
      "Arrange two massages for the same time and choose your individual pressure preferences.",
  },
  {
    slug: "bliss-relax-package",
    title: "Bliss relax package",
    minutes: 90,
    price: 2199,
    description:
      "A longer appointment with extra time to focus on your preferred areas.",
  },
];
