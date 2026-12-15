import { notFound } from "next/navigation";
import { site } from "../../../config/site";
import { pages } from "../../../config/content";
import { meta } from "../../../lib/site";
import Menu from "../menu";
type Props = { params: Promise<{ section: string }> };
async function read(p: Props) {
  const { section } = await p.params;
  if (!Object.prototype.hasOwnProperty.call(pages, section)) notFound();
  return section;
}
export async function generateMetadata(p: Props) {
  const k = await read(p);
  return meta(k, pages[k][0] + " in " + site.city, pages[k][1]);
}
export default async function Page(p: Props) {
  const k = await read(p);
  return (
    <main className="content">
      <section>
        <small>{site.location}</small>
        <h1>{pages[k][0]}</h1>
        {k === "about" && (
          <p>
            Give yourself a little extra time before your appointment. Tell us
            how much time you have, what pressure feels comfortable and whether
            you prefer unscented oils. We’ll help you choose a session.
          </p>
        )}
        {k === "gallery" && <p>Studio photography coming soon.</p>}
        {k === "contact" && (
          <>
            <p>{site.address}</p>
            {site.email && (
              <p>
                <a href={"mailto:" + site.email}>{site.email}</a>
              </p>
            )}
            {site.phone ? (
              <a className="pill" href={"tel:" + site.phone}>
                Call {site.phoneLabel}
              </a>
            ) : (
              <p>Booking details coming soon.</p>
            )}
          </>
        )}
      </section>
      {k === "services" && <Menu />}
    </main>
  );
}
