"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { HouseLineIcon } from "@phosphor-icons/react/dist/csr/HouseLine";
import { LeafIcon } from "@phosphor-icons/react/dist/csr/Leaf";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/csr/FlowerLotus";
import { ImagesSquareIcon } from "@phosphor-icons/react/dist/csr/ImagesSquare";
import { PhoneCallIcon } from "@phosphor-icons/react/dist/csr/PhoneCall";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import type { Business } from "../../config/site";
import { Brand, ThemeIcon, MenuIcon } from "../../components/site/Brand";
import { Dialog } from "../../components/site/Dialog";
import {
  Playback,
  type Overlay,
  type BookingOption,
} from "../../components/site/Playback";
import {
  AppointmentButton,
  AppointmentDialog,
} from "../../components/site/Appointment";
const Booking = dynamic(() => import("../../components/site/Booking"));
const Tour = dynamic(() => import("../../components/site/Tour"));
const icons: Record<string, typeof HouseLineIcon> = {
  "/": HouseLineIcon,
  "/about": LeafIcon,
  "/services": FlowerLotusIcon,
  "/gallery": ImagesSquareIcon,
  "/contact": PhoneCallIcon,
};

type Props = {
  site: Business;
  links: { href: string; label: string }[];
  maintenance: boolean;
  services: BookingOption[];
  children: ReactNode;
};

export default function Navbar({
  site,
  links,
  maintenance,
  services,
  children,
}: Props) {
  const path = usePathname();
  const [overlay, open] = useState<Overlay>(null);
  const [paused, pause] = useState(false);
  const [theme, setTheme] = useState<Business["theme"]>(site.theme);
  const nextTheme = theme === "ivory" ? "espresso" : "ivory";
  const themeLabel =
    theme === "ivory" ? "Switch to Espresso theme" : "Switch to Ivory theme";
  const detail =
    overlay && typeof overlay === "object" && "treatment" in overlay
      ? overlay
      : null;
  const treatment = detail?.treatment;
  const appointment =
    overlay === "appointment"
      ? (path.match(/^\/services\/([^/]+)$/)?.[1] ?? "")
      : overlay && typeof overlay === "object" && "appointment" in overlay
        ? overlay.appointment
        : null;
  const close = () => open(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("blissMotionPalette");
      if (saved === "espresso" || saved === "ivory") setTheme(saved);
    } catch {}
    const desktop = matchMedia("(min-width:1001px)");
    const resize = () => {
      if (desktop.matches)
        open((current) => (current === "drawer" ? null : current));
    };
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    open(null);
  }, [path]);
  function toggle() {
    setTheme(nextTheme);
    try {
      localStorage.setItem("blissMotionPalette", nextTheme);
    } catch {}
  }
  const nav = (
    <nav aria-label="Main navigation">
      {links.map(({ href, label }) => {
        const Icon = icons[href];
        const item = (
          <>
            {Icon && <Icon aria-hidden weight="duotone" size={21} />}
            {label}
          </>
        );
        return !maintenance ? (
          <Link
            key={href}
            href={href}
            prefetch={href === "/gallery" ? false : undefined}
            onClick={close}
            aria-current={
              path === href
                ? "page"
                : path.startsWith(href + "/")
                  ? "location"
                  : undefined
            }
          >
            {item}
          </Link>
        ) : (
          <span key={href} role="link" aria-disabled="true">
            {item}
          </span>
        );
      })}
    </nav>
  );
  const book = (drawer = false) => {
    const content = (
      <>
        Book now
        <i>
          <ArrowUpRightIcon aria-hidden />
        </i>
      </>
    );
    const id = drawer ? "drawer-book" : undefined;
    return (
      <AppointmentButton id={id} className="book">
        {content}
      </AppointmentButton>
    );
  };
  return (
    <Playback.Provider
      value={{ covered: !!overlay, paused, pause, open, services }}
    >
      <div
        className={
          paused || (overlay && overlay !== "drawer") ? "bliss freeze" : "bliss"
        }
        data-theme={theme}
      >
        <header>
          <Link
            href="/"
            className="home-link"
            aria-label={site.name + " home"}
            onClick={close}
          >
            <Brand site={site} />
          </Link>
          {nav}
          <div className="tools">
            <button
              id="light"
              title={themeLabel}
              aria-label={themeLabel}
              onClick={toggle}
            >
              <ThemeIcon />
            </button>
            {book()}
            <button
              id="menu"
              aria-label="Open menu"
              aria-controls="drawer"
              aria-haspopup="dialog"
              aria-expanded={overlay === "drawer"}
              onClick={() => open("drawer")}
            >
              <MenuIcon />
            </button>
          </div>
        </header>
        {children}
        <Dialog
          id="drawer"
          label={site.name + " menu"}
          open={overlay === "drawer"}
          close={close}
          onSwipe={(d) => {
            if (d > 0) close();
          }}
        >
          <div className="drawer-body">
            <div className="drawer-head">
              <Link
                href="/"
                className="home-link"
                aria-label={site.name + " home"}
                onClick={close}
              >
                <Brand site={site} compact />
              </Link>
              <button className="close" aria-label="Close menu" onClick={close}>
                <XIcon aria-hidden />
              </button>
            </div>
            {nav}
            <div className="drawer-bottom">
              {!maintenance && (
                <button id="drawer-tour" onClick={() => open("tour")}>
                  <span>
                    <small>{site.location}</small>Inside Bliss
                  </span>
                  <i>
                    <PlayIcon aria-hidden weight="fill" />
                  </i>
                </button>
              )}
              {book(true)}
            </div>
          </div>
        </Dialog>
        {appointment !== null && (
          <AppointmentDialog
            site={site}
            close={close}
            initialService={appointment}
          />
        )}
        {overlay === "tour" && <Tour city={site.city} close={close} />}
        {(overlay === "booking" || overlay === "treatments" || treatment) && (
          <Booking
            initialMinutes={detail?.minutes}
            site={site}
            services={services}
            showMenu={overlay === "treatments"}
            initialTreatment={treatment}
            close={close}
          />
        )}
      </div>
    </Playback.Provider>
  );
}
