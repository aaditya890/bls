import { cache } from "react";
import "server-only";
import { cookies } from "next/headers";
import { client, retryBookingConnection } from "../../lib/supabase";

export const key =
  process.env.NODE_ENV === "production" ? "__Host-bls" : "bls-dev";
export const cookieOptions = {
  secure: process.env.NODE_ENV === "production",
  httpOnly: true,
  sameSite: "strict",
  path: "/",
} as const;
export const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
// A signed-in device lasts twelve hours. public.panel_access() holds the same
// window in the database, and Supabase Auth must issue tokens that live as long.
export const sessionHours = 12;
export function canSignIn() {
  return Boolean(
    ownerEmail &&
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.ADMIN_SESSION_KEY &&
    process.env.ADMIN_SESSION_KEY.length >= 32,
  );
}
export async function ownerClient() {
  if (!canSignIn()) return null;
  const token = (await cookies()).get(key)?.value;
  return token ? client(token) : null;
}
type Device = {
  sid: string;
  started: string;
  device: string;
  current_device: boolean;
};
export async function sessions(start = 0): Promise<Device[]> {
  const db = await ownerClient();
  if (!db) return [];
  const { data, error } = await db
    .rpc("list_owner_devices")
    .order("started", { ascending: false })
    .order("sid")
    .range(start, start + 20);
  if (error || !Array.isArray(data)) throw Error("Could not load sessions.");
  return data;
}

// A visit is over when its out time has passed, whether or not anybody said
// so. The panel settles the ones whose time is up, so the lists, the
// dashboard counts and the charts all agree with the clock.
//
// The cookie is read here and the round trip left for after the page has
// gone out: settling visits is housekeeping, and the owner should not wait
// on it. A visit closes on the minute at worst, so sweeping once every half
// minute is as sharp as the thing being measured, and the sweep changes
// nothing when it runs twice. Each instance keeps its own clock, which costs
// at most one extra sweep apiece.
let sweptAt = 0;
// The tests put a visit's out time behind them and reload, so they shorten
// the wait rather than sit through it.
const sweepEvery = Number(process.env.ADMIN_SWEEP_MS ?? 30_000);
export async function dueVisitSweep() {
  const db = await ownerClient();
  return async () => {
    if (!db || Date.now() - sweptAt < sweepEvery) return;
    sweptAt = Date.now();
    // The counts being a minute stale must never cost the owner the panel.
    await db.rpc("close_due_visits");
  };
}

export type Access = {
  role: "admin" | "staff";
  permissions: string[];
  email: string;
  // From the staff profile. The admin has none until one is set.
  name?: string | null;
};
export const access = cache(async (): Promise<Access | null> => {
  const db = await ownerClient();
  if (!db) return null;
  const { data, error, status } = await retryBookingConnection((signal) =>
    db.rpc("panel_access").abortSignal(signal),
  );
  if (error && (status === 0 || status === 429 || status >= 500))
    throw Error("Temporary connection problem");
  if (
    error ||
    !data ||
    !Array.isArray(data.permissions) ||
    !["admin", "staff"].includes(data.role)
  )
    return null;
  if (data.role === "admin" && data.email !== ownerEmail) return null;
  return data;
});
// Any one of the permissions named is enough.
export function allowed(person: Access, ...areas: string[]) {
  return areas.some(
    (area) =>
      person.role === "admin" ||
      area === "account" ||
      (area !== "admin" && person.permissions.includes(area)),
  );
}
export async function workspace(...areas: string[]) {
  const person = await access();
  if (!person || !allowed(person, ...areas)) return null;
  return ownerClient();
}
