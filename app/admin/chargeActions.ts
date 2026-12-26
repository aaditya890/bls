"use server";
import { revalidatePath } from "next/cache";
import { access, allowed, workspace } from "./owner";
import { splitAmounts } from "./visitDetails";
import { listSize } from "./paging";
import { toPaise, uuid } from "./model";
import { adminPath } from "./path";

// Extra charges are for the owner and for a staff login that was given them.
// The permissions screen calls them Visit Plus and gives seeing, adding,
// changing and deleting one by one. Every action here asks for its own, and so
// does the database.
export type ExtraCharge = { id: string; cash: number; upi: number };
export type ChargeSummary = {
  since: string | null;
  until: string;
  cash: number;
  upi: number;
  charges: number;
  visits: number;
  daily: { dt: string; paise: number }[];
  rows: (ExtraCharge & {
    at: string;
    code: number | null;
    name: string | null;
    service: string | null;
  })[];
};
export type ChargePeriod = "today" | "week" | "month" | "all";

const fields = "id,appointment_id,cash_paise,upi_paise";
type Row = {
  id: string;
  appointment_id: string;
  cash_paise: number;
  upi_paise: number;
};
const charge = (row: Row): ExtraCharge => ({
  id: row.id,
  cash: row.cash_paise,
  upi: row.upi_paise,
});

const denied = "Access unavailable. Check your permissions or sign in again.";
function reason(error: { code?: string }, saving = false) {
  switch (error.code) {
    // The table or its summary is not in this database yet.
    case "PGRST202":
    case "PGRST205":
    case "42P01":
      return "Extra charges are not switched on in the database yet.";
    case "42501":
      return denied;
    case "23503":
      return "This appointment is no longer available. Refresh the list.";
    case "23514":
      return "Enter an amount above zero.";
    case "PGRST116":
      return "This charge was changed elsewhere. Refresh and try again.";
    case "":
    case undefined:
      return saving
        ? "Connection interrupted. Try again; it will not be added twice."
        : "Connection interrupted. Please try again.";
    default:
      return "Could not open the extra charges. Refresh and try again.";
  }
}

export async function loadCharges(
  visits: string[],
): Promise<{ list?: Record<string, ExtraCharge[]>; issue?: string }> {
  const db = await workspace("charges");
  if (!db) return { issue: denied };
  if (
    !Array.isArray(visits) ||
    !visits.length ||
    visits.length > listSize ||
    !visits.every((id) => typeof id === "string" && uuid.test(id))
  )
    return { issue: "Refresh the list and try again." };
  const { data, error } = await db
    .from("extra_charges")
    .select(fields)
    .in("appointment_id", visits)
    .order("created_at")
    .order("id");
  if (error) return { issue: reason(error) };
  const list: Record<string, ExtraCharge[]> = {};
  for (const id of visits) list[id] = [];
  for (const row of data as Row[]) list[row.appointment_id]?.push(charge(row));
  return { list };
}

export async function saveCharge(
  form: FormData,
): Promise<{ charge?: ExtraCharge; issue?: string }> {
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const db = await workspace(value("id") ? "charges_edit" : "charges_add");
  if (!db) return { issue: denied };
  const id = value("id"),
    visit = value("visit"),
    requestId = value("requestId"),
    type = value("paid_by");
  if (!uuid.test(visit) || !uuid.test(id || requestId))
    return { issue: "Please reopen the form and try again." };
  if (!["cash", "upi", "split"].includes(type))
    return { issue: "Choose Cash, UPI or Cash + UPI." };
  const amount = toPaise(value("amount")) ?? 0;
  const amounts =
    type === "split"
      ? splitAmounts(form)
      : amount > 0
        ? {
            cash_paise: type === "cash" ? amount : 0,
            upi_paise: type === "upi" ? amount : 0,
          }
        : null;
  if (!amounts)
    return {
      issue:
        type === "split"
          ? "Enter both the Cash and the UPI amount."
          : "Enter an amount above zero.",
    };
  const table = db.from("extra_charges");
  const change = (key: string) =>
    table
      .update(amounts)
      .eq("id", key)
      .eq("appointment_id", visit)
      .select(fields)
      .single();
  let saved = id
    ? await change(id)
    : await table
        .insert({ id: requestId, appointment_id: visit, ...amounts })
        .select(fields)
        .single();
  // The first try was saved and only its answer got lost. The open form still
  // holds that one charge, so bring it up to date instead of adding another. A
  // login that may add but not change gets back the one that was saved.
  if (!id && saved.error?.code === "23505") {
    const person = await access();
    saved =
      person && allowed(person, "charges_edit")
        ? await change(requestId)
        : await table
            .select(fields)
            .eq("id", requestId)
            .eq("appointment_id", visit)
            .single();
  }
  if (saved.error) return { issue: reason(saved.error, true) };
  revalidatePath(adminPath);
  return { charge: charge(saved.data as Row) };
}

export async function removeCharge(
  visit: string,
  id: string,
): Promise<{ issue?: string }> {
  const db = await workspace("charges_delete");
  if (!db) return { issue: denied };
  if (
    typeof visit !== "string" ||
    typeof id !== "string" ||
    !uuid.test(visit) ||
    !uuid.test(id)
  )
    return { issue: "Refresh the list and try again." };
  // Nothing left to delete is the result that was asked for.
  const { error } = await db
    .from("extra_charges")
    .delete()
    .eq("id", id)
    .eq("appointment_id", visit);
  if (error) return { issue: reason(error) };
  revalidatePath(adminPath);
  return {};
}

const days: Record<ChargePeriod, number | null> = {
  today: 1,
  week: 7,
  month: 30,
  all: null,
};
export async function loadChargeSummary(
  period: ChargePeriod,
  skip = 0,
): Promise<{ summary?: ChargeSummary; issue?: string }> {
  const db = await workspace("charges");
  if (!db) return { issue: denied };
  if (!Object.hasOwn(days, period) || !Number.isInteger(skip) || skip < 0)
    return { issue: "Refresh the page and try again." };
  const { data, error } = await db.rpc("extra_charge_summary", {
    days: days[period],
    skip_rows: Math.min(skip, 1000000),
  });
  if (error) return { issue: reason(error) };
  return data ? { summary: data as ChargeSummary } : { issue: denied };
}
