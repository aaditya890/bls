import type { Viewport } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { live, maintenance, site } from "../../config/site";
import { pages } from "../../config/content";
import { catalogue, website } from "../../lib/site";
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
  src: [
    { path: "./fonts/cormorant.woff2", weight: "500", style: "normal" },
    { path: "./fonts/cormorant-italic.woff2", weight: "500", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
});

// Serve the last rendered public HTML while the menu refreshes in the background.
export const revalidate = 60;
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: site.theme === "espresso" ? "#1c1715" : "#fbf5eb",
};

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const gaId = live ? process.env.GA4_MEASUREMENT_ID?.trim() : undefined;
  const links = Object.entries(pages).map(([key, { label }]) => ({
    href: "/" + key,
    label,
  }));
  const content = website();
  const services = maintenance
    ? []
    : (await catalogue()).map(
        ({ slug, title, minutes, price, category, extended, sessions }) => ({
          slug,
          title,
          minutes,
          price,
          category,
          extended,
          sessions,
        }),
      );
  const { site, announcement } = await content;
  return (
    <div
      className={[poppins.variable, manrope.variable, cormorant.variable].join(
        " ",
      )}
    >
      {announcement && <div className="spa-announcement">{announcement}</div>}
      <Navbar
        site={site}
        links={links}
        maintenance={maintenance}
        services={services}
      >
        {children}
      </Navbar>
      {gaId && /^G-[A-Z0-9]+$/.test(gaId) && (
        <>
          <Script id="bliss-analytics" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${gaId}');`}
          </Script>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="lazyOnload"
          />
        </>
      )}
    </div>
  );
}
