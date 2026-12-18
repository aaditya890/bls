import { live, site } from "../../../../config/site";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { catalogue, meta } from "../../../../lib/site";
import { ServiceSchema } from "../../StructuredData";
import style from "../../Details.module.css";

type Props = { params: Promise<{ slug: string }> };
const get = cache(
  async (slug: string) =>
    (await catalogue()).find((s) => s.slug === slug) ?? notFound(),
);

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const s = await get(slug);
  const treatment =
    s.title === "Deep tissue therapy" ? "Deep tissue massage" : s.title;
  const title = treatment + " in " + site.city + " | " + site.name;
  const price =
    s.price == null ? "" : ` for ₹${s.price.toLocaleString("en-IN")}`;
  const intro = `${treatment} at ${site.name}, ${site.neighbourhood}, ${site.city}. ${s.minutes} minutes${price}.`;
  const summary = s.description.split(/(?<=[.!?])\s+/)[0];
  return meta("services/" + slug, title, intro + " " + summary);
}
export default async function Page({ params }: Props) {
  const s = await get((await params).slug);
  return (
    <main className="content">
      {live && <ServiceSchema service={s} />}
      <section>
        <small>
          {site.neighbourhood} · {site.city}
        </small>
        <h1>{s.title}</h1>
        <p>{s.description}</p>
        <div className={style.rates}>
          {[s, s.extended].map(
            (session) =>
              session && (
                <span key={session.minutes}>
                  {session.minutes} minutes
                  {session.price != null && (
                    <>
                      {" "}
                      ·{" "}
                      <strong>₹{session.price.toLocaleString("en-IN")}</strong>
                    </>
                  )}
                </span>
              ),
          )}
        </div>
        <div className={style.actions}>
          <Link className="pill" href="/contact">
            Check availability ↗
          </Link>
          <Link href="/services">All treatments &amp; prices ↗</Link>
        </div>
      </section>
    </main>
  );
}
