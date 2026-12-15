import { useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { Dialog } from "./Dialog";

// Each marker is the midpoint of a dissolve in the 24-second film.
const chapters = [
  { start: 0, name: "The reception" },
  { start: 4, name: "The corridor" },
  { start: 10.4, name: "The wood suite" },
  { start: 16.8, name: "The green room" },
];
export default function Tour({
  city,
  close,
}: {
  city: string;
  close: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const previous = useRef<HTMLCanvasElement>(null);
  const progress = useRef<HTMLElement[]>([]);
  const [playing, setPlaying] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [seconds, setSeconds] = useState(0);
  function update(video: HTMLVideoElement) {
    const time = video.currentTime;
    const index = chapters.findLastIndex((c) => c.start <= time);
    setChapter(index);
    setSeconds(Math.floor(time));
    chapters.forEach(({ start }, i) => {
      const end = chapters[i + 1]?.start ?? 24;
      const ratio = Math.min(1, Math.max(0, (time - start) / (end - start)));
      progress.current[i]?.style.setProperty("--progress", ratio * 100 + "%");
    });
  }
  function jump(index: number) {
    const i = (index + chapters.length) % chapters.length;
    const video = player.current!;
    const canvas = previous.current!;
    if (
      i !== chapter &&
      video.readyState >= 2 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      canvas
        .getContext("2d")
        ?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.getAnimations().forEach((a) => a.cancel());
      canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 520,
        easing: "ease-in-out",
      });
    }
    video.currentTime = chapters[i].start + (i ? 0.8 : 0);
    update(video);
  }
  function toggle() {
    const video = player.current!;
    if (video.paused) video.play().catch(() => setPlaying(false));
    else video.pause();
  }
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
      <div className="reel">
        <video
          ref={player}
          autoPlay
          playsInline
          muted
          poster="/bliss/thumb0.jpg"
          src="/bliss/inside.mp4"
          onTimeUpdate={(e) => update(e.currentTarget)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={close}
        />
        <canvas ref={previous} aria-hidden width={720} height={1600} />
      </div>
      <button className="close" aria-label="Close film" onClick={close}>
        <XIcon aria-hidden />
      </button>
      <div className="caption">
        <small>Inside Bliss · {city}</small>
        <h2>{chapters[chapter].name}</h2>
        <div id="clips">
          {chapters.map(({ name }, i) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={chapter === i}
              onClick={() => jump(i)}
            >
              <img alt="" src={"/bliss/thumb" + i + ".jpg"} />
            </button>
          ))}
        </div>
        <div className="lines" aria-hidden>
          {chapters.map(({ name }, i) => (
            <i
              key={name}
              ref={(el) => {
                if (el) progress.current[i] = el;
              }}
            />
          ))}
        </div>
        <div className="time">
          <span id="elapsed">0:{String(seconds).padStart(2, "0")}</span>
          <span>0:24</span>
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
            onClick={toggle}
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
