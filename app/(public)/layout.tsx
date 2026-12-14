import Link from "next/link";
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
      <header>
        <Link href="/" className="brand">
          ✳ {name}
        </Link>
        <nav>
          {Object.entries(pages).map(([key, [label]]) => (
            <Link key={key} href={"/" + key}>
              {label}
            </Link>
          ))}
        </nav>
        <Link className="pill" href="/contact">
          Plan a visit ↗
        </Link>
      </header>
      {children}
      <footer>
        {name} · Raipur, Chhattisgarh {live ? "" : " · Design preview"}
      </footer>
    </div>
  );
}
