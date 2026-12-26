"use client";
import { useState } from "react";
import { areaGrants, visitGrants, withView } from "./model";

// The access part of a staff member's permissions. Ticking Edit or Delete
// ticks View with it, and clearing View clears the two that need it.
export function GrantFields({ given }: { given: string[] }) {
  const [on, setOn] = useState(given);
  const turn = (key: string, checked: boolean) =>
    setOn((now) =>
      checked
        ? withView([...now, key])
        : now.filter((k) =>
            key === "visits" ? !(k in visitGrants) : k !== key,
          ),
    );
  const box = (key: string) => (
    <input
      type="checkbox"
      name="grant"
      value={key}
      checked={on.includes(key)}
      onChange={(e) => turn(key, e.target.checked)}
    />
  );
  return (
    <>
      <fieldset className="grantSet">
        <legend>Appointments & customers</legend>
        {Object.entries(visitGrants).map(([key, { label, hint }]) => (
          <label key={key} className="check">
            {box(key)}
            <span>
              {label}
              <small className="hint">{hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="grantSet">
        <legend>Other sections</legend>
        {Object.entries(areaGrants).map(([key, label]) => (
          <label key={key} className="check">
            {box(key)}
            {label}
          </label>
        ))}
      </fieldset>
    </>
  );
}
