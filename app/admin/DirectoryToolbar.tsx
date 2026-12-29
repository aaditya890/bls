"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CopyIcon } from "@phosphor-icons/react/dist/csr/Copy";
import { EyeSlashIcon } from "@phosphor-icons/react/dist/csr/EyeSlash";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { SpinnerGapIcon } from "@phosphor-icons/react/dist/csr/SpinnerGap";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useExtraCharges } from "./ExtraCharges";
import { href } from "./model";
import { PanelLink } from "./Navigation";
import { adminPath } from "./path";

export function DirectoryToolbar({
  tab,
  q = "",
  filter,
  filters,
  phones,
  children,
}: {
  tab: "appointments" | "customers";
  q?: string;
  filter?: string;
  filters?: string[];
  /** Numbers of the rows on screen, in their order. */
  phones?: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const input = useRef<HTMLInputElement>(null);
  const reload = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);
  const requested = useRef<string | null>(null);
  const [searching, search] = useTransition();
  const [refreshing, refresh] = useTransition();
  // The owner's list also takes two short keys here. A key, or the start of
  // one, is never a search: the list keeps the term it already has.
  const extras = useExtraCharges();
  const partial = useRef(false);
  const term = extras?.startsKey(value.trim()) ? q : value.trim();

  function cancelTimer() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }
  useEffect(() => cancelTimer, []);
  // Back/forward may supply a new query. An older response must not replace
  // a later keystroke while its debounce timer is running.
  useEffect(() => {
    if (!searching && timer.current === undefined && !composing.current) {
      requested.current = null;
      if (!partial.current) setValue(q);
    }
  }, [q, searching]);

  function apply(next: string) {
    cancelTimer();
    const term = next.trim();
    if (term === (requested.current ?? q)) return;
    requested.current = term;
    search(() =>
      router.replace(href(tab, { filter, q: term }), { scroll: false }),
    );
  }
  function change(next: string) {
    cancelTimer();
    const key = composing.current ? "" : next.trim();
    const entered = !!extras?.enterKey(key);
    partial.current = !entered && !!extras?.startsKey(key);
    setValue(entered ? (requested.current ?? q) : next);
    if (composing.current || entered || partial.current) return;
    if (!next.trim()) apply("");
    else timer.current = window.setTimeout(() => apply(next), 280);
  }

  async function copyPhones(list: string[]) {
    let notice = `${list.length} ${list.length === 1 ? "number" : "numbers"} copied`;
    try {
      await navigator.clipboard.writeText(list.join("\n"));
    } catch {
      notice = "Could not copy the numbers. Try again.";
    }
    window.dispatchEvent(new CustomEvent("spa-saved", { detail: notice }));
  }

  const refreshLabel = "Refresh " + tab;
  return (
    <div className="directoryToolbar">
      <div className="searchTools">
        <form
          role="search"
          className="look"
          method="get"
          action={adminPath}
          aria-busy={searching}
          onSubmit={(e) => {
            e.preventDefault();
            if (!composing.current) apply(term);
          }}
        >
          <input type="hidden" name="tab" value={tab} />
          {filter && <input type="hidden" name="filter" value={filter} />}
          {searching ? (
            <SpinnerGapIcon className="turning" size={16} aria-hidden />
          ) : (
            <MagnifyingGlassIcon size={16} aria-hidden />
          )}
          <input
            type="search"
            ref={input}
            name="q"
            aria-label="Search name or phone"
            placeholder="Name, phone or code"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={80}
            value={value}
            onChange={(e) => change(e.target.value)}
            onCompositionStart={() => {
              composing.current = true;
              cancelTimer();
            }}
            onCompositionEnd={(e) => {
              composing.current = false;
              change(e.currentTarget.value);
            }}
          />
          {value && (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                change("");
                input.current?.focus();
              }}
            >
              <XIcon size={15} weight="bold" />
            </button>
          )}
        </form>
        <button
          type="button"
          ref={reload}
          className="iconBtn refresh"
          title={refreshLabel}
          aria-label={refreshLabel}
          disabled={refreshing || searching}
          aria-busy={refreshing}
          onClick={() => {
            if (term !== q) {
              apply(term);
              return;
            }
            refresh(() => router.refresh());
            if (extras?.shown) extras.reload();
          }}
        >
          <ArrowClockwiseIcon
            size={18}
            className={refreshing ? "turning" : undefined}
            aria-hidden
          />
        </button>
        {phones && (
          <button
            type="button"
            className="iconBtn copyPhones"
            title="Copy numbers"
            aria-label="Copy numbers"
            disabled={phones.length === 0}
            onClick={() => copyPhones(phones)}
          >
            <CopyIcon size={18} aria-hidden />
          </button>
        )}
        {extras?.shown && (
          <button
            type="button"
            className="iconBtn hideExtras"
            title="Hide extra charges"
            aria-label="Hide extra charges"
            onClick={() => {
              // This button goes with them, so leave the focus beside it.
              reload.current?.focus();
              extras.hide();
            }}
          >
            <EyeSlashIcon size={18} aria-hidden />
          </button>
        )}
      </div>
      {filters && (
        <nav aria-label="Appointment filters" className="filters">
          {filters.map((f) => (
            <PanelLink
              key={f}
              aria-current={filter === f ? "page" : undefined}
              href={href(tab, { filter: f, q: term })}
              onNavigate={cancelTimer}
              scroll={false}
            >
              {f}
            </PanelLink>
          ))}
        </nav>
      )}
      {children}
    </div>
  );
}
