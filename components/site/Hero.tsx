"use client";
import Image from "next/image";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { Playback } from "./Playback";
import Sound from "./Sound";

const scenes = [
  { file: "flow", label: "Back massage" },
  { file: "touch", label: "Hand massage" },
  { file: "dhara", label: "Ayurvedic oil ritual" },
];

export default function Hero({
  children,
  maintenance,
}: {
  children: ReactNode;
  maintenance: boolean;
}) {
  const { paused, pause, covered, open } = useContext(Playback);
  const [active, select] = useState(0);
  const [visible, setVisible] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const videos = useRef<HTMLVideoElement[]>([]);
  const bars = useRef<HTMLButtonElement[]>([]);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function motion() {
      pause(reduced.matches);
    }
    let inView = false;
    function visibility() {
      setVisible(inView && !document.hidden);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      visibility();
    });
    observer.observe(hero.current!);
    motion();
    reduced.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [pause]);
  useEffect(() => {
    const video = videos.current[active];
    if (paused || covered || !visible) return;
    let current = true;
    video.muted = true;
    video.playbackRate = 0.9;
    video.play().catch(() => {
      if (current) pause(true);
    });
    return () => {
      current = false;
      video.pause();
    };
  }, [active, paused, covered, visible, pause]);

  function choose(index: number) {
    bars.current.forEach((bar) => bar.style.setProperty("--played", "0"));
    videos.current[index].currentTime = 0;
    select(index);
  }
  return (
    <section ref={hero} className="hero" aria-labelledby="hero-title">
      <div id="visual" aria-hidden="true">
        {scenes.map(({ file }, i) => (
          <video
            key={file}
            ref={(el) => {
              if (el) videos.current[i] = el;
            }}
            muted
            playsInline
            className={i === active ? "current" : ""}
            poster={i === active ? "/bliss/" + file + ".jpg" : undefined}
            src={"/bliss/" + file + ".mp4"}
            preload="none"
            onEnded={() => {
              if (active === i) choose((i + 1) % scenes.length);
            }}
            onTimeUpdate={({ currentTarget: v }) => {
              if (i === active)
                bars.current[i]?.style.setProperty(
                  "--played",
                  String(v.currentTime / v.duration || 0),
                );
            }}
          />
        ))}
      </div>
      <div className="veil" />
      {children}
      <div className="action">
        <p>Massage &amp; body therapies</p>
        <button
          id="discover"
          onClick={() => open(maintenance ? "booking" : "treatments")}
        >
          {maintenance ? "Plan your visit" : "Explore treatments"}{" "}
          <i>
            <ArrowRightIcon aria-hidden />
          </i>
        </button>
      </div>
      <footer>
        <button id="tour" onClick={() => open("tour")}>
          <span className="teaser">
            {[1, 2, 3].map((i) => (
              <Image
                key={i}
                alt=""
                src={"/bliss/thumb" + i + ".jpg"}
                width={34}
                height={75}
                sizes="(max-width:700px) 23px, 34px"
              />
            ))}
            <i>
              <PlayIcon weight="fill" aria-hidden />
            </i>
          </span>
          <span>
            Inside Bliss<small>Watch tour · 0:24</small>
          </span>
        </button>
        <div className="scenes" role="group" aria-label="Massage film scenes">
          {scenes.map(({ label }, i) => (
            <button
              key={label}
              aria-label={label}
              aria-pressed={active === i}
              ref={(el) => {
                if (el) bars.current[i] = el;
              }}
              onClick={() => choose(i)}
            />
          ))}
        </div>
        <div className="ctrl">
          <Sound />
          <button
            id="motion"
            aria-label={paused ? "Play animation" : "Pause animation"}
            onClick={() => pause(!paused)}
          >
            {paused ? (
              <PlayIcon weight="fill" aria-hidden />
            ) : (
              <PauseIcon weight="fill" aria-hidden />
            )}
          </button>
        </div>
      </footer>
    </section>
  );
}
