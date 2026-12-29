import type { Session } from "../../config/content";
import type { BookingOption } from "./Playback";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import { lengthOf } from "../../lib/length";
import s from "./Showcase.module.css";

export function Duration({
  item,
  minutes,
  onChange,
}: {
  item: BookingOption;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const options: Session[] = item.extended ? [item, item.extended] : [item];
  const selected = options.find((option) => option.minutes === minutes) ?? item;
  return (
    <div className={s.duration}>
      {item.extended ? (
        <div role="group" aria-label={"Duration for " + item.title}>
          {options.map((option) => (
            <button
              key={option.minutes}
              aria-pressed={selected.minutes === option.minutes}
              onClick={() => onChange(option.minutes)}
            >
              {option.minutes} min
            </button>
          ))}
        </div>
      ) : (
        <>
          <ClockIcon aria-hidden />
          {lengthOf(item)}
        </>
      )}
      {selected.price != null && (
        <span aria-live="polite">
          ₹{selected.price.toLocaleString("en-IN")}
        </span>
      )}
    </div>
  );
}
