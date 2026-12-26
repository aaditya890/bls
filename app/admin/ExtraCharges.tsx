"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CurrencyInrIcon } from "@phosphor-icons/react/dist/csr/CurrencyInr";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { TrashIcon } from "@phosphor-icons/react/dist/csr/Trash";
import {
  loadCharges,
  loadChargeSummary,
  removeCharge,
  saveCharge,
  type ChargePeriod,
  type ChargeSummary,
  type ExtraCharge,
} from "./chargeActions";
import { Dialog, useSave } from "./Controls";
import { day, labels, recordCode, rupees, toPaise, tz } from "./model";

type Known = Record<string, ExtraCharge[]>;
// What this login may do with them beyond seeing them.
export type ChargeRights = { add: boolean; edit: boolean; remove: boolean };
const Scope = createContext<{
  can: ChargeRights;
  shown: boolean;
  list: Known;
  issue: string;
  startsKey: (text: string) => boolean;
  enterKey: (text: string) => boolean;
  hide: () => void;
  reload: () => void;
  keep: (visit: string, charges: ExtraCharge[]) => void;
} | null>(null);
export const useExtraCharges = () => useContext(Scope);

const sum = (charges: ExtraCharge[] = []) =>
  charges.reduce((n, c) => n + c.cash + c.upi, 0);
const paidBy = ({ cash, upi }: { cash: number; upi: number }) =>
  cash && upi
    ? labels.cash + " " + rupees(cash) + " + " + labels.upi + " " + rupees(upi)
    : cash
      ? labels.cash
      : labels.upi;

// An action answers with an issue; a dropped connection throws instead.
async function answer<T extends { issue?: string }>(
  request: Promise<T>,
  issue = "Connection interrupted. Please try again.",
): Promise<T> {
  try {
    return await request;
  } catch {
    return { issue } as T;
  }
}

// Wraps the appointment list for a login that may see them. One key typed in
// the search box brings out a button on every visit, the other opens the
// summary. The amounts are not asked for until then, and hiding the buttons
// drops them again.
export function ExtraCharges({
  keys,
  visits,
  can,
  children,
}: {
  keys: { buttons: string; summary: string };
  visits: string[];
  can: ChargeRights;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  const [board, setBoard] = useState(false);
  const [list, setList] = useState<Known>({});
  const [issue, setIssue] = useState("");
  const ids = visits.join();

  async function reload() {
    if (!ids) return;
    const found = await answer(loadCharges(ids.split(",")));
    setIssue(found.issue ?? "");
    if (found.list) setList((known) => ({ ...known, ...found.list }));
  }
  useEffect(() => {
    if (shown) reload();
  }, [shown, ids]);

  return (
    <Scope
      value={{
        can,
        shown,
        list,
        issue,
        startsKey: (text) =>
          !!text && Object.values(keys).some((key) => key.startsWith(text)),
        enterKey: (text) => {
          if (text === keys.buttons) setShown(true);
          else if (text === keys.summary) setBoard(true);
          else return false;
          return true;
        },
        hide: () => {
          setShown(false);
          setList({});
        },
        reload,
        keep: (visit, charges) =>
          setList((known) => ({ ...known, [visit]: charges })),
      }}
    >
      {children}
      <Dialog
        open={board}
        onClose={() => setBoard(false)}
        title="Extra charges"
        className="extraDialog"
      >
        <Board />
      </Dialog>
    </Scope>
  );
}

type VisitProps = {
  visit: string;
  name: string;
  code: string;
  detail: string;
  amount: number | null;
};
export function ExtraChargeButton(props: VisitProps) {
  const extras = useExtraCharges();
  const [open, setOpen] = useState(false);
  if (!extras?.shown) return null;
  const added = sum(extras.list[props.visit]);
  const label =
    "Extra charge for " +
    props.name +
    (props.code ? " · " + props.code : "") +
    (added ? " · " + rupees(added) : "");
  return (
    <>
      <button
        type="button"
        className={"iconBtn extraVisit" + (added ? " added" : "")}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          extras.reload();
        }}
      >
        <CurrencyInrIcon size={17} weight="bold" aria-hidden />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Extra charge">
        <VisitCharges {...props} />
      </Dialog>
    </>
  );
}

function VisitCharges({ visit, name, code, detail, amount }: VisitProps) {
  const { can, list, issue, reload, keep } = useExtraCharges()!;
  const charges = list[visit];
  const [editing, setEditing] = useState("");
  const [removing, setRemoving] = useState("");
  const [notice, setNotice] = useState("");
  // A saved form is replaced, so the next charge gets a request ID of its own.
  const [round, setRound] = useState(0);
  const extra = sum(charges);
  const edited = charges?.find((c) => c.id === editing);

  function settle(next: ExtraCharge[], text: string) {
    keep(visit, next);
    setNotice(text);
    setEditing("");
    setRemoving("");
    setRound((n) => n + 1);
  }
  function choose(set: (id: string) => void, id: string) {
    setEditing("");
    setRemoving("");
    setNotice("");
    set(id);
  }

  return (
    <>
      <div className="visitIdentity">
        <div>
          <strong>{name}</strong>
          <small>{detail}</small>
        </div>
        {code && <span className="recordCode">{code}</span>}
      </div>
      {!charges ? (
        issue ? (
          <Retry issue={issue} onRetry={reload} />
        ) : (
          <p className="empty" role="status">
            Loading…
          </p>
        )
      ) : (
        <>
          {charges.length > 0 && (
            <ul className="extraList" aria-label="Extra charges on this visit">
              {charges.map((c) =>
                c.id === removing ? (
                  <li key={c.id}>
                    <RemoveCharge
                      visit={visit}
                      charge={c}
                      onCancel={() => setRemoving("")}
                      onRemoved={() =>
                        settle(
                          charges.filter((x) => x.id !== c.id),
                          "Extra charge deleted",
                        )
                      }
                    />
                  </li>
                ) : (
                  <li
                    key={c.id}
                    className={c.id === editing ? "editing" : undefined}
                  >
                    <strong>{rupees(c.cash + c.upi)}</strong>
                    <span>{paidBy(c)}</span>
                    {can.edit && (
                      <button
                        type="button"
                        className="iconBtn miniAction"
                        aria-label={"Edit " + rupees(c.cash + c.upi)}
                        title="Edit"
                        onClick={() => choose(setEditing, c.id)}
                      >
                        <PencilSimpleIcon size={16} aria-hidden />
                      </button>
                    )}
                    {can.remove && (
                      <button
                        type="button"
                        className="iconBtn miniAction danger"
                        aria-label={"Delete " + rupees(c.cash + c.upi)}
                        title="Delete"
                        onClick={() => choose(setRemoving, c.id)}
                      >
                        <TrashIcon size={16} aria-hidden />
                      </button>
                    )}
                  </li>
                ),
              )}
            </ul>
          )}
          {edited || can.add ? (
            <ChargeForm
              key={editing || round}
              visit={visit}
              charge={edited}
              notice={notice}
              onCancel={() => setEditing("")}
              onLost={reload}
              onSaved={(saved) =>
                settle(
                  charges.some((c) => c.id === saved.id)
                    ? charges.map((c) => (c.id === saved.id ? saved : c))
                    : [...charges, saved],
                  editing ? "Extra charge updated" : "Extra charge added",
                )
              }
            />
          ) : notice || !charges.length ? (
            <p className={notice ? undefined : "empty"} role="status">
              {notice || "No extra charges on this visit."}
            </p>
          ) : null}
          <dl className="extraTotal">
            <div>
              <dt>Service amount</dt>
              <dd>{amount == null ? "Not set" : rupees(amount)}</dd>
            </div>
            <div>
              <dt>Extra charge</dt>
              <dd>{rupees(extra)}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{rupees((amount ?? 0) + extra)}</dd>
            </div>
          </dl>
        </>
      )}
    </>
  );
}

const kinds = [
  ["cash", labels.cash],
  ["upi", labels.upi],
  ["split", labels.cash + " + " + labels.upi],
];
function ChargeForm({
  visit,
  charge,
  notice,
  onSaved,
  onLost,
  onCancel,
}: {
  visit: string;
  charge?: ExtraCharge;
  notice: string;
  onSaved: (saved: ExtraCharge) => void;
  onLost: () => void;
  onCancel: () => void;
}) {
  const { busy, begin, finish } = useSave();
  const [error, setError] = useState("");
  const [kind, setKind] = useState(
    !charge
      ? ""
      : charge.cash && charge.upi
        ? "split"
        : charge.cash
          ? "cash"
          : "upi",
  );
  const start = (paise?: number) => (paise ? String(paise / 100) : "");
  const [typed, setTyped] = useState({
    amount: start(charge && charge.cash + charge.upi),
    cash: start(charge?.cash),
    upi: start(charge?.upi),
  });
  const split = kind === "split";
  const total = split
    ? (toPaise(typed.cash) ?? 0) + (toPaise(typed.upi) ?? 0)
    : (toPaise(typed.amount) ?? 0);
  const field = (name: keyof typeof typed, label: string) => (
    <label>
      {label} (₹)
      <input
        name={name}
        type="number"
        inputMode="decimal"
        required
        min="0.01"
        max="999999999.99"
        step="0.01"
        placeholder="Amount"
        value={typed[name]}
        onChange={(e) => {
          const value = e.currentTarget.value;
          setTyped((now) => ({ ...now, [name]: value }));
        }}
      />
    </label>
  );
  return (
    <form
      className="fields extraForm"
      aria-busy={busy}
      inert={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        const data = begin(e.currentTarget);
        if (!data) return;
        setError("");
        const saved = await answer(
          saveCharge(data),
          "Connection interrupted. Try again; it will not be added twice.",
        );
        finish();
        if (saved.charge) onSaved(saved.charge);
        else {
          setError(saved.issue ?? "Could not save. Refresh and try again.");
          // The charge may be in after all. Show what is really there.
          onLost();
        }
      }}
    >
      <input type="hidden" name="visit" value={visit} />
      {charge && <input type="hidden" name="id" value={charge.id} />}
      <div className="bar">
        <strong>{charge ? "Edit extra charge" : "Add extra charge"}</strong>
        <span role="status">{notice}</span>
      </div>
      {/* One amount turns into two in the same row, so nothing below moves. */}
      <div className={split ? "extraAmounts pair" : "extraAmounts"}>
        {split ? (
          <>
            {field("cash", labels.cash)}
            {field("upi", labels.upi)}
          </>
        ) : (
          field("amount", "Extra amount")
        )}
      </div>
      <fieldset className="choice">
        <legend>Payment type</legend>
        <div>
          {kinds.map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="paid_by"
                value={value}
                checked={kind === value}
                onChange={() => setKind(value)}
                required
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {charge && (
          <button type="button" className="outlineBtn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? "Saving…"
            : charge
              ? "Save changes"
              : total
                ? "Add " + rupees(total)
                : "Add extra charge"}
        </button>
      </div>
    </form>
  );
}

function RemoveCharge({
  visit,
  charge,
  onRemoved,
  onCancel,
}: {
  visit: string;
  charge: ExtraCharge;
  onRemoved: () => void;
  onCancel: () => void;
}) {
  const { busy, begin, finish } = useSave();
  const [error, setError] = useState("");
  return (
    <form
      className="extraRemove"
      aria-busy={busy}
      inert={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!begin(e.currentTarget)) return;
        setError("");
        const { issue } = await answer(removeCharge(visit, charge.id));
        finish();
        if (issue) setError(issue);
        else onRemoved();
      }}
    >
      <span>
        Delete <strong>{rupees(charge.cash + charge.upi)}</strong>? You can’t
        undo this.
      </span>
      <button type="button" className="outlineBtn" autoFocus onClick={onCancel}>
        Cancel
      </button>
      <button className="primary danger" disabled={busy}>
        {busy ? "Deleting…" : "Delete"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Retry({ issue, onRetry }: { issue: string; onRetry: () => void }) {
  return (
    <div className="extraRetry">
      <p role="alert">{issue}</p>
      <button type="button" className="outlineBtn" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

const periods: Record<ChargePeriod, { label: string; title: string }> = {
  today: { label: "Today", title: "Today" },
  week: { label: "Week", title: "Last 7 days" },
  month: { label: "Month", title: "Last 30 days" },
  all: { label: "All", title: "All time" },
};
const shortDay = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: tz,
});
const weekday = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  timeZone: tz,
});

// A mini dashboard: every extra charge in the chosen period. It opens
// on all of them. A charge counts on the day of its visit, so one just added to
// an older visit is not under Today, and opening there showed ₹0.
function Board() {
  const [period, setPeriod] = useState<ChargePeriod>("all");
  const [view, setView] = useState<ChargeSummary & { period: ChargePeriod }>();
  const [issue, setIssue] = useState("");
  const [adding, setAdding] = useState(false);
  const asked = useRef(0);

  // Only the latest question may answer. Until it does the last figures stay
  // on screen, dimmed, so changing the period never blanks the popup.
  async function open(next: ChargePeriod, from?: ChargeSummary) {
    const turn = ++asked.current;
    setPeriod(next);
    setIssue("");
    setAdding(!!from);
    const found = await answer(loadChargeSummary(next, from?.rows.length));
    if (turn !== asked.current) return;
    setAdding(false);
    if (!found.summary) {
      setIssue(found.issue ?? "Could not load the extra charges.");
      return;
    }
    const known = new Set(from?.rows.map((r) => r.id));
    setView({
      ...found.summary,
      period: next,
      rows: [
        ...(from?.rows ?? []),
        ...found.summary.rows.filter((r) => !known.has(r.id)),
      ],
    });
  }
  useEffect(() => {
    open("all");
  }, []);

  const waiting = !issue && view?.period !== period;
  return (
    <>
      <div className="extraPeriods">
        <div className="filters" role="group" aria-label="Period">
          {(Object.keys(periods) as ChargePeriod[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === period}
              onClick={() => key !== period && open(key)}
            >
              {periods[key].label}
            </button>
          ))}
        </div>
        {view && !waiting && !issue && (
          <small>
            {view.since && view.since !== view.until
              ? day(view.since) + " – " + day(view.until)
              : day(view.until)}
          </small>
        )}
      </div>
      {issue && <Retry issue={issue} onRetry={() => open(period)} />}
      {view && (!issue || view.period === period) ? (
        <div className="extraBoard" aria-busy={waiting}>
          <Figures view={view} />
          {view.daily.length > 1 && view.charges > 0 && (
            <DailyBars daily={view.daily} />
          )}
          {view.rows.length > 0 && (
            <ul className="extraEntries" aria-label="Extra charge entries">
              {view.rows.map((r) => (
                <li key={r.id}>
                  <div className="guest">
                    <strong>
                      {r.name ?? "Guest"}{" "}
                      {r.code != null && (
                        <span className="recordCode">
                          {recordCode("APT", r.code)}
                        </span>
                      )}
                    </strong>
                    <small>
                      {(r.service ? r.service + " · " : "") + day(r.at)}
                    </small>
                  </div>
                  <div className="guest">
                    <strong>{rupees(r.cash + r.upi)}</strong>
                    <small>{paidBy(r)}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {view.rows.length < view.charges && (
            <button
              type="button"
              className="outlineBtn"
              disabled={adding || waiting}
              aria-busy={adding}
              onClick={() => open(view.period, view)}
            >
              {adding
                ? "Loading…"
                : "Show more (" + (view.charges - view.rows.length) + " left)"}
            </button>
          )}
        </div>
      ) : (
        !issue && (
          <div className="stack loadingRows" role="status">
            <i />
            <i />
            <i />
            Loading extra charges…
          </div>
        )
      )}
      <div className="extraFoot">
        {view && !issue && (
          <small>
            Counted on the day of the visit, and already in your main dashboard
            totals.
          </small>
        )}
        <button
          type="button"
          className="outlineBtn"
          onClick={(e) => e.currentTarget.closest("dialog")?.close()}
        >
          Cancel
        </button>
      </div>
    </>
  );
}

function Figures({ view }: { view: ChargeSummary & { period: ChargePeriod } }) {
  const total = view.cash + view.upi;
  const parts = [
    { name: labels.cash, paise: view.cash },
    { name: labels.upi, paise: view.upi },
  ];
  const cashShare = total ? Math.round((view.cash / total) * 100) : 0;
  const share = [cashShare, total ? 100 - cashShare : 0];
  return (
    <div className="extraHero">
      <span className="factLabel">{periods[view.period].title}</span>
      <strong>{rupees(total)}</strong>
      <small>
        {view.charges
          ? view.charges +
            (view.charges === 1 ? " charge on " : " charges on ") +
            view.visits +
            (view.visits === 1 ? " visit" : " visits")
          : view.period === "today"
            ? "No extra charges on today’s visits."
            : view.period === "all"
              ? "No extra charges yet."
              : "No extra charges on visits in this period."}
      </small>
      {total > 0 && (
        <>
          <div
            className="mixBar"
            role="img"
            aria-label={parts
              .map((p, i) => p.name + " " + share[i] + "%")
              .join(", ")}
          >
            {parts.map(
              (p, i) =>
                p.paise > 0 && (
                  <span
                    key={p.name}
                    data-step={i}
                    style={{ flexGrow: p.paise }}
                    title={p.name + " · " + rupees(p.paise)}
                  />
                ),
            )}
          </div>
          <ul className="mixKeys">
            {parts.map((p, i) => (
              <li key={p.name}>
                <i data-step={i} aria-hidden="true" />
                <span>{p.name}</span>
                <b>{rupees(p.paise)}</b>
                <small>{share[i]}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function DailyBars({ daily }: { daily: ChargeSummary["daily"] }) {
  const max = Math.max(...daily.map((d) => d.paise));
  const best = daily.findLastIndex((d) => d.paise === max);
  const last = daily.length - 1;
  const week = daily.length <= 7;
  // Every day is named in a week. A month names its ends and its middle.
  const named = week ? daily : [daily[0], daily[last >> 1], daily[last]];
  return (
    <div className="extraDays">
      <span className="factLabel">Day by day</span>
      <div
        className="extraBars"
        role="img"
        aria-label={
          "Extra charges by day. Highest " +
          rupees(max) +
          " on " +
          day(daily[best].dt)
        }
      >
        {daily.map((d, i) => (
          <span
            key={d.dt}
            className={i === best ? "best" : undefined}
            title={day(d.dt) + " · " + rupees(d.paise)}
          >
            <b>{rupees(d.paise)}</b>
            <i style={{ height: (d.paise / max) * 100 + "%" }} />
          </span>
        ))}
      </div>
      <div
        className={week ? "extraNames week" : "extraNames"}
        aria-hidden="true"
      >
        {named.map((d) => (
          <time key={d.dt} dateTime={d.dt}>
            {d === daily[last]
              ? "Today"
              : (week ? weekday : shortDay).format(new Date(d.dt))}
          </time>
        ))}
      </div>
    </div>
  );
}
