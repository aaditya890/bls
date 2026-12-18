import { live, maintenance, site } from "../../config/site";
import { pages, homeMenu } from "../../config/content";
import { catalogue, meta } from "../../lib/site";
import { SpaSchema } from "./StructuredData";
import Hero from "../../components/site/Hero";
import SignatureTherapies from "../../components/site/SignatureTherapies";
import Packages from "../../components/site/Packages";
import Difference from "../../components/site/Difference";
import Maintenance from "./Maintenance";

export const metadata = maintenance
  ? meta(
      "",
      "Website under maintenance | " + site.name,
      `${site.name} in ${site.city} is updating its website. Please contact the team about bookings.`,
    )
  : meta("", pages[""].title, pages[""].description);

export default async function Home() {
  const { treatments, bundles } = homeMenu(await catalogue(), maintenance);
  return (
    <>
      {live && <SpaSchema />}
      <main id="top">
        <Hero maintenance={maintenance}>
          <div className="lead">
            <div className="kicker">{site.location}</div>
            <h1 id="hero-title">{site.name}</h1>
          </div>
        </Hero>
        {treatments.length > 0 && (
          <SignatureTherapies
            treatments={treatments}
            maintenance={maintenance}
          />
        )}
        {bundles.length > 0 && <Packages bundles={bundles} />}
        <Difference />
        <Maintenance />
      </main>
    </>
  );
}
