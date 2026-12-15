import { maintenance, site } from "../../config/site";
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

export default function Home() {
  if (maintenance) return <Maintenance />;
  return (
    <Hero>
      <div className="lead">
        <div className="kicker">{site.location}</div>
        <h1>{site.name}</h1>
      </div>
    </Hero>
  );
}
