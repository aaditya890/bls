import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { WhatsappLogoIcon } from "@phosphor-icons/react/dist/ssr/WhatsappLogo";
import { googleProfile, live, site } from "../../../../config/site";
import {
  categoryFor,
  shareImage,
  treatmentImage,
  type Treatment,
} from "../../../../config/content";
import { guides } from "../../../../config/guides";
import { catalogue, meta, website } from "../../../../lib/site";
import { lengthOf } from "../../../../lib/length";
import { ServiceSchema } from "../../StructuredData";
import { InnerPage, BookButton } from "../../Studio";
import { TreatmentCard } from "../../menu";
import style from "../../Details.module.css";

type Props = { params: Promise<{ slug: string }> };

// Published slugs are built ahead of time. Newly published ones can render on demand.
export async function generateStaticParams() {
  return (await catalogue()).map(({ slug }) => ({ slug }));
}

const get = cache(
  async (slug: string) =>
    (await catalogue()).find((s) => s.slug === slug) ?? notFound(),
);

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const s = await get(slug);
  const treatment =
    s.title === "Deep tissue therapy" ? "Deep tissue massage" : s.title;
  const title = treatment + " in " + site.city + " | " + site.name;
  const price =
    s.price == null ? "" : " for ₹" + s.price.toLocaleString("en-IN");
  const intro =
    treatment +
    " at " +
    site.name +
    ", " +
    site.neighbourhood +
    ", " +
    site.city +
    ". " +
    lengthOf(s, "minutes") +
    price +
    ".";
  const summary = s.description.split(/(?<=[.!?])\s+/)[0];
  return meta(
    "services/" + slug,
    title,
    intro + " " + summary,
    treatmentImage(slug).src,
    shareImage(slug),
  );
}

// The rates in a sentence, for anyone who asks a search engine or an assistant
// what the treatment costs.
function priceLine(item: Treatment) {
  const rates = [item, item.extended].flatMap((rate) =>
    rate?.price == null
      ? []
      : [
          "₹" +
            rate.price.toLocaleString("en-IN") +
            " for " +
            lengthOf(rate, "minutes"),
        ],
  );
  return rates.length
    ? `${item.title} is ${rates.join(" and ")}, taxes included.`
    : "Ask us for the current price.";
}

export default async function Page({ params }: Props) {
  const { site } = await website();
  const item = await get((await params).slug);
  const category = categoryFor(item);
  const similar = (await catalogue())
    .filter(
      (other) => other.slug !== item.slug && categoryFor(other) === category,
    )
    .slice(0, 3);
  const photo = treatmentImage(item.slug);
  const guide = Object.hasOwn(guides, item.slug)
    ? guides[item.slug]
    : undefined;
  const words = item.title.split(" ");
  const accent = words.pop();
  const enquire =
    site.whatsapp +
    "?text=" +
    encodeURIComponent(
      "Hello " +
        site.name +
        ", could you share available times for " +
        item.title +
        "?",
    );
  return (
    <InnerPage chatHref={enquire}>
      {live && <ServiceSchema service={item} />}
      <section className={style.detail}>
        <Link className={style.back} href="/services">
          <ArrowLeftIcon aria-hidden />
          All treatments &amp; prices
        </Link>
        <div className={style.portrait}>
          <Image
            src={photo.src}
            fill
            sizes="(max-width:760px) 90vw, 43vw"
            alt={item.title}
            loading="eager"
            style={{ objectPosition: photo.position }}
          />
        </div>
        <div className={style.detailInfo}>
          <div className={style.eyebrow}>
            {category} · {site.city}
          </div>
          <h1 className={style.heading}>
            {words.join(" ")} <em>{accent}</em>
          </h1>
          <p className={style.lede}>{item.description}</p>
          <dl className={style.rates}>
            {[item, item.extended].map(
              (rate) =>
                rate && (
                  <div key={rate.minutes}>
                    <dt>
                      <ClockIcon aria-hidden />
                      {lengthOf(rate, "minutes")}
                    </dt>
                    <dd>
                      {rate.price == null
                        ? "Ask for pricing"
                        : "₹" + rate.price.toLocaleString("en-IN")}
                    </dd>
                  </div>
                ),
            )}
          </dl>
          <p className={style.finePrint}>
            Prices include taxes. We’ll call to confirm your treatment and time.
          </p>
          <div className={style.actions}>
            <BookButton />
            {site.whatsapp && (
              <a
                href={enquire}
                target="_blank"
                rel="noopener noreferrer"
                className={style.textLink}
              >
                <WhatsappLogoIcon aria-hidden />
                Ask on WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>
      {guide && (
        <section className={style.guide} aria-labelledby="guide-title">
          <div className={style.guideCopy}>
            <div className={style.eyebrow}>What to expect</div>
            <h2 className={style.subheading} id="guide-title">
              {item.title} <em>in {site.city}</em>
            </h2>
            {guide.about.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <div className={style.guideNotes}>
            <h3>A good choice if</h3>
            <ul>
              {guide.suits.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <h3>Before your session</h3>
            <ul>
              {guide.before.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <h3>Price and visit</h3>
            <p>
              {priceLine(item)} Find us at {site.address}. {googleProfile.hours}
              . <Link href="/contact">Get directions</Link>
            </p>
          </div>
        </section>
      )}
      {!!similar.length && (
        <section className={style.related}>
          <div className={style.galleryHead}>
            <h2 className={style.subheading}>
              More to <em>explore</em>
            </h2>
            <Link className={style.textLink} href="/services">
              Full menu <ArrowRightIcon aria-hidden />
            </Link>
          </div>
          <div className={style.cards}>
            {similar.map((t) => (
              <TreatmentCard key={t.slug} item={t} heading="h3" />
            ))}
          </div>
        </section>
      )}
    </InnerPage>
  );
}
