import { Suspense } from "react";
import { after } from "next/server";
import { cookies } from "next/headers";
import { ThemePicker } from "../admin/ThemePicker";
import {
  adminTheme,
  defaultTheme,
  themeCookie,
  type AdminTheme,
} from "../admin/themes";
import localFont from "next/font/local";
import { Schedule, Customers, Dashboard } from "../admin/Schedule";
import {
  Expenses,
  Services,
  StaffList,
  Permissions,
  Website,
} from "../admin/Records";
import { PanelLink } from "../admin/Navigation";
import { Modal, Toast } from "../admin/Controls";
import {
  day,
  href,
  pageNumber,
  upperDayPeriod,
  type Query,
} from "../admin/model";
import { OwnerPasswordFields } from "../admin/OwnerPasswordFields";
import { OwnerSubmit, OwnerForm } from "../admin/OwnerSubmit";
import { SessionGuard, LiveSessions } from "../admin/SessionGuard";
import { changePassword, login, revoke } from "../admin/actions";
import {
  access,
  allowed,
  canSignIn,
  dueVisitSweep,
  sessions,
  sessionHours,
} from "../admin/owner";
import { SquaresFourIcon } from "@phosphor-icons/react/dist/ssr/SquaresFour";
import { CalendarCheckIcon } from "@phosphor-icons/react/dist/ssr/CalendarCheck";
import { UsersIcon } from "@phosphor-icons/react/dist/ssr/Users";
import { LeafIcon } from "@phosphor-icons/react/dist/ssr/Leaf";
import { IdentificationCardIcon } from "@phosphor-icons/react/dist/ssr/IdentificationCard";
import { WalletIcon } from "@phosphor-icons/react/dist/ssr/Wallet";
import { GlobeIcon } from "@phosphor-icons/react/dist/ssr/Globe";
import { GearSixIcon } from "@phosphor-icons/react/dist/ssr/GearSix";
import { FlowerLotusIcon } from "@phosphor-icons/react/dist/ssr/FlowerLotus";

import { ArrowSquareOutIcon } from "@phosphor-icons/react/dist/ssr/ArrowSquareOut";
import "../admin/admin.css";
const font = localFont({
  src: "../(public)/fonts/modern.woff2",
  weight: "200 800",
  display: "swap",
});
export const metadata = {
  title: "Bliss Spa · Private workspace",
  robots: { index: false, follow: false },
};
const button = "primary";
const messages = new Map([
  ["login", "Check your email and password and try again."],
  ["wait", "Too many attempts. Please wait before trying again."],
  ["expired", "Your session ended. Sign in again."],
  ["session", "Session change could not be verified. Refresh and try again."],
  ["current", "The current password was incorrect."],
  [
    "mismatch",
    "Choose a different password of 12–128 characters and enter it twice.",
  ],
  ["change", "Password change failed. Try a different password."],
  ["changed", "Password changed. Sign in to check your other sessions."],
]);
const stamp = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
// The end of the window falls inside the next twelve hours, so the clock
// alone says it.
const clock = new Intl.DateTimeFormat("en-IN", {
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const sections = [
  ["dashboard", "Dashboard", SquaresFourIcon, "dashboard"],
  ["appointments", "Appointments", CalendarCheckIcon, "visits"],
  ["customers", "Customers", UsersIcon, "customers"],
  ["services", "Services & Packages", LeafIcon, "services"],
  ["staff", "Staff Management", IdentificationCardIcon, "staff"],
  ["expenses", "Expenses", WalletIcon, "expenses"],
  ["website", "Website Management", GlobeIcon, "website"],
  ["settings", "Settings & Permissions", GearSixIcon, "account"],
] as const;
const brand = (
  <div className="wordmark">
    <FlowerLotusIcon size={38} weight="duotone" />
    <div>
      Bliss Spa<small>RAIPUR</small>
    </div>
  </div>
);

async function DeviceList({
  devices,
  query,
}: {
  devices: ReturnType<typeof sessions>;
  query: Query;
}) {
  const list = await devices;
  const page = pageNumber({ page: query.devices });
  const jump = (n: number) =>
    href("settings", { page: query.page, devices: String(n) }) + "#devices";
  return (
    <>
      {list.slice(0, 20).map((s) => (
        <div key={s.sid} className="entry">
          <div className="guest">
            <strong>{s.device}</strong>
            <small>
              Signed in{" "}
              {upperDayPeriod(stamp.formatToParts(new Date(s.started)))} IST ·
              signs out{" "}
              {upperDayPeriod(
                clock.formatToParts(
                  new Date(
                    new Date(s.started).getTime() + sessionHours * 3600000,
                  ),
                ),
              )}
            </small>
          </div>
          {s.current_device ? (
            <span className="tag booked">This device</span>
          ) : (
            <OwnerForm action={revoke}>
              <input type="hidden" name="sid" value={s.sid} />
              <input type="hidden" name="devices" value={query.devices ?? ""} />
              <OwnerSubmit className="outlineBtn" busy="Removing…">
                Remove
              </OwnerSubmit>
            </OwnerForm>
          )}
        </div>
      ))}
      {(page > 1 || list.length > 20) && (
        <nav className="bar pager" aria-label="Session pages">
          {page > 1 && <PanelLink href={jump(page - 1)}>← Newer</PanelLink>}
          <small>Page {page}</small>
          {list.length > 20 && (
            <PanelLink href={jump(page + 1)}>Older →</PanelLink>
          )}
        </nav>
      )}
    </>
  );
}
async function Security({ query, theme }: { query: Query; theme: AdminTheme }) {
  const devices = sessions((pageNumber({ page: query.devices }) - 1) * 20),
    { removed, error } = query;
  const problem = error && messages.get(error);
  const passwordError =
    !!error && ["mismatch", "change", "current", "wait"].includes(error);
  return (
    <>
      <ThemePicker initial={theme} />
      <Permissions query={query} />
      <div className="pair topAlign">
        <section className="panel inset" id="devices">
          <LiveSessions />
          <h2>Active sessions</h2>
          <p className="muted">
            Sessions last up to {sessionHours} hours. Remove a device to end its
            access.
          </p>
          {removed === "1" && <p role="status">Device signed out.</p>}
          {problem && !passwordError && <p role="alert">{problem}</p>}
          <DeviceList devices={devices} query={query} />
        </section>
        <section className="panel inset" id="security">
          <h2>Change password</h2>
          <p className="muted">
            Saving a new password signs you out on all devices.
          </p>
          {passwordError && problem && <p role="alert">{problem}</p>}
          <OwnerForm className="fields" action={changePassword}>
            <label>
              Current password
              <input
                type="password"
                name="current"
                autoComplete="current-password"
                required
                maxLength={512}
              />
            </label>
            <OwnerPasswordFields />
            <OwnerSubmit className={button} busy="Saving…">
              Save new password
            </OwnerSubmit>
          </OwnerForm>
        </section>
      </div>
    </>
  );
}
function SignIn({ query }: { query: Query }) {
  const problem = query.error && messages.get(query.error);
  return (
    <div className="login">
      <div className="panel inset">
        {brand}
        <h1>Workspace sign in</h1>
        {!canSignIn() ? (
          <p role="alert">Sign-in is unavailable.</p>
        ) : (
          <OwnerForm action={login} className="fields">
            {query.changed === "1" && (
              <p role="status">Password updated. Sign in again.</p>
            )}
            {problem && <p role="alert">{problem}</p>}
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                name="email"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={512}
              />
            </label>
            <OwnerSubmit className={button} busy="Signing in…">
              Sign in
            </OwnerSubmit>
          </OwnerForm>
        )}
        <a className="textLink" href="/">
          ← Back to Bliss Spa
        </a>
      </div>
    </div>
  );
}
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const [raw, me] = await Promise.all([searchParams, access()]);
  const query: Query = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => typeof v === "string"),
  );
  const style = "spaAdmin " + font.className;
  const theme =
    adminTheme((await cookies()).get(themeCookie)?.value) ??
    adminTheme(process.env.ADMIN_THEME) ??
    defaultTheme;
  if (!me)
    return (
      <main className={style} data-admin-theme={theme}>
        <SignIn query={query} />
      </main>
    );
  after(await dueVisitSweep());
  const items = sections.filter((s) => allowed(me, s[3]));
  const current = items.find((s) => s[0] === query.tab) ?? items[0];
  const nav = (
    <nav aria-label="Workspace">
      {items.map(([key, label, Icon]) => (
        <PanelLink
          key={key}
          href={href(key)}
          aria-current={current[0] === key ? "page" : undefined}
        >
          <Icon size={20} weight={current[0] === key ? "duotone" : "regular"} />
          {label}
        </PanelLink>
      ))}
      <a className="out" href="/" target="_blank" rel="noopener noreferrer">
        <ArrowSquareOutIcon size={19} />
        View website
      </a>
    </nav>
  );
  function section() {
    switch (current[0]) {
      case "dashboard":
        return (
          <Dashboard
            visits={allowed(me!, "visits")}
            expenses={allowed(me!, "expenses")}
          />
        );
      case "appointments":
        return <Schedule query={query} />;
      case "customers":
        return <Customers query={query} />;
      case "services":
        return <Services query={query} />;
      case "staff":
        return <StaffList query={query} />;
      case "expenses":
        return <Expenses query={query} />;
      case "website":
        return <Website query={query} />;
      case "settings":
        return <Security query={query} theme={theme} />;
    }
  }
  return (
    <div className={style} data-admin-theme={theme}>
      <SessionGuard />
      <Toast />
      <div className="shell">
        <aside>
          {brand}
          {nav}
        </aside>
        <main>
          <header>
            <div className="headMain">
              <Modal label="Open navigation" title="Bliss Spa" mobile>
                {nav}
              </Modal>
              <div>
                <small>{day(new Date().toISOString())} · IST</small>
                <h1>{current[1]}</h1>
              </div>
            </div>
            <div className="actions">
              <p className="signedIn">
                <strong title={me.name ?? undefined}>
                  {me.name || "Bliss Spa"}
                </strong>
                <span>{me.role === "admin" ? "Admin" : "Staff"}</span>
              </p>
              <OwnerForm action={revoke}>
                <input type="hidden" name="sid" value="current" />
                <OwnerSubmit className="iconBtn" busy="Signing out…" icon>
                  Sign out
                </OwnerSubmit>
              </OwnerForm>
            </div>
          </header>
          <div className="canvas">
            <Suspense
              // Keep the search input mounted when a query resets the page cursor.
              key={
                current[0] === "appointments" || current[0] === "customers"
                  ? JSON.stringify([current[0], query.customer])
                  : JSON.stringify([
                      current[0],
                      query.page,
                      query.before,
                      query.after,
                      query.group,
                      query.groups,
                      query.names,
                      query.devices,
                      query.filter,
                    ])
              }
              fallback={
                <section className="panel inset loadingRows" role="status">
                  <span>Loading {current[1]}…</span>
                  <i />
                  <i />
                  <i />
                </section>
              }
            >
              {section()}
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
