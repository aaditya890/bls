"use client";

import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { StarIcon } from "@phosphor-icons/react/dist/csr/Star";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import type { GuestQuote } from "../../config/content";
import { Playback } from "./Playback";
import { useReveal } from "./useReveal";
import s from "./Visit.module.css";

export function GuestSection({ children }: { children: ReactNode }) {
  const section = useReveal();
  return (
    <section ref={section} aria-labelledby="faq-title" className={s.guests}>
      <div className={s.grid}>{children}</div>
    </section>
  );
}

function GoogleMark() {
  return (
    <svg className={s.google} aria-hidden="true" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.05-3.72 1.05a6.6 6.6 0 0 1-6.17-4.56H2.15v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.83 14.07a6.7 6.7 0 0 1 0-4.14V7.09H2.15a11.03 11.03 0 0 0 0 9.82Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.85 6.09l3.68 2.84A6.6 6.6 0 0 1 12 5.37Z"
      />
    </svg>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className={s.stars} role="img" aria-label={value + " out of 5 stars"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon
          key={n}
          weight="fill"
          aria-hidden
          className={n > value ? s.empty : undefined}
        />
      ))}
    </span>
  );
}

export function GuestReview({
  reviews,
  profile,
  score,
  count,
}: {
  reviews: readonly GuestQuote[];
  count: number;
  profile: string;
  score: number;
}) {
  const { covered, paused } = useContext(Playback);
  const [index, select] = useState(0);
  const [visible, setVisible] = useState(false);
  const [stopped, stop] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const swipe = useRef<number | null>(null);
  const running = visible && !covered && !paused && !stopped;

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    function sync() {
      setVisible(inView && !document.hidden && !reduced.matches);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.5;
        sync();
      },
      { threshold: 0.5 },
    );
    observer.observe(card.current!);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => select((i) => (i + 1) % reviews.length),
      9000,
    );
    return () => window.clearTimeout(timer);
  }, [index, running, reviews.length]);

  function move(step: number) {
    select((i) => (i + step + reviews.length) % reviews.length);
  }
  return (
    <div
      id="reviews"
      ref={card}
      className={s.review}
      data-reveal="card"
      role="region"
      aria-labelledby="reviews-title"
      aria-roledescription="carousel"
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) stop(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className={s.reviewHead}>
        <GoogleMark />
        <h2 id="reviews-title">Google reviews</h2>
        <span>
          <StarIcon weight="fill" aria-hidden />
          {score} <small>({count})</small>
        </span>
      </div>
      <div
        className={s.slides}
        aria-live={running ? "off" : "polite"}
        aria-atomic="true"
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          swipe.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        onPointerUp={(e) => {
          if (!e.isPrimary || swipe.current === null) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 44) move(dx < 0 ? 1 : -1);
        }}
      >
        {reviews.map(({ name, stars, text }, i) => {
          const position = (i - index + reviews.length) % reviews.length;
          return (
            <figure
              key={name + i + (position === 1 ? "-second" : "")}
              aria-hidden={position > 1}
              data-second={position === 1}
            >
              <figcaption>
                <span className={s.avatar} aria-hidden="true">
                  {name[0].toUpperCase()}
                </span>
                <strong>{name}</strong>
                <Stars value={stars} />
              </figcaption>
              <blockquote>{text}</blockquote>
            </figure>
          );
        })}
      </div>
      <div className={s.reviewNav}>
        <a href={profile} target="_blank" rel="noopener noreferrer">
          View on Google <ArrowUpRightIcon aria-hidden />
        </a>
        {reviews.length > 1 && (
          <>
            <button aria-label="Previous review" onClick={() => move(-1)}>
              <ArrowLeftIcon aria-hidden />
            </button>
            <button aria-label="Next review" onClick={() => move(1)}>
              <ArrowRightIcon aria-hidden />
            </button>
            {!paused && (
              <button
                className={s.play}
                aria-label={stopped ? "Play reviews" : "Pause reviews"}
                onClick={() => stop(!stopped)}
              >
                {stopped ? (
                  <PlayIcon weight="fill" aria-hidden />
                ) : (
                  <PauseIcon weight="fill" aria-hidden />
                )}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
