"use client";
import { useEffect, useState } from "react";

// The browser's own time field is drawn by the computer, not by us: the same
// form reads 14:45 on a Windows PC and 2:45 PM on a Mac. These three lists say
// AM or PM on every machine. The hidden input carries the 24 hour value the
// server and the database already expect, so nothing behind the form changes.

const pad = (n: number) => String(n).padStart(2, "0");
const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));
const minutes = Array.from({ length: 60 }, (_, i) => pad(i));

type Parts = { hour: string; minute: string; half: string };

function split(clock: string): Parts {
  const found = /^(\d\d):(\d\d)$/.exec(clock);
  if (!found) return { hour: "", minute: "", half: "" };
  const hour = Number(found[1]);
  return {
    hour: String(hour % 12 || 12),
    minute: found[2],
    half: hour < 12 ? "AM" : "PM",
  };
}

function join({ hour, minute, half }: Parts) {
  if (!hour || !minute || !half) return "";
  return pad((Number(hour) % 12) + (half === "PM" ? 12 : 0)) + ":" + minute;
}

export function ClockField({
  name,
  label,
  value,
  defaultValue = "",
  onChange,
  locked = false,
}: {
  name: string;
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (clock: string) => void;
  locked?: boolean;
}) {
  const [held, setHeld] = useState(value ?? defaultValue);
  const shown = value ?? held;
  const [parts, setParts] = useState(() => split(shown));
  // Follow a time set from elsewhere, such as the out time that moves with the
  // in time, without discarding a half-finished pick of our own.
  useEffect(() => {
    setParts((old) => (join(old) === shown ? old : split(shown)));
  }, [shown]);

  const change = (patch: Partial<Parts>) => {
    const next = { ...parts, ...patch };
    setParts(next);
    const clock = join(next);
    if (value === undefined) setHeld(clock);
    onChange?.(clock);
  };

  return (
    <span className="clock">
      <select
        aria-label={label + " hour"}
        required
        disabled={locked}
        value={parts.hour}
        onChange={(e) => change({ hour: e.target.value })}
      >
        <option value="" disabled />
        {hours.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <select
        aria-label={label + " minute"}
        required
        disabled={locked}
        value={parts.minute}
        onChange={(e) => change({ minute: e.target.value })}
      >
        <option value="" disabled />
        {minutes.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label={label + " AM or PM"}
        required
        disabled={locked}
        value={parts.half}
        onChange={(e) => change({ half: e.target.value })}
      >
        <option value="" disabled />
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
      <input type="hidden" name={name} value={shown} />
    </span>
  );
}
