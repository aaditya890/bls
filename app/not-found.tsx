import Link from "next/link";
import { site } from "../config/site";

export const metadata = {
  title: `Page not found | ${site.name} ${site.city}`,
};

// Reached by addresses that match no route at all. Deeper public pages render
// the themed not-found inside the website chrome instead, so this one stays
// self-contained and needs no fonts or layout of its own.
export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100svh",
        display: "grid",
        placeContent: "center",
        gap: 20,
        padding: "48px 24px",
        textAlign: "center",
        background: "#fbf5eb",
        color: "#442d25",
        font: '400 16px/1.6 system-ui, "Segoe UI", sans-serif',
      }}
    >
      <p
        style={{
          margin: 0,
          color: "#a3632d",
          letterSpacing: "0.22em",
          textTransform: "uppercase",
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        404 · {site.name}
      </p>
      <h1 style={{ margin: 0, fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}>
        Page not found
      </h1>
      <p style={{ margin: 0, maxWidth: "42ch" }}>
        That address is not part of {site.name} in {site.city}.
      </p>
      <p style={{ margin: 0 }}>
        <Link href="/" style={{ color: "#a3632d" }}>
          Back to the home page
        </Link>
      </p>
    </main>
  );
}
