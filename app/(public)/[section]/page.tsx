import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { site, googleProfile } from "../../../config/site";
import { pages, spaces } from "../../../config/content";
import { meta } from "../../../lib/site";
import Menu from "../menu";
import s from "../Details.module.css";

type Props = { params: Promise<{ section: string }> };
async function read(p: Props) {
  const { section } = await p.params;
  if (!Object.prototype.hasOwnProperty.call(pages, section)) notFound();
  return section;
}
export async function generateMetadata(p: Props) {
  const k = await read(p);
  return meta(k, pages[k].title, pages[k].description);
}

export default async function Page(p: Props) {
  const k = await read(p);
  return (
    <main className="content">
      <section>
        <small>{site.location}</small>
        {k === "about" && (
          <>
            <h1>About {site.name}</h1>
            <p>
              Our spa is in {site.neighbourhood}, on Kabir Nagar Road in{" "}
              {site.city}. For a first visit, start with how much time you have
              and where you’d like your therapist to focus.
            </p>
            <p>
              Prefer a gentle massage or a firmer touch? Talk to your therapist
              about pressure and fragrance before your session. Arrive 10
              minutes early so you have time to settle in.
            </p>
            <Link href="/services" className="pill">
              Explore the spa menu ↗
            </Link>
          </>
        )}
        {k === "gallery" && (
          <>
            <h1>Gallery</h1>
            <p>
              From reception to the treatment rooms at {site.name}, {site.city}.
            </p>
            <div className={s.rooms}>
              {spaces.map(({ image, width, height, name }) => (
                <figure key={image}>
                  <Image
                    src={"/bliss/" + image}
                    alt={name + " at " + site.name}
                    width={width}
                    height={height}
                    sizes="(max-width:760px) 40vw, 20vw"
                  />
                  <figcaption>{name}</figcaption>
                </figure>
              ))}
            </div>
            <Link href="/contact" className="pill">
              Plan a visit ↗
            </Link>
          </>
        )}
        {k === "services" && (
          <>
            <h1>Massage &amp; spa packages in {site.city}</h1>
            <p>
              Compare massage prices, session lengths and spa packages at{" "}
              {site.name}. All prices include taxes.
            </p>
          </>
        )}
        {k === "contact" && (
          <>
            <h1>Contact {site.name}</h1>
            <p>
              {site.address} {googleProfile.postalCode}
              <br />
              {googleProfile.hours}
            </p>
            <div className={s.actions}>
              {site.phone && (
                <a className="pill" href={"tel:" + site.phone}>
                  Call {site.phoneLabel}
                </a>
              )}
              {site.whatsapp && (
                <a
                  className="pill"
                  href={site.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp ↗
                </a>
              )}
              <a
                href={googleProfile.map}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get directions ↗
              </a>
              {site.email && <a href={"mailto:" + site.email}>{site.email}</a>}
            </div>
          </>
        )}
      </section>
      {k === "services" && <Menu />}
    </main>
  );
}
