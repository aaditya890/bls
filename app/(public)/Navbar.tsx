"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Menu,
  X,
  Sun,
  Moon,
  Info,
  Flower2,
  Images,
  Contact,
  House,
} from "lucide-react";
import styles from "./Navbar.module.css";
const whatsapp = "https://wa.me/917415560066";
export default function Navbar({
  links,
  disabled,
}: {
  disabled: boolean;
  links: [string, string][];
}) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const [dark, setDark] = useState(false);
  function theme(value: boolean) {
    setDark(value);
    document.getElementById("spa-site")?.toggleAttribute("data-night", value);
  }
  useEffect(() => {
    try {
      theme(localStorage.getItem("bliss-web-theme") === "night");
    } catch {}
  }, []);
  function close() {
    if (menu.current) menu.current.open = false;
  }
  useEffect(close, [path]);
  useEffect(() => {
    function outside(e: Event) {
      if (e.target instanceof Node && !menu.current?.contains(e.target))
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && menu.current?.open) {
        close();
        menu.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const icons: Record<string, typeof House> = {
    "/": House,
    "/about": Info,
    "/services": Flower2,
    "/gallery": Images,
    "/contact": Contact,
  };
  const items = links.map(([href, label]) => {
    const Icon = icons[href];
    const content = (
      <>
        {Icon && <Icon size={17} />}
        {label}
      </>
    );
    return disabled ? (
      <span role="link" aria-disabled="true" key={href}>
        {content}
      </span>
    ) : (
      <Link
        key={href}
        href={href}
        onClick={close}
        aria-current={path === href ? "page" : undefined}
      >
        {content}
      </Link>
    );
  });
  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.logo} aria-label="Bliss Spa Raipur home">
        <svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">
          <circle
            cx="32"
            cy="32"
            r="30"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            fillRule="evenodd"
            d="M24 11h11C51 11 54 26 42 30C59 34 53 53 34 52H22C44 46 42 32 24 11ZM31 13Q39 23 39 29C48 26 46 12 31 13ZM40 32Q43 44 31 50C51 50 51 34 40 32Z"
          />
          <path d="M31 45Q13 40 13 22Q30 26 31 45M30 48Q15 51 10 40Q21 38 30 48M32 39Q24 28 28 21Q36 30 32 39" />
        </svg>
        <span>
          Bliss Spa<b>Relax · Rejuvenate · Revive</b>
        </span>
      </Link>
      <nav className={styles.desktop} aria-label="Main">
        {items}
      </nav>
      <div className={styles.tools}>
        <button
          type="button"
          className={styles.toggle}
          aria-label="Dark theme"
          aria-pressed={dark}
          onClick={() => {
            theme(!dark);
            try {
              localStorage.setItem("bliss-web-theme", dark ? "day" : "night");
            } catch {}
          }}
        >
          <Moon />
          <Sun />
        </button>
        <a
          className={styles.book}
          href={whatsapp}
          aria-label="Book now on WhatsApp"
        >
          <CalendarDays size={18} />
          Book Now
        </a>
        <details ref={menu} className={styles.mobile}>
          <summary aria-label="Navigation menu">
            <Menu />
            <X />
          </summary>
          <nav aria-label="Mobile">{items}</nav>
        </details>
      </div>
    </header>
  );
}
