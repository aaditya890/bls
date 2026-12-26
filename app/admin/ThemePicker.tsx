"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { adminPath } from "./path";
import { adminThemes, themeCookie, type AdminTheme } from "./themes";

export function ThemePicker({ initial }: { initial: AdminTheme }) {
  const [selected, set] = useState(initial);
  const router = useRouter();
  return (
    <section className="panel inset stack">
      <div className="bar">
        <h2 id="admin-colours">Admin theme</h2>
        <small>Only on this browser</small>
      </div>
      <div className="themeList" role="group" aria-labelledby="admin-colours">
        {adminThemes.map(({ id, name, base, accent }) => (
          <button
            type="button"
            key={id}
            aria-pressed={selected === id}
            onClick={(e) => {
              const root = e.currentTarget.closest<HTMLElement>(".spaAdmin");
              if (!root || selected === id) return;
              root.dataset.adminTheme = id;
              set(id);
              document.cookie =
                themeCookie +
                "=" +
                id +
                "; Path=" +
                adminPath +
                "; Max-Age=31536000; SameSite=Lax" +
                (location.protocol === "https:" ? "; Secure" : "");
              router.refresh();
            }}
          >
            <span
              style={{ background: base, color: accent }}
              aria-hidden="true"
            >
              {selected === id ? <CheckIcon weight="bold" size={16} /> : <i />}
            </span>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}
