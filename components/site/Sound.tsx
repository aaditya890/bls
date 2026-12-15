import { useEffect, useRef, useState, type CSSProperties } from "react";

const notes = [293.66, 440, 369.99, 329.63, 220, 293.66];
function chime(master: GainNode, frequency: number) {
  const ac = master.context;
  for (const harmonic of [1, 1.002, 2.008, 3.01]) {
    const tone = ac.createOscillator(),
      volume = ac.createGain(),
      now = ac.currentTime;
    tone.frequency.value = frequency * harmonic;
    volume.gain.value = 0;
    volume.gain.linearRampToValueAtTime(
      0.023 / (harmonic * harmonic),
      now + 0.28,
    );
    volume.gain.exponentialRampToValueAtTime(0.00001, now + 9);
    tone.connect(volume).connect(master);
    tone.start();
    tone.stop(now + 10);
  }
}

export default function Sound() {
  const [on, setOn] = useState(false);
  const master = useRef<GainNode | null>(null);
  const beat = useRef(0);
  useEffect(
    () => () => {
      void (master.current?.context as AudioContext | undefined)?.close();
    },
    [],
  );
  useEffect(() => {
    const gain = master.current;
    if (!gain) return;
    gain.gain.setTargetAtTime(on ? 1 : 0, gain.context.currentTime, 0.08);
    if (!on) return;
    const play = () => chime(gain, notes[beat.current++ % notes.length]);
    play();
    const timer = setInterval(play, 3600);
    return () => clearInterval(timer);
  }, [on]);
  function toggle() {
    if (!window.AudioContext) return;
    if (!master.current) {
      const ac = new AudioContext();
      master.current = ac.createGain();
      master.current.connect(ac.destination);
    }
    if (!on)
      void (master.current.context as AudioContext)
        .resume()
        .catch(() => setOn(false));
    setOn(!on);
  }
  return (
    <button
      id="sound"
      aria-label="Ambient sound"
      aria-pressed={on}
      onClick={toggle}
    >
      <b>
        {[6, 13, 21, 12, 17, 9, 5].map((h, i) => (
          <i
            key={h}
            style={{ "--h": h + "px", "--d": -i * 0.17 + "s" } as CSSProperties}
          />
        ))}
      </b>
      <span>{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
