"use server";
import { client, retryBookingConnection } from "../../lib/supabase";
import { guestContact, visitTime } from "../../lib/appointments";

export async function requestVisit(data: FormData) {
  const contact = guestContact(data);
  if (!contact) return "Enter your name and a 10-digit Indian mobile number.";
  const slot = visitTime(data);
  if (!slot)
    return "Choose a future time between 11 AM and 10 PM IST, before closing.";
  const service = data.get("service");
  if (
    service &&
    (typeof service !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(service))
  )
    return "Choose an available service or leave it blank.";
  const db = client();
  if (db) {
    // Supabase serializes requests by phone and deduplicates the same slot.
    const booking = { ...contact, slot, requested_service: service || null };
    const { error, status } = await retryBookingConnection((signal) =>
      db.rpc("request_appointment", booking).abortSignal(signal),
    );
    if (!error) return "sent";
    if (error.message === "Request limit reached")
      return "Request limit reached. Please call the spa or try again in an hour.";
    if (error.message === "Invalid service")
      return "That service is no longer available. Please change your selection.";
    if (error.message === "Invalid time")
      return "Please choose a future time during opening hours.";
    console.warn("Appointment request failed", { status, code: error.code });
  }
  return "unavailable";
}
