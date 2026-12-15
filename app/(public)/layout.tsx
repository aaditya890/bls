import type { Viewport } from "next";
import localFont from "next/font/local";
import { base, live, maintenance, site } from "../../config/site";
import { pages } from "../../config/content";
import { catalogue } from "../../lib/site";
import Navbar from "./Navbar";
import "./bliss.css";

const poppins = localFont({
  src: "./fonts/poppins.woff2",
  variable: "--font-poppins",
  weight: "400",
  display: "swap",
});
const manrope = localFont({
  src: "./fonts/modern.woff2",
  variable: "--font-manrope",
  weight: "200 800",
  display: "swap",
});
const cormorant = localFont({
  src: "./fonts/cormorant.woff2",
  variable: "--font-display",
  weight: "500",
  display: "swap",
});

export const dynamic = "force-dynamic";
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: site.theme === "espresso" ? "#1c1715" : "#fbf5eb",
};

function StructuredData() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "DaySpa",
    name: site.name,
    url: base,
    telephone: site.phone,
    email: site.email || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.street,
      addressLocality: site.city,
      addressRegion: site.region,
      addressCountry: "IN",
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const links = Object.entries(pages).map(([key, [label]]) => ({
    href: "/" + key,
    label,
  }));
  const services = maintenance
    ? []
    : (await catalogue()).map(({ title, minutes, price }) => ({
        title,
        minutes,
        price,
      }));
  return (
    <div
      className={[poppins.variable, manrope.variable, cormorant.variable].join(
        " ",
      )}
    >
      {live && <StructuredData />}
      <Navbar
        site={site}
        links={links}
        live={live}
        maintenance={maintenance}
        services={services}
      >
        {children}
      </Navbar>
    </div>
  );
}
