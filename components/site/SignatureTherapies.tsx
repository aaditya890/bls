"use client";

import Image from "next/image";
import Link from "next/link";
import { useContext, useState } from "react";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { Duration } from "./Duration";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/csr/FlowerLotus";
import type { FeaturedTherapy } from "../../config/content";
import { Playback } from "./Playback";
import { useReveal } from "./useReveal";
import s from "./Showcase.module.css";

const initialCount = 4;
const batchSize = 5;

function Seal() {
  return (
    <div className={s.seal} aria-hidden>
      <svg viewBox="0 0 116 116" className={s.ring}>
        <defs>
          <path
            id="seal-ring"
            d="M58 58m-42 0a42 42 0 1 1 84 0a42 42 0 1 1-84 0"
          />
        </defs>
        <text fill="currentColor" textLength="262">
          <textPath href="#seal-ring">RELAX ✦ REJUVENATE ✦ REVIVE ✦ </textPath>
        </text>
      </svg>
      <FlowerLotusIcon weight="thin" />
    </div>
  );
}

export default function SignatureTherapies({
  treatments,
}: {
  treatments: FeaturedTherapy[];
}) {
  const section = useReveal();
  const { open } = useContext(Playback);
  const [selected, setSelected] = useState(0);
  const [longSession, setLongSession] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [limit, setLimit] = useState(initialCount);
  const [photo, setPhoto] = useState({ current: 0, previous: 0 });
  const visible = treatments.slice(0, limit);
  const remaining = treatments.length - visible.length;
  function toggleList(button: HTMLButtonElement) {
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";
    if (remaining > 0) {
      setLimit(limit + batchSize);
      // Keep the next keyboard action at the first new treatment.
      requestAnimationFrame(() => {
        const first =
          section.current?.querySelectorAll<HTMLButtonElement>("h3 button")[
            limit
          ];
        if (!first) return;
        first.focus({ preventScroll: true });
        // Reveal the new rows and their button without skipping the first on short screens.
        const top = first.getBoundingClientRect().top;
        const bottom = button.getBoundingClientRect().bottom;
        const distance = Math.min(top - 16, bottom + 24 - window.innerHeight);
        if (distance > 0) window.scrollBy({ top: distance, behavior });
      });
    } else {
      setLimit(initialCount);
      if (selected >= initialCount) {
        setSelected(0);
        setExpanded(true);
        setLongSession(false);
        setPhoto({ current: 0, previous: 0 });
      }
      section.current
        ?.querySelector<HTMLButtonElement>("h3 button")
        ?.focus({ preventScroll: true });
      section.current?.scrollIntoView({ block: "start", behavior });
    }
  }
  function choose(i: number) {
    setExpanded(i !== selected || !expanded);
    if (i === photo.previous || i === photo.current) {
      setPhoto({ current: i, previous: photo.current });
    }
    setSelected(i);
    setLongSession(false);
  }
  return (
    <section
      ref={section}
      className={s.therapies}
      id="therapies"
      aria-labelledby="therapies-title"
    >
      <svg
        aria-hidden="true"
        className={s.sprig}
        viewBox="0 0 240 235"
        stroke="currentColor"
        fill="none"
      >
        <defs>
          <g id="ginkgo-leaf">
            <path d="M0 0C-23 -39 -76 -34 -60 -54Q-57 -63 -49 -63Q-47 -74 -37 -72Q-33 -83 -25 -80Q-8 -90 -6 -76L-2 -41Q0 -87 12 -84Q28 -87 30 -79Q39 -80 43 -73Q55 -74 56 -62Q70 -60 62 -50C55 -39 24 -44 0 0Z" />
            <path
              strokeWidth=".7"
              d="M-59 -56Q-18 -31 0 0Q22 -34 62 -55M-49 -63Q-12 -27 0 0Q17 -38 56 -62M-37 -72Q-9 -28 0 0Q12 -38 43 -73M-25 -79Q-7 -32 0 0Q10 -47 30 -79M-14 -82L0 0Q5 -47 13 -84M-2 -42L0 0"
            />
          </g>
        </defs>
        <path d="M252 -10Q187 36 108 42M220 10Q183 42 168 124M204 30Q144 63 97 19M183 71Q188 107 241 135" />
        <use
          href="#ginkgo-leaf"
          transform="translate(108 42) rotate(-118) scale(.93)"
        />
        <use
          href="#ginkgo-leaf"
          transform="translate(168 124) rotate(-158) scale(.96)"
        />
        <use
          href="#ginkgo-leaf"
          transform="translate(241 135) rotate(130) scale(.75)"
        />
        <use
          href="#ginkgo-leaf"
          transform="translate(97 19) rotate(-49) scale(.72)"
        />
      </svg>
      <div className={s.therapyGrid} data-extended={limit > initialCount}>
        <div className={s.heading} data-reveal="title">
          <p className={s.eyebrow}>The spa menu</p>
          <h2 id="therapies-title" className={s.title}>
            Signature <em>therapies</em>
          </h2>
        </div>
        <div className={s.portrait} data-reveal="photo" aria-hidden>
          <div className={s.mask}>
            {visible.map(({ slug, src, position }, i) => {
              // Keep the last image visible while the selection loads and fades in.
              if (i !== selected && i !== photo.current && i !== photo.previous)
                return null;
              return (
                <Image
                  key={slug}
                  alt=""
                  fill
                  sizes="(max-width: 760px) 90vw, (max-width: 2000px) 43vw, 860px"
                  src={"/bliss/" + src}
                  style={{ objectPosition: position }}
                  className={photo.current === i ? s.shown : ""}
                  onLoad={() => {
                    if (selected === i && photo.current !== i) {
                      setPhoto({ current: i, previous: photo.current });
                    }
                  }}
                />
              );
            })}
          </div>
          <Seal />
        </div>
        <div className={s.menu}>
          {visible.map(
            ({ slug, title, description, booking, src, position }, i) => {
              const active = expanded && i === selected;
              return (
                <div className={s.item} data-reveal="item" key={slug}>
                  <h3>
                    <button
                      className={s.choice}
                      aria-expanded={active}
                      aria-controls={"therapy-" + slug}
                      onClick={() => choose(i)}
                    >
                      <span className={s.thumb} aria-hidden>
                        <Image
                          src={"/bliss/" + src}
                          alt=""
                          fill
                          sizes="(max-width:760px) 38px, 52px"
                          style={{ objectPosition: position }}
                        />
                      </span>
                      {title}
                      <span className={s.toggle} aria-hidden />
                    </button>
                  </h3>
                  <div
                    className={s.details}
                    id={"therapy-" + slug}
                    aria-hidden={!active}
                    inert={!active}
                  >
                    <div>
                      <p>
                        {description}
                        {booking && (
                          <>
                            {" "}
                            <Link
                              href={"/services/" + slug}
                              prefetch={false}
                              className={s.more}
                            >
                              More about {title}
                            </Link>
                          </>
                        )}
                      </p>
                      <div className={s.facts}>
                        {booking && (
                          <Duration
                            item={booking}
                            minutes={
                              active && longSession && booking.extended
                                ? booking.extended.minutes
                                : booking.minutes
                            }
                            onChange={(min) =>
                              setLongSession(min !== booking.minutes)
                            }
                          />
                        )}
                        <button
                          className={s.enquire}
                          aria-label={
                            booking
                              ? "Enquire now about " + title
                              : "Plan your visit"
                          }
                          onClick={() =>
                            open(
                              booking
                                ? {
                                    treatment: booking,
                                    minutes: longSession
                                      ? booking.extended?.minutes
                                      : booking.minutes,
                                  }
                                : "booking",
                            )
                          }
                        >
                          {booking ? "Enquire now" : "Plan your visit"}{" "}
                          <ArrowUpRightIcon aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            },
          )}
          {treatments.length > initialCount && (
            <button
              className={s.all}
              onClick={(event) => toggleList(event.currentTarget)}
              data-collapse={remaining === 0}
            >
              {limit === initialCount
                ? "View all treatments"
                : remaining > 0
                  ? `View ${Math.min(remaining, batchSize)} more`
                  : "Show fewer"}
              <ArrowDownIcon aria-hidden />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
