import { catalogue } from "../../lib/site";
import { live } from "../../config/site";
import Link from "next/link";
export default async function Menu() {
  const items = await catalogue();
  return (
    <section>
      <small>{live ? "Treatment menu" : "Preview · illustrative menu"}</small>
      <h2>Our treatments</h2>
      {items.map((s) => (
        <Link className="row" key={s.slug} href={"/services/" + s.slug}>
          <span>{s.title}</span>
          {s.minutes} min {s.price != null ? " · ₹" + s.price : ""} ↗
        </Link>
      ))}
      {!items.length && (
        <Link href="/contact">Contact us for the current menu ↗</Link>
      )}
    </section>
  );
}
