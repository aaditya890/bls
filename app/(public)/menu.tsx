import Image from "next/image";
import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { catalogue } from "../../lib/site";
import { site } from "../../config/site";
import {
  printedMenu,
  treatmentImage,
  type Treatment,
} from "../../config/content";
import { NearbyPhoto } from "../../components/site/NearbyPhoto";
import { MenuFilters } from "./MenuFilters";
import s from "./Details.module.css";

export const categoryFor = (item: Treatment) =>
  item.category ??
  printedMenu.find((t) => t.slug === item.slug)?.category ??
  "Treatments";

export function TreatmentCard({
  item,
  defer = true,
}: {
  item: Treatment;
  defer?: boolean;
}) {
  const { src, position } = treatmentImage(item.slug);
  const photo = (
    <Image
      src={src}
      alt=""
      fill
      sizes="(max-width:620px) 90vw,(max-width:970px) 44vw, (max-width:1533px) 29vw, 440px"
      style={{ objectPosition: position }}
    />
  );
  return (
    <Link href={"/services/" + item.slug} prefetch={false} className={s.card}>
      <div className={s.menuImage}>
        {defer ? <NearbyPhoto>{photo}</NearbyPhoto> : photo}
      </div>
      <div className={s.cardText}>
        <h2>{item.title}</h2>
        <span className={s.cardArrow}>
          <ArrowUpRightIcon aria-hidden />
        </span>
        <div className={s.cardPrices}>
          <ClockIcon aria-hidden />
          {[item, item.extended].map(
            (rate) =>
              rate && (
                <span key={rate.minutes}>
                  {rate.minutes} min{" "}
                  {rate.price != null && (
                    <strong>₹{rate.price.toLocaleString("en-IN")}</strong>
                  )}
                </span>
              ),
          )}
        </div>
      </div>
    </Link>
  );
}

export default async function Menu() {
  const items = await catalogue();
  return (
    <>
      <section className={s.menuBanner}>
        <Image
          src="/bliss/difference-oils.webp"
          alt=""
          fill
          sizes="(max-width:760px) 100vw, 66vw"
          loading="eager"
        />
        <div className={s.menuTitle}>
          <div className={s.eyebrow}>
            {site.name} · {site.city}
          </div>
          <h1 className={s.heading}>
            The spa <em>menu</em>
          </h1>
          <p>
            Massages, special therapies and spa packages. All prices include
            taxes.
          </p>
        </div>
      </section>
      <section className={s.menuList} aria-label="Treatments and prices">
        {items.length ? (
          <MenuFilters
            entries={items.map((item) => ({
              slug: item.slug,
              category: categoryFor(item),
              title: item.title,
            }))}
          >
            {items.map((item, index) => (
              <TreatmentCard key={item.slug} item={item} defer={index >= 3} />
            ))}
          </MenuFilters>
        ) : (
          <Link href="/contact" className={s.primary}>
            Contact us for the current menu <ArrowUpRightIcon aria-hidden />
          </Link>
        )}
      </section>
    </>
  );
}
