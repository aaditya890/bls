"use client";
import { useState } from "react";

// The browser's own time field is drawn by the computer, not by us: the same
// form reads 14:45 on a Windows PC and 2:45 PM on a Mac. One list, with every
// time written out in full, says AM or PM on every machine. The hidden input
// carries the 24 hour value the server and the database already expect, and it
// carries it even when the list is closed, which a disabled list would not.

const pad = (n: number) => String(n).padStart(2, "0");

function spoken(clock: string) {
  const [hour, minute] = clock.split(":").map(Number);
  return (hour % 12 || 12) + ":" + pad(minute) + (hour < 12 ? " AM" : " PM");
}

// Five minute steps, right round the clock: finer than anyone books to, and
// short enough a list to scroll. A time off that grid — the minute a walk-in
// came through the door, or a booking taken before this list existed — is
// added back on its own, so no saved time is ever lost or quietly moved.
const grid = Array.from(
  { length: 288 },
  (_, i) => pad(Math.floor(i / 12)) + ":" + pad((i % 12) * 5),
);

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
  const times = !shown || grid.includes(shown) ? grid : [...grid, shown].sort();

  return (
    <>
      <select
        className="clock"
        data-clock={name}
        aria-label={label}
        required
        disabled={locked}
        value={shown}
        onChange={(event) => {
          if (value === undefined) setHeld(event.target.value);
          onChange?.(event.target.value);
        }}
      >
        <option value="" disabled>
          Choose a time
        </option>
        {times.map((clock) => (
          <option key={clock} value={clock}>
            {spoken(clock)}
          </option>
        ))}
      </select>
      <input type="hidden" name={name} value={shown} />
    </>
  );
}
