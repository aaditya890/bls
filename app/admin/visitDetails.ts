import "server-only";
import { rooms, toPaise } from "./model";
import { access } from "./owner";

// The 011 migration advertises support in the existing session response.
export async function hasVisitDetails() {
  const panel = await access();
  return !!panel && "admin_schema" in panel && Number(panel.admin_schema) >= 11;
}

export const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function completedStart(form: FormData) {
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  const slot = date + "T" + time + ":00+05:30";
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !clockPattern.test(time) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    // No longer "past or current": the minute spent filling the form used to
    // be enough to push the start time out of reach.
    !Number.isFinite(Date.parse(slot))
  )
    return null;
  return slot;
}

export function splitAmounts(form: FormData, total?: number) {
  const cash_paise = toPaise(String(form.get("cash") ?? ""));
  const upi_paise = toPaise(String(form.get("upi") ?? ""));
  if (
    !cash_paise ||
    !upi_paise ||
    (total !== undefined && cash_paise + upi_paise !== total)
  )
    return null;
  return { cash_paise, upi_paise };
}
export const splitError =
  "Enter positive Cash and UPI amounts that add up to the total.";

export function visitDetails(form: FormData) {
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const room = value("room");
  const amount = toPaise(value("amount")),
    exit = value("out_time");
  if (amount === null)
    return { error: "Enter the agreed amount in rupees." } as const;
  if (!clockPattern.test(exit) || exit === value("time"))
    return { error: "Choose an out time different from the in time." } as const;
  if (room && !rooms.includes(room))
    return { error: "Choose a room from 01 to 10." } as const;
  return {
    values: {
      agreed_paise: amount,
      room: room || null,
      other_therapist: null,
      out_clock:
        form.get("walk_in") === "on" && form.get("auto_exit") === "yes"
          ? null
          : exit,
    },
  } as const;
}
