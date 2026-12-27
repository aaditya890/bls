import { adminPath } from "./path";

export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const rooms = Array.from({ length: 10 }, (_, i) =>
  String(i + 1).padStart(2, "0"),
);
export const jobTitles = ["Therapist", "Receptionist", "Manager"];
export const methods = ["cash", "upi", "card"];
// What the payment field sends for a website request confirmed before the guest
// has paid. Every other visit is written down with how it was paid.
export const unpaid = "unpaid";
export const labels: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
};
export function toPaise(value: string) {
  return /^\d{1,9}(\.\d{1,2})?$/.test(value)
    ? Math.round(Number(value) * 100)
    : null;
}

// What the admin can allow a staff login, tab by tab. Seeing a tab goes by the
// tab's own name, "visits", and the rest by "visits_add", "visits_edit" and
// "visits_delete".
export const actions = ["view", "add", "edit", "delete"] as const;
export type Action = (typeof actions)[number];
export const tabGrants: {
  area: string;
  label: string;
  can: readonly Action[];
  // Extra charges sit on the visits, so they need that tab as well.
  needs?: string;
}[] = [
  { area: "dashboard", label: "Dashboard", can: ["view"] },
  { area: "visits", label: "Appointments", can: actions },
  { area: "customers", label: "Customers", can: actions },
  { area: "services", label: "Services & packages", can: actions },
  { area: "staff", label: "Staff", can: actions },
  { area: "expenses", label: "Expenses", can: actions },
  { area: "charges", label: "Visit Plus", can: actions, needs: "visits" },
  { area: "website", label: "Website", can: actions },
];
export const grantKey = (area: string, action: Action) =>
  action === "view" ? area : area + "_" + action;
export const grants = tabGrants.flatMap(({ area, can }) =>
  can.map((action) => grantKey(area, action)),
);
// Nobody can add to, change or delete from a tab they cannot see. The database
// refuses the one without the other as well.
export function withView(given: string[]) {
  return [
    ...new Set(
      given.flatMap((key) => {
        const area = key.split("_")[0];
        const needs = tabGrants.find((tab) => tab.area === area)?.needs;
        return needs ? [needs, area, key] : [area, key];
      }),
    ),
  ];
}
// What goes when seeing a tab is taken away: all of it, and all that needs it.
export function withoutView(given: string[], area: string) {
  const gone = tabGrants
    .filter((tab) => tab.area === area || tab.needs === area)
    .map((tab) => tab.area);
  return given.filter((key) => !gone.includes(key.split("_")[0]));
}
// Where each kind of record lives. "admin" is never given to a staff login.
const recordAreas: Record<string, string> = {
  visit: "visits",
  customer: "customers",
  payment: "admin",
  service: "services",
  staff: "staff",
  permissions: "admin",
  expense: "expenses",
  expense_name: "expenses",
  group: "expenses",
  review: "website",
  announcement: "website",
  contact: "website",
};
export function recordGrant(kind: string, action: Exclude<Action, "view">) {
  if (!Object.hasOwn(recordAreas, kind)) return null;
  const area = recordAreas[kind];
  return area === "admin" ? area : grantKey(area, action);
}
export const categories = ["Body massage", "Special therapies", "Packages"];
export type Guest = {
  code?: number;
  id: string;
  name: string;
  phone: string | null;
  visits: number;
  last_visit: string | null;
  created_at?: string;
};
export type Therapist = { id: string; name: string };
export type Query = {
  tab?: string;
  filter?: string;
  q?: string;
  page?: string;
  before?: string;
  after?: string;
  groups?: string;
  names?: string;
  devices?: string;
  customer?: string;
  group?: string;
  error?: string;
  removed?: string;
  changed?: string;
};
export function searchTerm(value: string) {
  const v = value
    .trim()
    .slice(0, 80)
    .replace(/^#(?=\d+$)/, "");
  return /^[+\d ()-]+$/.test(v)
    ? v.replace(/[ ()-]/g, "").replace(/^\+91/, "")
    : v;
}
export const tz = "Asia/Kolkata";
export { spaDate as localDay } from "../../lib/spaDate";
const appointmentClock = new Intl.DateTimeFormat("en-US", {
  timeZone: tz,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
export function displayTime(value: string) {
  return appointmentClock.format(new Date(value));
}
// Time inputs and validation need the 24-hour value.
export function localTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}
// en-IN writes "am" and "pm" where the appointment clock writes "AM" and
// "PM"; the panel shows both side by side, so settle on the louder one.
export function upperDayPeriod(parts: Intl.DateTimeFormatPart[]) {
  return parts
    .map((part) =>
      part.type === "dayPeriod" ? part.value.toUpperCase() : part.value,
    )
    .join("");
}
export function day(value: string, withTime = false) {
  return upperDayPeriod(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: tz,
      dateStyle: "medium",
      timeStyle: withTime ? "short" : undefined,
    }).formatToParts(new Date(value)),
  );
}
export function rupees(paise: number) {
  return (
    "₹" +
    (paise / 100).toLocaleString("en-IN", {
      minimumFractionDigits: paise % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
export function pageNumber(q: Query) {
  return q.page && /^[1-9]\d{0,5}$/.test(q.page) ? Number(q.page) : 1;
}
export function href(
  tab: string,
  params: Record<string, string | undefined> = {},
) {
  const query = new URLSearchParams({ tab });
  for (const [key, value] of Object.entries(params))
    if (value) query.set(key, value);
  return adminPath + "?" + query;
}

export function recordCode(
  prefix: "APT" | "GRP" | "NAM" | "EXP",
  code?: number,
) {
  return code == null ? "" : prefix + "-" + String(code).padStart(3, "0");
}
