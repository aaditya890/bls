import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { pages } from "../../config/content";
import { site } from "../../config/site";
import { InnerPage, BookButton } from "./Studio";
import s from "./Details.module.css";

export const metadata = {
  title: `Page not found | ${site.name} ${site.city}`,
  description: `This page is no longer at ${site.name}. Browse treatments, prices and contact details instead.`,
};

// Mistyped and retired URLs land here instead of a bare 404, with the menu,
// the gallery and the phone number one tap away. The response carries a 404
// and the noindex tag from the server; Next streams this body to the browser,
// the same as it does for its own default 404 on a dynamic route.
export default function NotFound() {
  const links = Object.entries(pages).filter(([key]) => key);
  return (
    <InnerPage>
      <section className={s.missing}>
        <div className={s.eyebrow}>
          404 · {site.neighbourhood}, {site.city}
        </div>
        <h1 className={s.heading}>
          Page not <em>found.</em>
        </h1>
        <p className={s.lede}>
          That page has moved or never existed. The treatment menu, the rooms
          and the directions are all still here.
        </p>
        <ul>
          <li>
            <Link className={s.textLink} href="/">
              Home <ArrowRightIcon aria-hidden />
            </Link>
          </li>
          {links.map(([key, { label }]) => (
            <li key={key}>
              <Link className={s.textLink} href={"/" + key}>
                {label} <ArrowRightIcon aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div className={s.actions}>
          <BookButton />
        </div>
      </section>
    </InnerPage>
  );
}
