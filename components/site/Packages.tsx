"use client";

import Image from "next/image";
import Link from "next/link";
import { useContext } from "react";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import type { SpaPackage } from "../../config/content";
import { NearbyPhoto } from "./NearbyPhoto";
import { Playback } from "./Playback";
import { useReveal } from "./useReveal";
import s from "./Showcase.module.css";

export default function Packages({ bundles }: { bundles: SpaPackage[] }) {
  const section = useReveal();
  const { open } = useContext(Playback);
  return (
    <section
      ref={section}
      id="packages"
      aria-labelledby="packages-title"
      className={s.packages}
    >
      <div className={s.collection}>
        <div className={s.intro} data-reveal="title">
          <p className={s.eyebrow}>The spa collection</p>
          <h2 id="packages-title" className={s.title}>
            Bliss <em>packages</em>
          </h2>
        </div>
        <div className={s.cards}>
          {bundles.map(({ slug, src, title, description, booking }) => (
            <article key={slug} className={s.bundle} data-reveal="card">
              <NearbyPhoto>
                <Image
                  fill
                  alt=""
                  src={"/bliss/" + src}
                  sizes="(max-width:760px) 90vw, (max-width:2000px) 30vw, 610px"
                />
              </NearbyPhoto>
              {booking && (
                <span className={s.time}>
                  <ClockIcon aria-hidden />
                  {booking.minutes} min
                </span>
              )}
              <h3>
                {booking ? (
                  <Link href={"/services/" + slug} prefetch={false}>
                    {title.replace(/ Package$/i, "")}
                  </Link>
                ) : (
                  title.replace(/ Package$/i, "")
                )}
              </h3>
              <p>{description}</p>
              <div className={s.action}>
                {booking && booking.price != null && (
                  <span>₹{booking.price.toLocaleString("en-IN")}</span>
                )}
                <button
                  aria-label={
                    booking
                      ? "Enquire now about " + title
                      : "Plan your visit for " + title
                  }
                  onClick={() =>
                    open(booking ? { treatment: booking } : "booking")
                  }
                >
                  {booking ? "Enquire now" : "Plan your visit"}{" "}
                  <ArrowUpRightIcon aria-hidden />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
