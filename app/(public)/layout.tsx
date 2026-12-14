import Navbar from "./Navbar";
import { name, phone, address, base, live, pages } from "../../lib/site";
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="spa"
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
        links={Object.entries(pages).map(([key, [label]]) => [
          "/" + key,
          label,
        ])}
      />
      {children}
      <footer>
        {name} · Raipur, Chhattisgarh {live ? "" : " · Design preview"}
      </footer>
    </div>
  );
}
