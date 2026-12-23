"use client";
import { useContext, useState, useRef, useEffect, type ReactNode } from "react";
import { spaDate } from "../../lib/spaDate";
import { requestVisit } from "./request";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import s from "./Appointment.module.css";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { PhoneIcon } from "@phosphor-icons/react/dist/csr/Phone";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/csr/FlowerLotus";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Playback } from "./Playback";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { Dialog } from "./Dialog";
import type { Business } from "../../config/site";

function Lotus() {
  return (
    <svg
      className={s.lotus}
      viewBox="0 0 280 118"
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <circle
        cx="140"
        cy="71"
        r="53"
        fill="currentColor"
        fillOpacity=".07"
        stroke="none"
      />
      <path opacity=".55" strokeDasharray="1 4" d="M78 74a62 62 0 0 1 124 0" />
      <path opacity=".5" d="M8 92h82m100 0h82M32 99h60m96 0h60M89 111h102" />
      <ellipse cx="140" cy="96" rx="64" ry="7" opacity=".65" />
      <g strokeWidth="1.4" strokeLinejoin="round" fill="var(--surface)">
        {[-1, 1].map((side) => (
          <g key={side} transform={"translate(140 94) scale(" + side + " 1)"}>
            <path d="M0 0Q-43 5 -64 -27Q-17 -31 0 0Z" />
            <path d="M0 0Q-40 -8 -40 -55Q-4 -42 0 0Z" />
            <path d="M-8 -6Q-26 -21 -35 -46M-18 -6L-53 -23" opacity=".55" />
            <path
              fill="currentColor"
              stroke="none"
              d="M-85 -47q1 10 8 10q-7 0 -8 10q-1 -10 -8 -10q7 0 8 -10"
            />
          </g>
        ))}
        <path d="M140 94Q105 62 140 21Q175 62 140 94Z" />
        <path
          d="M140 92Q122 60 140 32Q158 60 140 92Z"
          fill="currentColor"
          fillOpacity=".14"
          strokeWidth=".8"
        />
      </g>
    </svg>
  );
}

function useSpaDate(initial: string) {
  const [today, setToday] = useState(initial);
  useEffect(() => {
    // The cached home page may have been rendered before midnight in Raipur.
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const day = spaDate();
      setToday(day);
      const nextDay = Date.parse(day + "T00:00:00+05:30") + 86_400_000;
      timer = window.setTimeout(sync, Math.max(1000, nextDay - Date.now()));
    }
    sync();
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return today;
}

const weekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});
const fullDay = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "full",
  timeZone: "UTC",
});
function Week({
  today,
  value,
  choose,
  disabled,
}: {
  today: string;
  value: string;
  choose: (day: string) => void;
  disabled: boolean;
}) {
  return (
    <div role="group" aria-label="Quick date selection" className={s.week}>
      {Array.from({ length: 7 }, (_, index) => {
        const day = new Date(today);
        day.setUTCDate(day.getUTCDate() + index);
        const iso = day.toISOString().slice(0, 10);
        return (
          <button
            type="button"
            key={iso}
            disabled={disabled}
            onClick={() => choose(iso)}
            aria-label={fullDay.format(day)}
            aria-pressed={value === iso}
          >
            {index === 0 ? "Today" : weekday.format(day)}
            <strong>{day.getUTCDate()}</strong>
          </button>
        );
      })}
    </div>
  );
}

export function AppointmentButton({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const { open } = useContext(Playback);
  return (
    <button
      type="button"
      className={className}
      id={id}
      aria-haspopup="dialog"
      onClick={() => open("appointment")}
    >
      {children}
    </button>
  );
}
export function AppointmentDialog({
  site,
  initialService,
  close,
}: {
  site: Business;
  initialService: string;
  close: () => void;
}) {
  return (
    <Dialog id="reservation" label="Book an appointment" close={close}>
      <button
        type="button"
        className={"close " + s.dismiss}
        onClick={close}
        aria-label="Close appointment"
      >
        <XIcon aria-hidden />
      </button>
      <Appointment
        modal
        initialService={initialService}
        location={site.neighbourhood + " · " + site.city}
        phone={site.phone}
        whatsapp={site.whatsapp}
        today={spaDate()}
      />
    </Dialog>
  );
}
function Receipt({ when }: { when: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <div className={s.receipt}>
      <svg
        viewBox="0 0 120 120"
        className={s.seal}
        fill="none"
        stroke="currentColor"
        aria-hidden
      >
        <circle
          cx="60"
          cy="60"
          r="39"
          fill="currentColor"
          fillOpacity=".08"
          stroke="none"
        />
        <circle
          className={s.halo}
          cx="60"
          cy="60"
          r="40"
          pathLength="1"
          strokeWidth="1.6"
          transform="rotate(-90 60 60)"
        />
        <path
          className={s.tick}
          d="m43 61 11 11 24-25"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
        />
        <g className={s.rays} fill="currentColor" stroke="none">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <path
              key={angle}
              transform={"rotate(" + angle + " 60 60)"}
              d="M60 0q0 8 5 9-5 1-5 8 0-7-5-8 5-1 5-9"
            />
          ))}
        </g>
      </svg>
      <h3 tabIndex={-1} ref={heading}>
        Request received
      </h3>
      <p className={s.when}>{when}</p>
      <p>We’ll call you to confirm this time.</p>
    </div>
  );
}

export function Appointment({
  modal = false,
  initialService = "",
  today: initialDay,
  whatsapp,
  phone,
  location,
}: {
  modal?: boolean;
  initialService?: string;
  today: string;
  whatsapp: string;
  phone: string;
  location: string;
}) {
  const today = useSpaDate(initialDay);
  const { services } = useContext(Playback);
  const [options, setOptions] = useState(services);
  const [service, setService] = useState(initialService);
  const selected = options.find((item) => item.slug === service);
  const unavailable = !!service && !selected;
  const lastRefresh = useRef(0);
  // The shared navbar can outlive page changes. Refresh only when booking is used.
  function refreshOptions() {
    if (Date.now() - lastRefresh.current < 30_000) return;
    lastRefresh.current = Date.now();
    fetch("/api/service-options", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw Error("Service list unavailable");
        const choices = await response.json();
        if (Array.isArray(choices)) setOptions(choices);
      })
      .catch(() => {
        // Keep the SSR list. Supabase validates publication again on submission.
        lastRefresh.current = 0;
      });
  }
  useEffect(() => {
    if (modal) refreshOptions();
  }, [modal]);
  const [date, setDate] = useState("");
  const [status, set] = useState("");
  const [when, setWhen] = useState("");
  const [draft, setDraft] = useState("");
  const id = modal ? "reservation-form" : "appointment";
  const busy = status === "sending";
  const sent = status === "sent";
  const sending = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const error =
    busy || sent
      ? ""
      : status ||
        (unavailable ? "Choose another service or select No preference." : "");
  useEffect(() => {
    if (error) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [error]);
  return (
    <section
      className={modal ? s.appointment + " " + s.modal : s.appointment}
      id={id}
      aria-labelledby={id + "-title"}
    >
      <div className={s.intro}>
        <Lotus />
        <div className={s.label}>{location}</div>
        <h2 className={s.title} id={id + "-title"}>
          Book an <em>appointment</em>
        </h2>
        {!sent && (
          <p>Pick a date and time. We’ll call to confirm your visit.</p>
        )}
        <div className={s.hours}>
          <ClockIcon aria-hidden />
          Daily · 11 AM – 10 PM IST
        </div>
      </div>
      {sent ? (
        <div className={s.request}>
          <Receipt when={when} />
        </div>
      ) : (
        <form
          aria-busy={busy}
          onFocus={refreshOptions}
          className={s.request}
          onSubmit={async (e) => {
            e.preventDefault();
            if (sending.current || unavailable) return;
            sending.current = true;
            const form = e.currentTarget;
            const data = new FormData(form);
            setDraft("");
            set("sending");
            try {
              const result = await requestVisit(data).catch(
                () => "unavailable" as const,
              );
              if (result === "unavailable") {
                setDraft(
                  "Hello Bliss Spa, could you check my request for " +
                    (selected?.title || "an appointment") +
                    " for " +
                    data.get("date") +
                    " at " +
                    data.get("time") +
                    " IST. Name: " +
                    data.get("name") +
                    ". Phone: " +
                    data.get("phone"),
                );
                set(
                  "We couldn’t verify your request. Please check with us before sending it again.",
                );
                return;
              }
              if (result === "sent") {
                const slot = new Date(
                  String(data.get("date")) +
                    "T" +
                    String(data.get("time")).slice(0, 5) +
                    ":00+05:30",
                );
                setWhen(
                  (selected ? selected.title + " · " : "") +
                    new Intl.DateTimeFormat("en-IN", {
                      timeZone: "Asia/Kolkata",
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(slot) +
                    " IST",
                );
                form.reset();
                setDate("");
              }
              if (
                result ===
                "That service is no longer available. Please change your selection."
              ) {
                lastRefresh.current = 0;
                refreshOptions();
              }
              set(result);
            } finally {
              sending.current = false;
            }
          }}
          onChange={() => {
            if (!busy) {
              set("");
              setDraft("");
            }
          }}
        >
          <label>
            <span>
              <UserIcon aria-hidden /> Name
            </span>
            <input
              readOnly={busy}
              required
              name="name"
              autoComplete="name"
              placeholder="Full name"
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            <span>
              <PhoneIcon aria-hidden /> Phone
            </span>
            <input
              readOnly={busy}
              required
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="Mobile number"
              maxLength={18}
            />
          </label>
          <label className={s.service}>
            <span>
              <FlowerLotusIcon aria-hidden /> Service <em>Optional</em>
            </span>
            <select
              name="service"
              value={service}
              disabled={busy}
              aria-invalid={unavailable}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">No preference</option>
              {unavailable && (
                <option value={service} disabled>
                  Unavailable · Choose another service
                </option>
              )}
              {options.map(({ slug, title }) => (
                <option key={slug} value={slug}>
                  {title}
                </option>
              ))}
            </select>
            <CaretDownIcon aria-hidden />
          </label>
          <Week
            today={today}
            value={date}
            disabled={busy}
            choose={(day) => {
              setDate(day);
              set("");
              setDraft("");
            }}
          />
          <label>
            <span>
              <CalendarBlankIcon aria-hidden /> Date
            </span>
            <input
              readOnly={busy}
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              name="date"
              min={today}
            />
          </label>
          <label>
            <span>
              <ClockIcon aria-hidden /> Time (IST)
            </span>
            <input
              readOnly={busy}
              required
              type="time"
              name="time"
              min="11:00"
              max="21:59"
            />
          </label>
          <button
            className={s.submit}
            disabled={busy || unavailable}
            type="submit"
          >
            {busy ? (
              <>
                <span aria-hidden className={s.spinner} />
                Sending request…
              </>
            ) : (
              <>
                Request appointment <ArrowUpRightIcon aria-hidden />
              </>
            )}
          </button>
          {error && (
            <div className={s.feedback} ref={feedback}>
              <div role="alert">{error}</div>
              {draft && (
                <div className={s.retry}>
                  {whatsapp && (
                    <a
                      href={whatsapp + "?text=" + encodeURIComponent(draft)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Continue on WhatsApp ↗
                    </a>
                  )}
                  {phone && <a href={"tel:" + phone}>Call the spa</a>}
                </div>
              )}
            </div>
          )}
          <small className={s.privacy}>
            We’ll use these details to arrange your visit.{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </small>
        </form>
      )}
    </section>
  );
}
