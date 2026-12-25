"use client";
import { useState } from "react";
import { costOptions, type CostOption, type CostPage } from "./costOptions";
import { localDay, localTime, recordCode } from "./model";

export function ExpenseSelect({
  kind,
  initial,
  current,
}: {
  kind: "group" | "expense_name";
  initial: CostPage;
  current?: CostOption;
}) {
  const [page, show] = useState(initial);
  const [selected, select] = useState(current);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const group = kind === "group";
  const choices =
    selected && !page.items.some((o) => o.id === selected.id)
      ? [selected, ...page.items]
      : page.items;
  async function load(target: number) {
    setBusy(true);
    setFailed(false);
    try {
      show(await costOptions(kind, target));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <label>
        {group ? "Expense group" : "Expense name"}
        <select
          required
          name={kind}
          value={selected?.id ?? ""}
          onChange={(e) => select(choices.find((o) => o.id === e.target.value))}
        >
          <option value="" disabled>
            {group ? "Select a group" : "Select an expense"}
          </option>
          {choices.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
              {o.expense_groups ? " · " + o.expense_groups.name : ""}
              {o.code ? " · " + recordCode(group ? "GRP" : "NAM", o.code) : ""}
            </option>
          ))}
        </select>
      </label>
      {(page.page > 1 || page.more) && (
        <div className="bar">
          <button
            type="button"
            className="textLink"
            disabled={busy || page.page === 1}
            onClick={() => load(page.page - 1)}
          >
            Previous
          </button>
          <small>{busy ? "Loading…" : "Page " + page.page}</small>
          <button
            type="button"
            className="textLink"
            disabled={busy || !page.more}
            onClick={() => load(page.page + 1)}
          >
            More {group ? "groups" : "names"}
          </button>
        </div>
      )}
      {failed && (
        <small role="alert">Could not load the list. Please try again.</small>
      )}
    </div>
  );
}

// Mounted when the dialog opens, so a new entry defaults to the current IST minute.
export function ExpenseDate({ spent }: { spent?: string }) {
  const [when] = useState(() => spent ?? new Date().toISOString());
  return (
    <div className="pair">
      <label>
        Date
        <input
          type="date"
          name="date"
          required
          defaultValue={localDay(new Date(when))}
        />
      </label>
      <label>
        Time (IST)
        <input
          type="time"
          name="time"
          required
          defaultValue={localTime(when)}
        />
      </label>
    </div>
  );
}
