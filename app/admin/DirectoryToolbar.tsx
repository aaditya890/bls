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
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { SpinnerGapIcon } from "@phosphor-icons/react/dist/csr/SpinnerGap";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { href } from "./model";
import { PanelLink } from "./Navigation";

export function DirectoryToolbar({
  tab,
  q = "",
  filter,
  filters,
  children,
}: {
  tab: "appointments" | "customers";
  q?: string;
  filter?: string;
  filters?: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);
  const requested = useRef<string | null>(null);
  const [searching, search] = useTransition();
  const [refreshing, refresh] = useTransition();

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
      setValue(q);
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
    setValue(next);
    cancelTimer();
    if (composing.current) return;
    if (!next.trim()) apply("");
    else timer.current = window.setTimeout(() => apply(next), 280);
  }

  const refreshLabel = "Refresh " + tab;
  return (
    <div className="directoryToolbar">
      <div className="searchTools">
        <form
          role="search"
          className="look"
          method="get"
          action="/admin"
          aria-busy={searching}
          onSubmit={(e) => {
            e.preventDefault();
            if (!composing.current) apply(value);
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
          className="iconBtn refresh"
          title={refreshLabel}
          aria-label={refreshLabel}
          disabled={refreshing || searching}
          aria-busy={refreshing}
          onClick={() => {
            if (value.trim() !== q) {
              apply(value);
              return;
            }
            refresh(() => router.refresh());
          }}
        >
          <ArrowClockwiseIcon
            size={18}
            className={refreshing ? "turning" : undefined}
            aria-hidden
          />
        </button>
      </div>
      {filters && (
        <nav aria-label="Appointment filters" className="filters">
          {filters.map((f) => (
            <PanelLink
              key={f}
              aria-current={filter === f ? "page" : undefined}
              href={href(tab, { filter: f, q: value.trim() })}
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
