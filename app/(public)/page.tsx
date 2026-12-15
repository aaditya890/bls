import { live, maintenance, site } from "../../config/site";
import { pages } from "../../config/content";
import { meta } from "../../lib/site";
import Hero from "../../components/site/Hero";
import Maintenance from "./Maintenance";

export const metadata = maintenance
  ? meta(
      "",
      "Website under maintenance",
      `${site.name} in ${site.city} is updating its website. Please contact the team about bookings.`,
    )
  : meta("", "Massage & body therapies in " + site.city, pages[""][1]);

function HomeSections() {
  return (
    <Hero maintenance={maintenance}>
      <div className="lead">
        <div className="kicker">{site.location}</div>
        <h1 id="hero-title">{site.name}</h1>
      </div>
    </Hero>
  );
}

export default function Home() {
  return (
    <main>
      <HomeSections />
      {!live && <Maintenance />}
    </main>
  );
}
