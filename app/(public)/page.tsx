import { preload } from "react-dom";
import { spaDate } from "../../lib/spaDate";
import { Appointment } from "../../components/site/Appointment";
import { FloatingChat } from "../../components/site/FloatingChat";
import { live, maintenance, site } from "../../config/site";
import { pages, homeMenu } from "../../config/content";
import { catalogue, meta, website } from "../../lib/site";
import { SpaSchema } from "./StructuredData";
import Hero from "../../components/site/Hero";
import SignatureTherapies from "../../components/site/SignatureTherapies";
import Packages from "../../components/site/Packages";
import Difference from "../../components/site/Difference";
import { GuestGuide, Visit, SiteFooter } from "../../components/site/Visit";
import Maintenance from "./Maintenance";

export const metadata = maintenance
  ? meta(
      "",
      "Website under maintenance | " + site.name,
      `${site.name} in ${site.city} is updating its website. Please contact the team about bookings.`,
    )
  : meta("", pages[""].title, pages[""].description);

export default async function Home() {
  // The first film frame is the largest thing painted above the fold. A video
  // poster is not found by the preload scanner, so ask for it up front.
  preload("/bliss/flow.jpg", { as: "image", fetchPriority: "high" });
  const [menu, { site }] = await Promise.all([catalogue(), website()]);
  const { treatments, bundles } = homeMenu(menu, maintenance);
  return (
    <>
      {live && <SpaSchema />}
      <main id="top">
        <Hero maintenance={maintenance}>
          <div className="lead">
            <h1 id="hero-title">
              <span className="kicker">{site.location}</span>
              <span className="name">{site.name}</span>
            </h1>
          </div>
        </Hero>
        {treatments.length > 0 && (
          <SignatureTherapies treatments={treatments} />
        )}
        {bundles.length > 0 && <Packages bundles={bundles} />}
        <Difference />
        {site.whatsapp && <FloatingChat href={site.bookingHref} />}
        <GuestGuide />
        <Appointment
          whatsapp={site.whatsapp}
          phone={site.phone}
          location={site.neighbourhood + " · " + site.city}
          today={spaDate()}
        />
        <Visit />
        {maintenance && <Maintenance />}
      </main>
      <SiteFooter
        treatments={treatments.length > 0}
        packages={bundles.length > 0}
      />
    </>
  );
}
