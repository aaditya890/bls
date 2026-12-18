"use client";

import Image from "next/image";
import { useContext, useEffect, useRef, useState } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { HandHeartIcon } from "@phosphor-icons/react/dist/csr/HandHeart";
import { DropIcon } from "@phosphor-icons/react/dist/csr/Drop";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/csr/FlowerLotus";
import { Playback } from "./Playback";
import { useReveal } from "./useReveal";
import shared from "./Showcase.module.css";
import s from "./Difference.module.css";

const details = [
  {
    icon: HandHeartIcon,
    label: "Therapists",
    image: "hands",
    lead: "Expert",
    accent: "therapists",
    copy: "Tell your therapist where you feel tense and how much pressure you prefer.",
  },
  {
    icon: DropIcon,
    label: "Oils",
    image: "oils",
    lead: "Premium",
    accent: "oils",
    copy: "Choose a fragrance you like, or ask for an unscented massage oil.",
  },
  {
    icon: ShieldCheckIcon,
    label: "Hygiene",
    image: "linen",
    lead: "Fresh",
    accent: "linens",
    copy: "We prepare your room with fresh linens and clean towels before every session.",
  },
  {
    icon: FlowerLotusIcon,
    label: "Ambience",
    image: "ambience",
    lead: "A quieter",
    accent: "space",
    copy: "Warm wood and soft lighting help you settle in before your massage begins.",
  },
];

export default function Difference() {
  const section = useReveal();
  const { paused, covered } = useContext(Playback);
  const [active, select] = useState(0);
  const [stopped, stop] = useState(false);
  const [visible, setVisible] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const running = visible && !covered && !paused && !stopped;

  useEffect(() => {
    let inView = false;
    function sync() {
      setVisible(inView && !document.hidden);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.35;
        sync();
      },
      { threshold: 0.35 },
    );
    observer.observe(section.current!);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [section]);

  function move(step: number) {
    select((i) => (i + step + details.length) % details.length);
  }

  return (
    <section
      ref={section}
      id="difference"
      className={s.section}
      aria-labelledby="difference-title"
      aria-roledescription="carousel"
    >
      <div
        className={s.stage}
        data-reveal="title"
        data-running={running}
        onTouchStart={({ touches }) => {
          touch.current =
            touches.length === 1
              ? { x: touches[0].clientX, y: touches[0].clientY }
              : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!touch.current) return;
          const dx = changedTouches[0].clientX - touch.current.x;
          const dy = changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5))
            move(dx < 0 ? 1 : -1);
        }}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) stop(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        <div className={s.feature}>
          <h2 className={shared.eyebrow} id="difference-title">
            The Bliss difference
          </h2>
          <div
            className={s.slides}
            aria-live={running ? "off" : "polite"}
            aria-atomic="true"
          >
            {details.map(({ lead, accent, copy }, i) => (
              <div key={lead} aria-hidden={active !== i}>
                <h3>
                  {lead} <em>{accent}.</em>
                </h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
          <div
            className={s.controls}
            role="group"
            aria-label="Explore the Bliss difference"
          >
            <button
              className={s.arrow}
              onClick={() => move(-1)}
              aria-label="Previous detail"
            >
              <CaretLeftIcon aria-hidden />
            </button>
            <div className={s.choices}>
              {details.map(({ label, icon: Icon }, i) => (
                <button
                  key={label}
                  aria-pressed={active === i}
                  onClick={() => select(i)}
                >
                  <Icon
                    aria-hidden
                    weight={active === i ? "duotone" : "light"}
                  />
                  {label}
                </button>
              ))}
            </div>
            <button
              className={s.arrow}
              onClick={() => move(1)}
              aria-label="Next detail"
            >
              <CaretRightIcon aria-hidden />
            </button>
          </div>
        </div>
        <div className={s.visual}>
          <div className={s.photos} aria-hidden="true">
            {details.map(({ image }, i) => (
              <Image
                key={image}
                data-current={active === i}
                data-scene={image}
                fill
                sizes="(max-width: 760px) 124vw, (max-width: 1080px) 800px, (max-width: 2080px) 74vw, 1520px"
                alt=""
                src={"/bliss/difference-" + image + ".webp"}
                draggable={false}
              />
            ))}
          </div>
          <span className={s.ornament} aria-hidden="true" />
          {!paused && (
            <button
              className={s.toggle}
              onClick={() => stop(!stopped)}
              aria-label={stopped ? "Play spa details" : "Pause spa details"}
            >
              <svg className={s.timer} viewBox="0 0 48 48" aria-hidden="true">
                <circle
                  key={active}
                  cx="24"
                  cy="24"
                  r="23"
                  pathLength="1"
                  onAnimationEnd={() => move(1)}
                />
              </svg>
              {stopped ? (
                <PlayIcon weight="fill" aria-hidden />
              ) : (
                <PauseIcon weight="fill" aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
