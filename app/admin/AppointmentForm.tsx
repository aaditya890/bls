"use client";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { bookAppointment, lookupGuests, loadTherapists } from "./actions";
import { done, Edit, Modal, useSave } from "./Controls";
import {
  href,
  localTime,
  rooms,
  labels,
  methods,
  unpaid,
  toPaise,
  rupees,
  type Guest,
  type Therapist,
} from "./model";

// Forty-five minutes after the In time, whatever the treatment runs to. The
// counter sets this deliberately and types its own out time when it differs.
function defaultExit(time: string) {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  const exit = (hours * 60 + minutes + 45) % 1440;
  return [Math.floor(exit / 60), exit % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

// Admin times are Raipur wall-clock values, even on a device in a different zone.
export function VisitFields({
  today,
  latest,
  date,
  time = "",
  outTime,
  withExit = false,
  walkIn = false,
}: {
  today?: string;
  latest?: string;
  date?: string;
  time?: string;
  outTime?: string;
  withExit?: boolean;
  walkIn?: boolean;
}) {
  const [start, setStart] = useState(() =>
    walkIn ? localTime(new Date().toISOString()) : time,
  );
  const [exit, setExit] = useState(outTime ?? defaultExit(start));
  const [custom, setCustom] = useState(false);
  const nextDay = !!exit && exit < start;
  return (
    <div className="stack">
      <div className={walkIn ? "pair" : withExit ? "visitTimes" : "pair"}>
        {!walkIn && (
          <label>
            Date
            <input
              type="date"
              name="date"
              required
              min={today}
              max={latest}
              defaultValue={date ?? today}
            />
          </label>
        )}
        <label>
          {withExit ? "In time (IST)" : "Time (IST)"}
          <input
            name="time"
            type="time"
            required
            readOnly={walkIn}
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              setExit(defaultExit(e.target.value));
              setCustom(false);
            }}
          />
        </label>
        {withExit && (
          <label>
            Out time{nextDay ? " (+1 day)" : ""}
            <input
              name="out_time"
              type="time"
              required
              value={exit}
              onChange={(e) => {
                setExit(e.target.value);
                setCustom(true);
              }}
            />
          </label>
        )}
      </div>
      {walkIn && !custom && (
        <input type="hidden" name="auto_exit" value="yes" />
      )}
      {withExit && exit && exit === start && (
        <small role="alert">Choose a different out time.</small>
      )}
    </div>
  );
}

function AmountField({
  label = "Visit amount (₹)",
  name = "amount",
  ...props
}: Pick<
  ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "min"
> & { label?: string; name?: string }) {
  return (
    <label>
      {label}
      <input
        name={name}
        type="number"
        inputMode="decimal"
        required
        min="0"
        max="999999999.99"
        step="0.01"
        {...props}
        placeholder="Enter amount"
      />
    </label>
  );
}

function RoomField({ value }: { value?: string | null }) {
  return (
    <label>
      Room no.
      <select name="room" defaultValue={value ?? ""}>
        <option value="">Unassigned</option>
        {rooms.map((room) => (
          <option key={room}>{room}</option>
        ))}
      </select>
    </label>
  );
}

function GuestSearch({
  phone,
  onPick,
}: {
  phone?: string;
  onPick: (g: Guest) => void;
}) {
  const [term, search] = useState(phone ?? "");
  const [list, update] = useState<Guest[]>([]);
  const [message, note] = useState("");
  useEffect(() => {
    let ignore = false;
    update([]);
    note("");
    if (term.trim().length < 2) return;
    const timer = setTimeout(async () => {
      try {
        if (!ignore) note("Searching…");
        const rows = (await lookupGuests(term)).filter(
          (g) => !phone || g.phone === phone,
        );
        if (!ignore) {
          update(rows);
          note(
            rows.length
              ? ""
              : phone
                ? ""
                : "No match. Enter new guest details below.",
          );
        }
      } catch {
        if (!ignore) note("Search unavailable. Please retry.");
      }
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [term, phone]);
  return (
    <div className="stack">
      {!phone && (
        <label>
          Returning guest
          <input
            type="search"
            autoComplete="off"
            placeholder="Name, phone or customer code"
            value={term}
            onChange={(e) => search(e.target.value)}
            maxLength={80}
          />
        </label>
      )}
      {phone && !!list.length && (
        <p>Link this request to a matching customer</p>
      )}
      {list.map((g) => (
        <button
          key={g.id}
          className="pick"
          type="button"
          onClick={() => onPick(g)}
        >
          <strong>{g.name}</strong>{" "}
          {g.code && <span className="recordCode">#{g.code}</span>}{" "}
          {g.phone ?? "No number"} · {g.visits} visits
        </button>
      ))}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
export function TherapistField({
  staff,
  more,
  initial,
}: {
  staff: Therapist[];
  more: boolean;
  initial?: string;
}) {
  const [extra, add] = useState<Therapist[]>([]);
  const [next, setNext] = useState(more ? 20 : 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const names = new Map([...staff, ...extra].map((t) => [t.id, t.name]));
  return (
    <div className="stack">
      <label>
        Therapist
        <select name="therapist" defaultValue={initial ?? ""}>
          <option value="">Unassigned</option>
          {!names.size && !initial && (
            <option disabled>No active therapists</option>
          )}
          {initial && !names.has(initial) && (
            <option value={initial}>Former staff · keep assignment</option>
          )}
          {Array.from(names, ([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {next > 0 && (
        <button
          type="button"
          className="outlineBtn"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            setError(false);
            try {
              const result = await loadTherapists(next);
              add((old) => old.concat(result.slice(0, 20)));
              setNext(result.length > 20 ? next + 20 : 0);
            } catch {
              setError(true);
            } finally {
              setLoading(false);
            }
          }}
        >
          {loading ? "Loading…" : "Load more therapists"}
        </button>
      )}
      {error && (
        <small role="alert">Could not load more names. Try again.</small>
      )}
    </div>
  );
}

export type Options = {
  today: string;
  options: { key: string; label: string; price: number }[];
  staff: Therapist[];
  hasMoreStaff: boolean;
  details: boolean;
  admin: boolean;
};
export function AppointmentForm({
  options,
  today,
  staff,
  hasMoreStaff,
  details,
  pendingId,
  phone,
  guest,
  preferredSession,
  date,
  time,
  goToList = false,
  completed: requestedCompletion = false,
  admin,
}: Options & {
  pendingId?: string;
  phone?: string;
  guest?: Guest;
  preferredSession?: string;
  date?: string;
  time?: string;
  goToList?: boolean;
  completed?: boolean;
}) {
  const completed = requestedCompletion && details;
  const [selected, pick] = useState(guest);
  const [visitStart] = useState(() =>
    completed ? localTime(new Date().toISOString()) : time,
  );
  const [walkIn, setWalkIn] = useState(false);
  const [key, choose] = useState(preferredSession ?? "");
  const { busy, begin, finish } = useSave();
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const session = options.find((o) => o.key === key);
  return (
    <form
      className="fields"
      aria-busy={busy}
      inert={busy}
      onChange={() => setNotice("")}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = begin(form);
        if (!data) return;
        setNotice("");
        try {
          const result = await bookAppointment(data);
          if (result.error) {
            setNotice(result.error);
            return;
          }
          done(form, completed ? "Visit completed" : "Appointment booked");
          if (goToList) router.replace(href("appointments"));
        } catch {
          setNotice("Connection interrupted. Refresh before retrying.");
        } finally {
          finish();
        }
      }}
    >
      {completed && <input type="hidden" name="entry" value="customer" />}
      {pendingId && <input type="hidden" name="pendingId" value={pendingId} />}
      {selected ? (
        <div className="chosenGuest">
          <input type="hidden" name="customer" value={selected.id} />
          <div>
            <strong>{selected.name}</strong>{" "}
            {selected.code && (
              <span className="recordCode">#{selected.code}</span>
            )}
            <small>
              {selected.phone ?? "No number"} · {selected.visits}{" "}
              {+selected.visits === 1 ? "visit" : "visits"}
            </small>
          </div>
          {!guest && (
            <button
              type="button"
              className="textLink"
              onClick={() => pick(undefined)}
            >
              Change
            </button>
          )}
        </div>
      ) : (
        <>
          <GuestSearch phone={phone} onPick={pick} />
          {!pendingId && <ContactFields name="" phone="" />}
        </>
      )}

      {!pendingId && !completed && (
        <label className="check">
          <input
            type="checkbox"
            name="walk_in"
            checked={walkIn}
            onChange={(e) => setWalkIn(e.target.checked)}
          />{" "}
          Walk-in now
        </label>
      )}
      {details ? (
        <VisitFields
          key={String(walkIn)}
          // The admin writes a visit down on whatever day it was or will be.
          today={admin ? undefined : today}
          latest={completed ? today : undefined}
          date={completed ? today : (date ?? today)}
          time={visitStart}
          walkIn={walkIn}
          withExit
        />
      ) : walkIn ? null : (
        <VisitFields today={today} date={date} time={time} />
      )}
      <label>
        Treatment
        <select
          name="session"
          value={key}
          onChange={(e) => choose(e.target.value)}
          required
        >
          <option value="" disabled>
            Choose a session
          </option>
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="price" value={session?.price ?? ""} />
      <div className={details ? "pair topAlign" : "stack"}>
        {details && <RoomField />}
        <TherapistField staff={staff} more={hasMoreStaff} />
      </div>
      <BookingPayment
        key={key}
        price={session?.price}
        details={details}
        request={!!pendingId}
      />
      {(!options.length || notice) && (
        <p role="alert">{notice || "No active treatments available."}</p>
      )}
      <button type="submit" disabled={busy || !session} className="primary">
        {busy
          ? "Saving…"
          : completed
            ? "Save completed visit"
            : pendingId
              ? "Confirm appointment"
              : walkIn
                ? "Save walk-in"
                : "Book appointment"}
      </button>
    </form>
  );
}

export function SplitFields({
  total,
  initial,
  onUseAmount,
}: {
  total: number;
  initial?: { cash: number; upi: number };
  onUseAmount?: (value: string) => void;
}) {
  const [amounts, setAmounts] = useState({
    cash: initial ? String(initial.cash / 100) : "",
    upi: initial ? String(initial.upi / 100) : "",
  });
  const cash = toPaise(amounts.cash);
  const upi = toPaise(amounts.upi);
  // Neither entry is a remainder: both are typed in full.
  const sum = cash && upi ? cash + upi : 0;
  const mismatch = sum > 0 && sum !== total;
  const message =
    sum > 99_999_999_999
      ? "The combined payment exceeds the maximum visit amount."
      : "Cash and UPI must add up to " + rupees(total) + ".";
  // The counter bargains, so what the guest hands over is the price; the menu
  // rate only starts the field off. Where the visit amount is still being
  // decided it follows the split, and the two can never disagree. On a visit
  // that is already saved there is no amount to move, so the sum has to match.
  // Write each sum once, so a value the amount field cannot hold leaves the
  // two disagreeing and the entries flagged, rather than looping.
  const carried = useRef(0);
  useEffect(() => {
    if (!onUseAmount || sum <= 0 || sum > 99_999_999_999) return;
    if (sum === total || carried.current === sum) return;
    carried.current = sum;
    onUseAmount(String(sum / 100));
  }, [onUseAmount, sum, total]);
  return (
    <div className="pair splitFields">
      {(["cash", "upi"] as const).map((side) => (
        <label key={side}>
          {labels[side]} (₹)
          <input
            name={side}
            type="number"
            inputMode="decimal"
            required
            min="0.01"
            max="999999999.99"
            step="0.01"
            placeholder="0.00"
            value={amounts[side]}
            onChange={(e) => {
              const value = e.currentTarget.value;
              setAmounts((prev) => ({ ...prev, [side]: value }));
            }}
            ref={(input) => {
              input?.setCustomValidity(mismatch ? message : "");
            }}
          />
        </label>
      ))}
      {mismatch && <small>{message}</small>}
    </div>
  );
}

// Payment starts with nothing chosen, and a visit with an amount cannot be
// saved until it is. "Not paid yet" is offered only where a website request is
// confirmed, since that guest has not come in yet.
export function PaymentFields({
  total,
  free = false,
  disabled = false,
  allowUnpaid = false,
  allowSplit = true,
  onUseAmount,
}: {
  total: number;
  free?: boolean;
  disabled?: boolean;
  allowUnpaid?: boolean;
  allowSplit?: boolean;
  onUseAmount?: (value: string) => void;
}) {
  const [method, choose] = useState("");
  // Keep both entries mounted while the visit amount is being retyped.
  const editingSplit = method === "split" && allowSplit && !!onUseAmount;
  const payable = !disabled && (total > 0 || editingSplit);
  const canSplit = allowSplit && (total >= 2 || editingSplit);
  const selected = payable && (method !== "split" || canSplit) ? method : "";
  return (
    <>
      <label>
        Payment type
        <select
          name="paid_by"
          value={selected}
          onChange={(e) => choose(e.currentTarget.value)}
          required
          disabled={!payable}
        >
          <option value="" disabled>
            {free ? "No charge" : "Choose type"}
          </option>
          {methods.map((m) => (
            <option key={m} value={m}>
              {labels[m]}
            </option>
          ))}
          {canSplit && <option value="split">Cash + UPI</option>}
          {allowUnpaid && <option value={unpaid}>Not paid yet</option>}
        </select>
      </label>
      {selected === "split" && (
        <SplitFields total={total} onUseAmount={onUseAmount} />
      )}
    </>
  );
}

function BookingPayment({
  price,
  details,
  request,
}: {
  price?: number;
  details: boolean;
  request: boolean;
}) {
  const [amount, setAmount] = useState(price?.toString() ?? "");
  const total = toPaise(amount) ?? 0;
  return (
    <div className="pair">
      {details ? (
        <AmountField
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
        />
      ) : (
        <div className="bar">
          <span>Visit amount</span>
          <strong>{price !== undefined ? rupees(total) : "—"}</strong>
        </div>
      )}
      <PaymentFields
        total={total}
        free={price !== undefined && toPaise(amount) === 0}
        disabled={price === undefined}
        allowUnpaid={request}
        allowSplit={details}
        onUseAmount={details ? setAmount : undefined}
      />
    </div>
  );
}

// Collecting on a saved visit: the guest may hand over more or less than the
// visit was written at, and what they hand over is what it settles at.
export function CollectPayment({ due }: { due: number }) {
  const [amount, setAmount] = useState(String(due / 100));
  const total = toPaise(amount) ?? 0;
  return (
    <div className="pair">
      <AmountField
        label="Amount taken (₹)"
        name="taken"
        min="0.01"
        value={amount}
        onChange={(e) => setAmount(e.currentTarget.value)}
      />
      <PaymentFields total={total} onUseAmount={setAmount} />
    </div>
  );
}

export function ContactFields({
  name,
  phone,
  needsPhone = false,
}: {
  name: string;
  phone: string | null;
  needsPhone?: boolean;
}) {
  return (
    <div className="pair">
      <label>
        Full name
        <input
          name="name"
          autoComplete="off"
          required
          minLength={2}
          maxLength={80}
          defaultValue={name}
        />
      </label>
      <label>
        {needsPhone ? "Phone" : "Phone (optional)"}
        <span className="phoneField">
          <span aria-hidden="true">🇮🇳 +91</span>
          <input
            inputMode="tel"
            placeholder="10-digit mobile"
            type="tel"
            name="phone"
            autoComplete="off"
            required={needsPhone}
            maxLength={18}
            defaultValue={phone ?? ""}
          />
        </span>
      </label>
    </div>
  );
}

type EditorProps = {
  id: string;
  revision: string | null;
  name: string;
  phone: string;
  linked: boolean;
  current: string;
  date: string;
  time: string;
  movable: boolean;
  outTime?: string;
  room?: string | null;
  amount: number | null;
  receipt?: string;
  staffId: string | null;
  choices: Options;
};

export function VisitEditor(props: EditorProps) {
  return (
    <Modal
      label="Edit appointment"
      title={"Edit appointment · " + props.name}
      action="edit"
    >
      <EditVisitFields {...props} />
    </Modal>
  );
}

// Remount the selected treatment and amount every time the dialog opens.
function EditVisitFields({
  id,
  revision,
  name,
  phone,
  linked,
  current,
  date,
  time,
  movable,
  outTime,
  room,
  amount,
  receipt,
  staffId,
  choices,
}: EditorProps) {
  const [treatment, setTreatment] = useState("");
  const details = choices.details && linked;
  const rate = treatment
    ? Number(treatment.split("/")[2])
    : (amount ?? 0) / 100;

  return (
    <Edit
      kind="visit"
      id={id}
      submit="Save appointment"
      notice="Appointment updated"
    >
      <input type="hidden" name="operation" value="edit" />
      <input type="hidden" name="revision" value={revision ?? ""} />
      {linked && !details ? (
        <div className="selection">
          <strong>
            {name} · {phone || "No number"}
          </strong>
        </div>
      ) : (
        <ContactFields name={name} phone={phone} needsPhone={!linked} />
      )}

      {(movable || details) && (
        <>
          <input type="hidden" name="previous_slot" value={date + "T" + time} />
          <VisitFields
            today={
              details && choices.admin
                ? undefined
                : date < choices.today
                  ? date
                  : choices.today
            }
            withExit={details}
            outTime={outTime}
            date={date}
            time={time}
          />
        </>
      )}
      {linked ? (
        <>
          <label>
            Treatment
            <select
              name="session"
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
            >
              <option value="">{current}</option>
              {choices.options.map((opt) => (
                <option key={opt.key} value={opt.key + "/" + opt.price}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <div className={details ? "pair topAlign" : "stack"}>
            {details && <RoomField value={room} />}
            <TherapistField
              staff={choices.staff}
              more={choices.hasMoreStaff}
              initial={staffId ?? undefined}
            />
          </div>
          {details && (
            <div className="pair">
              <AmountField key={treatment} defaultValue={rate ?? ""} />
              {receipt && choices.admin && (
                <label className="check">
                  <input
                    type="checkbox"
                    name="correct_payment"
                    value={receipt}
                  />
                  Update paid amount
                </label>
              )}
            </div>
          )}
        </>
      ) : (
        <label>
          Requested service
          <select name="preference" defaultValue="">
            <option value="">{current}</option>
            <option value="none">No preference</option>
            {Array.from(
              new Map(
                choices.options.map((opt) => [
                  opt.key.split("/")[0],
                  opt.label.split(" · ")[0],
                ]),
              ),
              ([slug, title]) => (
                <option key={slug} value={"service/" + slug}>
                  {title}
                </option>
              ),
            )}
          </select>
        </label>
      )}
    </Edit>
  );
}
