import { Poppins } from "next/font/google";
import styles from "./Navbar.module.css";
import { maintenance } from "../../lib/site";
const poppins = Poppins({
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});
import Navbar from "./Navbar";
import { name, phone, address, base, live, pages } from "../../lib/site";
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={"spa " + styles.site + " " + poppins.className}
      id="spa-site"
      data-theme={process.env.WEB_THEME === "jade" ? "jade" : "clay"}
    >
      {live && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "DaySpa",
              name,
              url: base,
              telephone: phone,
              address: {
                "@type": "PostalAddress",
                streetAddress: address,
                addressLocality: "Raipur",
                addressRegion: "Chhattisgarh",
                addressCountry: "IN",
              },
            }).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Navbar
        links={
          maintenance
            ? [
                ["/", "Home"],
                ["tel:+917415560066", "Call Us"],
                ["https://wa.me/917415560066", "WhatsApp"],
              ]
            : Object.entries(pages).map(([key, [label]]) => ["/" + key, label])
        }
      />
      {children}
      {!maintenance && (
        <footer>
          {name} · Raipur, Chhattisgarh {live ? "" : " · Design preview"}
        </footer>
      )}
    </div>
  );
}
