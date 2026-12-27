import "server-only";
import { googleProfile } from "../config/site";

export function visitTime(
  data: FormData,
  source: "website" | "panel" = "website",
) {
  const date = String(data.get("date") ?? "").trim(),
    time = String(data.get("time") ?? "")
      .trim()
      .replace(/^(\d\d:\d\d):00(?:\.0+)?$/, "$1");
  const slot = date + "T" + time + ":00+05:30";
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    // Opening hours and the future are the website's rules. At the counter
    // the time records when the guest was seen, and filling a form takes a
    // minute or two, so neither applies there.
    (source === "website" &&
      (time < googleProfile.opens ||
        time >= googleProfile.closes ||
        !(Date.parse(slot) > Date.now()))) ||
    !Number.isFinite(Date.parse(slot)) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return null;
  return slot;
}

// The counter may not have a number for a guest. A website request always does,
// and keeps it when its details are corrected.
export function guestContact(data: FormData, needsPhone = false) {
  const guest = String(data.get("name") ?? "").trim();
  const mobile = String(data.get("phone") ?? "")
    .trim()
    .replace(/[\s()\u2010-\u2015-]/g, "")
    .replace(/^(?:\+?91|0)(?=[6-9]\d{9}$)/, "");
  if (guest.length < 2 || guest.length > 80) return null;
  if (!mobile && !needsPhone) return { guest, mobile: null };
  return /^[6-9]\d{9}$/.test(mobile) ? { guest, mobile } : null;
}
export const contactError =
  "Enter the guest's name. The phone number can be left empty, or must be a 10-digit Indian mobile number.";
