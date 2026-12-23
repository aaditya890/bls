"use client";
import { Children, useState, type ReactNode } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import s from "./Details.module.css";

type Entry = { slug: string; category: string; title: string };

export function MenuFilters({
  entries,
  children,
}: {
  entries: Entry[];
  children: ReactNode;
}) {
  const [filter, setFilter] = useState("");
  const [query, search] = useState("");
  const groups = ["", ...new Set(entries.map((x) => x.category))];
  const term = query.trim().toLowerCase();
  const matches = entries.map(
    (item) =>
      (!filter || item.category === filter) &&
      [item.title, item.slug.replaceAll("-", " "), item.category]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  const count = matches.filter(Boolean).length;
  return (
    <>
      <div className={s.toolbar}>
        <div className={s.filters} role="group" aria-label="Treatment category">
          {groups.map((group) => (
            <button
              type="button"
              key={group}
              onClick={() => setFilter(group)}
              aria-pressed={group === filter}
            >
              {group || "All"}
            </button>
          ))}
        </div>
        <label className={s.search}>
          <MagnifyingGlassIcon aria-hidden />
          <input
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Search treatments"
            aria-label="Search treatments"
          />
        </label>
      </div>
      <span className="sr-only" role="status">
        {count} {count === 1 ? "treatment" : "treatments"}
      </span>
      {count === 0 ? (
        <div className={s.empty}>
          <p>No treatments match your search.</p>
          <button
            type="button"
            onClick={() => {
              search("");
              setFilter("");
            }}
          >
            Show all treatments
          </button>
        </div>
      ) : (
        <div className={s.cards}>
          {Children.toArray(children).filter((_, i) => matches[i])}
        </div>
      )}
    </>
  );
}
