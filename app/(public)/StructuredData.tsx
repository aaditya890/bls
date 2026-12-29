import { catalogue, questions, website } from "../../lib/site";
import { lengthOf } from "../../lib/length";
import { base, googleProfile, site, type Business } from "../../config/site";
import {
  pages,
  policies,
  spaces,
  treatmentImage,
  type Treatment,
} from "../../config/content";
import { guides } from "../../config/guides";

const home = base + "/";
const spaId = home + "#spa";
const sections = { ...pages, ...policies };

function rupees(amount: number) {
  return "₹" + amount.toLocaleString("en-IN");
}

// Google asks local listings for a price range. Take it from the published
// menu so it follows the real prices instead of a guess. A prepaid package
// covers many visits, so its price says nothing about what one visit costs.
function priceRange(menu: Treatment[]) {
  const rates = menu
    .filter((item) => !item.sessions)
    .flatMap(({ price, extended }) => [price, extended?.price])
    .filter((price): price is number => typeof price === "number");
  if (!rates.length) return undefined;
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  return low === high ? rupees(low) : rupees(low) + "–" + rupees(high);
}

function spaDetails(site: Business, range?: string) {
  return {
    "@type": "DaySpa",
    "@id": spaId,
    name: site.name,
    url: home,
    slogan: site.tagline,
    description: pages[""].description,
    image: [base + "/bliss/reception.jpg", base + "/bliss/suite.webp"],
    logo: base + "/bliss/icon-512.png",
    telephone: site.phone,
    email: site.email || undefined,
    priceRange: range,
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI, Credit Card, Debit Card",
    address: {
      "@type": "PostalAddress",
      streetAddress: site.street,
      addressLocality: site.city,
      addressRegion: site.region,
      postalCode: googleProfile.postalCode,
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: googleProfile.latitude,
      longitude: googleProfile.longitude,
    },
    areaServed: {
      "@type": "City",
      name: site.city,
      containedInPlace: { "@type": "AdministrativeArea", name: site.region },
    },
    potentialAction: {
      "@type": "ReserveAction",
      target: home + "#appointment",
    },
    hasMap: googleProfile.map,
    sameAs: [googleProfile.url],
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: googleProfile.opens,
      closes: googleProfile.closes,
    },
  };
}

async function spaNode() {
  const [{ site }, menu] = await Promise.all([website(), catalogue()]);
  return spaDetails(site, priceRange(menu));
}

function JsonLd({ items }: { items: object[] }) {
  const graph = { "@context": "https://schema.org", "@graph": items };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(graph).replace(/</g, "\\u003c"),
      }}
    />
  );
}

// The same questions and answers a visitor reads on the page.
async function faq(url: string) {
  const list = await questions();
  return {
    "@type": "FAQPage",
    "@id": url + "#faq",
    mainEntity: list.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

function trail(url: string, steps: { name: string; item: string }[]) {
  return {
    "@type": "BreadcrumbList",
    "@id": url + "#trail",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: site.name, item: home },
      ...steps.map((step, index) => ({
        "@type": "ListItem",
        position: index + 2,
        ...step,
      })),
    ],
  };
}

export async function SpaSchema() {
  const [spa, answers] = await Promise.all([spaNode(), faq(home)]);
  return (
    <JsonLd
      items={[
        {
          "@type": "WebSite",
          "@id": home + "#website",
          url: home,
          name: site.name,
          // Used when another business already holds the shorter name.
          alternateName: [
            `${site.name} ${site.city}`,
            URL.canParse(base) ? new URL(base).hostname : undefined,
          ].filter(Boolean),
          inLanguage: "en-IN",
          publisher: { "@id": spaId },
        },
        spa,
        answers,
      ]}
    />
  );
}

const pageTypes: Record<string, string> = {
  about: "AboutPage",
  contact: "ContactPage",
  gallery: "ImageGallery",
  services: "CollectionPage",
};

// Every inner page names the spa it belongs to and the trail back to the home
// page, so each one can rank on its own for a Raipur search.
export async function SectionSchema({ section }: { section: string }) {
  const [{ site: business }, menu] = await Promise.all([
    website(),
    catalogue(),
  ]);
  const url = home + section;
  const info = sections[section];
  const page: Record<string, unknown> = {
    "@type": pageTypes[section] ?? "WebPage",
    "@id": url + "#page",
    url,
    name: info.title,
    description: info.description,
    inLanguage: "en-IN",
    isPartOf: { "@id": home + "#website" },
    about: { "@id": spaId },
  };
  if (section === "gallery")
    page.image = spaces.map(({ image, alt }) => ({
      "@type": "ImageObject",
      contentUrl: base + "/bliss/" + image,
      caption: alt,
    }));
  if (section === "services")
    page.mainEntity = {
      "@type": "OfferCatalog",
      name: `Massage prices & spa packages in ${business.city}`,
      itemListElement: menu.map((item, index) => ({
        "@type": "Offer",
        position: index + 1,
        url: home + "services/" + item.slug,
        priceCurrency: "INR",
        price: item.price ?? undefined,
        itemOffered: {
          "@type": "Service",
          name: item.title,
          description: item.description,
          serviceType: item.category ?? "Spa treatment",
          provider: { "@id": spaId },
        },
      })),
    };
  const faqOnPage = section === "contact" ? [await faq(url)] : [];
  return (
    <JsonLd
      items={[
        page,
        trail(url, [{ name: info.label, item: url }]),
        ...faqOnPage,
        spaDetails(business, priceRange(menu)),
      ]}
    />
  );
}

export async function ServiceSchema({ service }: { service: Treatment }) {
  const spa = await spaNode();
  const url = home + "services/" + service.slug;
  const sessions = service.extended ? [service, service.extended] : [service];
  return (
    <JsonLd
      items={[
        {
          "@type": "Service",
          "@id": url + "#service",
          url,
          name: service.title,
          description: [
            service.description,
            Object.hasOwn(guides, service.slug)
              ? guides[service.slug].about[0]
              : "",
          ]
            .filter(Boolean)
            .join(" "),
          serviceType: service.category ?? "Spa treatment",
          image: base + treatmentImage(service.slug).src,
          areaServed: site.city,
          provider: spa,
          offers: sessions.flatMap((rate) =>
            rate.price == null
              ? []
              : [
                  {
                    "@type": "Offer",
                    name: `${service.title} · ${lengthOf(rate, "minutes")}`,
                    url,
                    price: rate.price,
                    priceCurrency: "INR",
                    availability: "https://schema.org/InStock",
                  },
                ],
          ),
        },
        trail(url, [
          { name: pages.services.label, item: home + "services" },
          { name: service.title, item: url },
        ]),
      ]}
    />
  );
}
