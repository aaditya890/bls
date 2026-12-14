"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Poppins } from "next/font/google";
import { useRef, useEffect } from "react";
import styles from "./Navbar.module.css";

const poppins = Poppins({
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});
export default function Navbar({ links }: { links: [string, string][] }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  function close() {
    if (menu.current) menu.current.open = false;
  }
  useEffect(close, [path]);
  useEffect(() => {
    const outside = (e: Event) => {
      if (e.target instanceof Node && !menu.current?.contains(e.target))
        close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menu.current?.open) {
        close();
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const items = links.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      onClick={close}
      aria-current={
        path === href
          ? "page"
          : href === "/services" && path.startsWith("/services/")
            ? "location"
            : undefined
      }
    >
      {label}
    </Link>
  ));
  return (
    <header className={styles.bar + " " + poppins.className}>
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
      <a
        className={styles.book}
        href="https://wa.me/917415560066"
        aria-label="Book now on WhatsApp"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4" />
        </svg>
        Book Now
      </a>
      <details className={styles.mobile} ref={menu}>
        <summary aria-label="Navigation menu">
          <i />
          <i />
        </summary>
        <nav aria-label="Mobile">{items}</nav>
      </details>
    </header>
  );
}
