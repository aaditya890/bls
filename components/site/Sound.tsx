"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export default function Sound() {
  const [on, setOn] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const track = audio.current!;
    function pauseWhenHidden() {
      if (document.hidden) track.pause();
    }
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      track.pause();
    };
  }, []);

  function toggle() {
    const track = audio.current!;
    if (track.paused) {
      setOn(true);
      void track.play().catch(() => setOn(!track.paused));
    } else {
      track.pause();
      setOn(false);
    }
  }

  return (
    <>
      <audio
        hidden
        ref={audio}
        preload="none"
        loop
        src="/bliss/welcome.m4a"
        onPause={() => setOn(false)}
        onPlaying={() => setOn(true)}
        onError={() => setOn(false)}
      />
      <button
        id="sound"
        aria-label="Welcome to Bliss Spa music"
        aria-pressed={on}
        onClick={toggle}
      >
        <b>
          {[6, 13, 21, 12, 17, 9, 5].map((h, i) => (
            <i
              key={h}
              style={
                { "--h": h + "px", "--d": -i * 0.17 + "s" } as CSSProperties
              }
            />
          ))}
        </b>
        <span>{on ? "Sound on" : "Sound off"}</span>
      </button>
    </>
  );
}
