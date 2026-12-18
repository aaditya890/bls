import { useEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { Dialog } from "./Dialog";

const chapters = [
  { start: 0, name: "The reception", image: "reception.jpg" },
  { start: 3, name: "The corridor", image: "hallway.webp" },
  { start: 10, name: "The wood suite", image: "suite.webp" },
  { start: 17, name: "The green room", image: "garden.webp" },
];
const duration = 24;

export default function Tour({
  city,
  close,
}: {
  city: string;
  close: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const progress = useRef<HTMLElement[]>([]);
  const elapsed = useRef(0);
  const [playing, setPlaying] = useState(true);
  const [chapter, setChapter] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [visible, setVisible] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);

  function jump(index: number) {
    const next = (index + chapters.length) % chapters.length;
    if (next === chapter) return;
    elapsed.current = 0;
    if (next === 0 && player.current) player.current.currentTime = 0;
    setChapter(next);
    setSeconds(chapters[next].start);
  }

  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const video = player.current!;
    const { start } = chapters[chapter];
    const length = (chapters[chapter + 1]?.start ?? duration) - start;
    const bar = progress.current[chapter];
    const isReception = chapter === 0 && !videoFailed;
    bar.style.setProperty("--played", String(elapsed.current / length));
    if (!playing || !visible) return;

    let cancelled = false;
    let frame: number;
    let last = performance.now();
    let shown = Math.floor(elapsed.current);
    if (isReception) {
      video.playbackRate = 2.2 / length; // 66 frames at 30 fps, played over 3 seconds
      video.play().catch(() => {
        if (!cancelled) setVideoFailed(true);
      });
    }

    // Follow the actual clip while it buffers. Still photos need no video seeks.
    function tick(now: number) {
      if (isReception) {
        elapsed.current = video.ended
          ? length
          : video.currentTime / video.playbackRate;
      } else {
        elapsed.current += Math.max(0, now - last) / 1000;
      }
      last = now;
      if (elapsed.current >= length) {
        if (chapter === chapters.length - 1) close();
        else jump(chapter + 1);
        return;
      }
      bar.style.setProperty("--played", String(elapsed.current / length));
      const whole = Math.floor(elapsed.current);
      if (whole !== shown) {
        shown = whole;
        setSeconds(start + whole);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      video.pause();
    };
  }, [chapter, playing, visible, videoFailed, close]);

  return (
    <Dialog
      id="film"
      label="Inside Bliss"
      close={close}
      onSwipe={(direction) => jump(chapter - direction)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") jump(chapter - 1);
        if (e.key === "ArrowRight") jump(chapter + 1);
      }}
    >
      <div className="reel" aria-hidden="true">
        {chapters.map(({ image }, i) => (
          <div key={image} className="shot" data-current={chapter === i}>
            <img
              alt=""
              src={"/bliss/" + image}
              decoding="async"
              style={{
                backgroundImage: i
                  ? "url(/bliss/thumb" + i + ".jpg)"
                  : undefined,
              }}
            />
            {i === 0 && (
              <video
                ref={player}
                playsInline
                muted
                preload="auto"
                poster="/bliss/reception.jpg"
                src="/bliss/reception.mp4"
                onError={() => setVideoFailed(true)}
                hidden={videoFailed}
              />
            )}
          </div>
        ))}
      </div>
      <button className="close" aria-label="Close film" onClick={close}>
        <XIcon aria-hidden />
      </button>
      <div className="caption">
        <small>Inside Bliss · {city}</small>
        <h2 aria-live="polite">
          <span key={chapter}>{chapters[chapter].name}</span>
        </h2>
        <div id="clips">
          {chapters.map(({ name, image }, i) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={chapter === i}
              onClick={() => jump(i)}
            >
              <img alt="" src={"/bliss/" + image} />
            </button>
          ))}
        </div>
        <div className="lines" aria-hidden>
          {chapters.map(({ name }, i) => (
            <i
              data-status={
                i < chapter ? "done" : i === chapter ? "active" : "pending"
              }
              key={name}
              ref={(el) => {
                if (el) progress.current[i] = el;
              }}
            />
          ))}
        </div>
        <div className="time">
          <span id="elapsed">0:{String(seconds).padStart(2, "0")}</span>
          <span>0:{duration}</span>
        </div>
        <div className="controls">
          <button
            id="prev"
            aria-label="Previous clip"
            onClick={() => jump(chapter - 1)}
          >
            <ArrowLeftIcon aria-hidden />
          </button>
          <button
            id="hold"
            aria-label={playing ? "Pause tour" : "Play tour"}
            onClick={() => setPlaying((value) => !value)}
          >
            {playing ? (
              <PauseIcon weight="fill" aria-hidden />
            ) : (
              <PlayIcon weight="fill" aria-hidden />
            )}
          </button>
          <button
            id="next"
            aria-label="Next clip"
            onClick={() => jump(chapter + 1)}
          >
            <ArrowRightIcon aria-hidden />
          </button>
        </div>
      </div>
    </Dialog>
  );
}
