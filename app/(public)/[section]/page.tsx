import { notFound } from "next/navigation";
import { pages, phone, address, meta } from "../../../lib/site";
import Menu from "../menu";
type Props = { params: Promise<{ section: string }> };
async function read(p: Props) {
  const { section } = await p.params;
  if (!Object.prototype.hasOwnProperty.call(pages, section)) notFound();
  return section;
}
export async function generateMetadata(p: Props) {
  const k = await read(p);
  return meta(k, pages[k][0] + " in Raipur", pages[k][1]);
}
export default async function Page(p: Props) {
  const k = await read(p);
  return (
    <main>
      <section>
        <small>Raipur · India</small>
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
            <p>{address} Raipur, Chhattisgarh</p>
            {phone ? (
              <a className="pill" href={"tel:" + phone}>
                Call {phone}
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
