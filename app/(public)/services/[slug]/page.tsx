import { site } from "../../../../config/site";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { catalogue, meta } from "../../../../lib/site";
type Props = { params: Promise<{ slug: string }> };
const get = cache(
  async (slug: string) =>
    (await catalogue()).find((s) => s.slug === slug) ?? notFound(),
);
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const s = await get(slug);
  return meta("services/" + slug, s.title + " in " + site.city, s.description);
}
export default async function Page({ params }: Props) {
  const s = await get((await params).slug);
  return (
    <main className="content">
      <section>
        <small>
          {site.city} · {s.minutes} minutes{" "}
          {s.price != null ? " · ₹" + s.price : ""}
        </small>
        <h1>{s.title}</h1>
        <p>{s.description}</p>
        <Link className="pill" href="/contact">
          Check availability ↗
        </Link>
      </section>
    </main>
  );
}
