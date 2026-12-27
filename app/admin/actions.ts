"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { client, retryBookingConnection } from "../../lib/supabase";
import {
  key,
  cookieOptions,
  ownerClient,
  canSignIn,
  ownerEmail,
  access,
  workspace,
  sessionHours,
} from "./owner";
import { revalidatePath } from "next/cache";
import { contactError, guestContact, visitTime } from "../../lib/appointments";
import {
  splitAmounts,
  splitError,
  visitDetails,
  hasVisitDetails,
  completedStart,
} from "./visitDetails";
import { adminPath } from "./path";
import { searchTerm, href, type Guest, uuid, methods, unpaid } from "./model";

function deviceName(ua: string) {
  const browser = /Edg/.test(ua)
    ? "Edge"
    : /Firefox|FxiOS/.test(ua)
      ? "Firefox"
      : /Chrome|CriOS/.test(ua)
        ? "Chrome"
        : /Safari/.test(ua)
          ? "Safari"
          : "Browser";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Macintosh/.test(ua)
          ? "Mac"
          : /Windows/.test(ua)
            ? "Windows"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  return os ? browser + " on " + os : browser;
}

// An access token names the Supabase session it was issued for. Reading the
// claim is not trusting it: end_session ends nothing the caller does not
// already own, and a token whose own lifetime has run out still names it.
function sessionOf(token: string) {
  const body = token.split(".")[1];
  if (!body) return null;
  try {
    const claim = JSON.parse(
      Buffer.from(body, "base64url").toString(),
    )?.session_id;
    return typeof claim === "string" && uuid.test(claim) ? claim : null;
  } catch {
    return null;
  }
}

export async function login(form: FormData) {
  if (!canSignIn()) redirect(adminPath);
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(form.get("password") ?? "");
  const db = client();
  if (
    !db ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    email.length > 254 ||
    !password ||
    password.length > 512
  )
    redirect(adminPath + "?error=login");

  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error?.status === 429) redirect(adminPath + "?error=wait");
  if (error || !data.session) redirect(adminPath + "?error=login");
  const token = data.session.access_token;
  const ua = (await headers()).get("user-agent") ?? "";
  const registered = await client(token)!.rpc("register_owner_device", {
    session_key: process.env.ADMIN_SESSION_KEY,
    device_name: deviceName(ua),
  });
  if (registered.error || registered.data !== true) {
    await db.auth.signOut({ scope: "local" });
    redirect(adminPath + "?error=login");
  }
  const profile = await client(token)!.rpc("panel_access");
  if (
    !profile.data ||
    profile.data.email !== email ||
    (profile.data.role === "admin" && email !== ownerEmail)
  ) {
    await db.auth.signOut({ scope: "local" });
    redirect(adminPath + "?error=login");
  }
  const jar = await cookies();
  // This sign-in replaces the browser's only copy of the old token, so the
  // session behind it can never be used from here again. End it, or it sits
  // in Active sessions as a device nobody is on until its window runs out.
  const replaced = jar.get(key)?.value;
  const stale = replaced && replaced !== token ? sessionOf(replaced) : null;
  if (stale) await client(token)!.rpc("end_session", { target: stale });
  jar.set(key, token, {
    ...cookieOptions,
    maxAge: Math.min(sessionHours * 3600, data.session.expires_in),
  });
  jar.set(key + "-challenge", "", { ...cookieOptions, maxAge: 0 });
  redirect(adminPath);
}

export async function changePassword(form: FormData) {
  const current = String(form.get("current") ?? "");
  const password = String(form.get("password") ?? "");
  if (
    password.length < 12 ||
    password.length > 128 ||
    password === current ||
    password !== form.get("repeat")
  )
    redirect(adminPath + "?tab=settings&error=mismatch#security");
  const owner = await ownerClient();
  const auth = client();
  const me = await access();
  if (!owner || !auth || !me) redirect(adminPath + "?error=expired");
  if (!current || current.length > 512)
    redirect(adminPath + "?tab=settings&error=current#security");
  // Use a fresh password session for this operation only. It cannot open the CRM.
  const check = await auth.auth.signInWithPassword({
    email: me.email,
    password: current,
  });
  if (check.error?.status === 429)
    redirect(adminPath + "?tab=settings&error=wait#security");
  if (check.error || !check.data.session)
    redirect(adminPath + "?tab=settings&error=current#security");
  if (!(await owner.rpc("panel_access")).data) {
    await auth.auth.signOut({ scope: "local" });
    redirect(adminPath + "?error=expired");
  }
  const { error } = await auth.auth.updateUser({
    password,
    current_password: current,
  });
  if (error) {
    await auth.auth.signOut({ scope: "local" });
    redirect(adminPath + "?tab=settings&error=change#security");
  }
  const result = await auth.auth.signOut({ scope: "global" });
  (await cookies()).set(key, "", { ...cookieOptions, maxAge: 0 });
  redirect(
    result.error ? adminPath + "?error=changed" : adminPath + "?changed=1",
  );
}

export async function revoke(form: FormData) {
  const target = String(form.get("sid") ?? "");
  // Return to the page of the list the device was removed from.
  const paged = String(form.get("devices") ?? "");
  const list = (params: Record<string, string>) =>
    href("settings", {
      devices: /^[1-9]\d{0,5}$/.test(paged) ? paged : undefined,
      ...params,
    }) + "#devices";
  const db = await ownerClient();
  if (!db || (target !== "current" && !uuid.test(target)))
    redirect(list({ error: "session" }));
  const request = db.rpc("list_owner_devices");
  const { data } = await (
    target === "current"
      ? request.eq("current_device", true)
      : request.eq("sid", target)
  ).limit(1);
  const device = data?.find((s: { sid: string; current_device: boolean }) =>
    target === "current" ? s.current_device : s.sid === target,
  );
  if (!device) redirect(list({ error: "session" }));
  const result = await db.rpc("end_session", { target: device.sid });
  if (result.error || result.data !== true)
    redirect(list({ error: "session" }));
  if (device.current_device) {
    (await cookies()).set(key, "", { ...cookieOptions, maxAge: 0 });
    redirect(adminPath);
  }
  redirect(list({ removed: "1" }));
}

export async function lookupGuests(term: string) {
  if (typeof term !== "string" || term.trim().length < 2 || term.length > 80)
    return [];
  const db = await workspace("visits", "customers");
  if (!db) return [];
  const { data, error } = await db.rpc(
    (await hasVisitDetails()) ? "panel_customers" : "customer_page",
    {
      term: searchTerm(term),
      edge_at: null,
      edge_id: null,
      backwards: false,
      take_rows: 8,
    },
  );
  if (error) throw Error("Search unavailable");
  return (data ?? []).slice(0, 8) as Guest[];
}

export async function bookAppointment(form: FormData) {
  // Confirming a website request changes a visit that is already there. A visit
  // written down from Customers is an addition to that tab.
  const db = await workspace(
    String(form.get("pendingId") ?? "")
      ? "visits_edit"
      : form.get("entry") === "customer"
        ? "customers_add"
        : "visits_add",
  );
  if (!db) return { error: "Sign in again to manage appointments." };
  const id = (k: string) => String(form.get(k) || "") || null;
  const details = await hasVisitDetails();
  const pending = id("pendingId"),
    customer = id("customer"),
    therapist = id("therapist"),
    choice = id("paid_by"),
    paid = pending && choice === unpaid ? null : choice;
  if (
    [pending, customer, therapist].some((v) => v && !uuid.test(v)) ||
    (paid && !methods.includes(paid) && !(details && paid === "split"))
  )
    return { error: "Check the booking details." };
  const contact = customer || pending ? null : guestContact(form);
  if (!contact && !customer && !pending) return { error: contactError };
  const walkIn = !pending && form.get("walk_in") === "on";
  const completed = form.get("entry") === "customer";
  if (completed && (pending || walkIn || !details))
    return { error: "Refresh Customers before saving this visit." };
  const slot = completed
    ? completedStart(form)
    : walkIn
      ? null
      : visitTime(form, "panel");
  if (completed && !slot)
    return {
      error: "Check the visit date and start time in IST.",
    };
  if (!walkIn && !slot)
    return { error: "Check the date and start time in IST." };
  // The database checks the selected duration and price under the service
  // row lock. Avoid fetching the whole catalogue again during a save.
  const requestId = id("requestId");
  const selected = /^([a-z0-9]+(?:-[a-z0-9]+)*)\/(\d{1,4})$/.exec(
    id("session") ?? "",
  );
  const price = id("price");
  if (
    !selected ||
    !price ||
    !/^\d{1,7}$/.test(price) ||
    !requestId ||
    !uuid.test(requestId)
  )
    return { error: "Check the service and duration and try again." };
  if (!details && form.has("amount"))
    return { error: "Refresh to check the latest visit fields." };
  const extra = details ? visitDetails(form) : null;
  if (extra?.error) return { error: extra.error };
  const agreed = extra?.values?.agreed_paise ?? Number(price) * 100;
  if (paid && agreed === 0)
    return { error: "A visit with no charge has no payment type." };
  if (!choice && agreed > 0) return { error: "Choose the payment type." };
  const parts =
    paid === "split" ? splitAmounts(form, extra?.values?.agreed_paise) : null;
  if (paid === "split" && !parts) return { error: splitError };
  const common = {
    request_id: requestId,
    guest: contact?.guest ?? null,
    mobile: contact?.mobile ?? null,
    slot,
    service: selected[1],
    duration_minutes: Number(selected[2]),
    expected_price: Number(price),
    customer,
    therapist,
  };
  const visit = {
    agreed_paise: extra?.values?.agreed_paise,
    out_clock: extra?.values?.out_clock,
    room: extra?.values?.room,
  };
  const booking = parts
    ? { ...common, ...visit, pending_id: pending, completed, ...parts }
    : {
        ...common,
        paid_by: paid,
        ...(completed ? visit : { ...extra?.values, pending_id: pending }),
      };
  const { data, error } = await retryBookingConnection((signal) =>
    db
      .rpc(
        parts
          ? "save_split_visit"
          : completed
            ? "save_customer_visit"
            : details
              ? "save_panel_visit"
              : "save_panel_booking",
        booking,
      )
      .abortSignal(signal),
  );
  if (error?.message === "Invalid split") return { error: splitError };
  if (error?.message === "Inactive staff")
    return { error: "Select an active therapist or leave unassigned." };
  if (completed && error?.message === "Invalid time")
    return { error: "Check the visit date and start time in IST." };
  if (error?.code === "23505")
    return { error: "A booking already exists for this number and time." };
  if (error?.message === "Invalid time" && walkIn)
    return { error: "Check the visit date and start time in IST." };
  if (error?.message === "Invalid out time")
    return { error: "Choose a different out time." };
  if (error?.message === "Rate changed")
    return { error: "Rate changed. Refresh to confirm the updated price." };
  if (error?.message === "Already saved")
    return { error: "Already saved. Refresh the list to see the appointment." };
  if (error?.message === "Not pending")
    return { error: "This request has already been handled." };
  if (error?.message === "Customer mismatch")
    return {
      error: "Choose a customer with the same phone number as the request.",
    };
  if (error || !data)
    return {
      error: "Booking could not be verified. Refresh before trying again.",
    };
  // A visit written down after its out time is over already. Close it before
  // the list is drawn again, or it shows as booked until the next look.
  if (slot && Date.parse(slot) < Date.now()) await db.rpc("close_due_visits");
  revalidatePath(adminPath);
  return { error: null };
}

export async function loadTherapists(start: number) {
  if (!Number.isInteger(start) || start < 0 || start > 100000)
    throw Error("Invalid range");
  const db = await workspace("visits", "customers");
  if (!db) throw Error("Access unavailable");
  const result = await db
    .rpc("staff_directory")
    .order("name")
    .order("id")
    .range(start, start + 20);
  if (result.error) throw Error("Directory unavailable");
  return result.data as { id: string; name: string }[];
}
