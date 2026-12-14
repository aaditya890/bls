import Link from "next/link";
import { meta, pages } from "../../lib/site";
import Menu from "./menu";
export const metadata = meta("", "Spa in Raipur", pages[""][1]);
export default function Home() {
  return (
    <main>
      <div className="hero">
        <div className="intro">
          <small>Day spa · Raipur, India</small>
          <h1>
            Time to
            <br />
            <em>slow down.</em>
          </h1>
          <Link className="pill" href="/services">
            Explore treatments　↗
          </Link>
        </div>
        <div className="arch" aria-hidden>
          <div className="sun" />
          <div className="hill" />
          <div className="hill near" />
          <div className="lake" />
          <div className="light" />
        </div>
      </div>
      <Menu />
    </main>
  );
}
