import { website } from "../../lib/site";
import { base, googleProfile, site, type Business } from "../../config/site";
import { pages, type Treatment } from "../../config/content";

const home = base + "/";
const spaId = home + "#spa";

function spaDetails(site: Business) {
  return {
    "@type": "DaySpa",
    "@id": spaId,
    name: site.name,
    url: home,
    image: [base + "/bliss/reception.jpg", base + "/bliss/suite.webp"],
    telephone: site.phone,
    email: site.email || undefined,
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

export async function SpaSchema() {
  const spa = spaDetails((await website()).site);
  return (
    <JsonLd
      items={[
        {
          "@type": "WebSite",
          "@id": home + "#website",
          url: home,
          name: site.name,
          inLanguage: "en-IN",
          publisher: { "@id": spaId },
        },
        spa,
      ]}
    />
  );
}

export async function ServiceSchema({ service }: { service: Treatment }) {
  const spa = spaDetails((await website()).site);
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
          description: service.description,
          areaServed: site.city,
          provider: spa,
          offers: sessions.flatMap(({ minutes, price }) =>
            price == null
              ? []
              : [
                  {
                    "@type": "Offer",
                    name: `${service.title} · ${minutes} minutes`,
                    url,
                    price,
                    priceCurrency: "INR",
                  },
                ],
          ),
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: site.name, item: home },
            {
              "@type": "ListItem",
              position: 2,
              name: pages.services.label,
              item: home + "services",
            },
            {
              "@type": "ListItem",
              position: 3,
              name: service.title,
              item: url,
            },
          ],
        },
      ]}
    />
  );
}
