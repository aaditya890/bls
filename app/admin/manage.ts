"use server";
import { revalidatePath, updateTag } from "next/cache";
import {
  splitAmounts,
  splitError,
  clockPattern,
  visitDetails,
  hasVisitDetails,
} from "./visitDetails";
import { workspace, access, allowed } from "./owner";
import { contactError, guestContact, visitTime } from "../../lib/appointments";
import {
  categories,
  grants,
  methods,
  toPaise,
  uuid,
  jobTitles,
  recordGrant,
  withView,
} from "./model";
import { avatarKey } from "./avatars";
import { adminPath } from "./path";

class InputError extends Error {}
const passwordRule = "Use a password of 12 to 72 characters.";
function check(
  value: unknown,
  message = "Check the highlighted details.",
): asserts value {
  if (!value) throw new InputError(message);
}
// There is one announcement and one set of contact details, always there
// already, so saving either is a change and never an addition.
const single = ["announcement", "contact"];
export async function manage(form: FormData) {
  const str = (k: string) => String(form.get(k) ?? "").trim();
  const toggle = (k: string) => form.get(k) === "on";
  const field = (k: string, max: number, min = 1) => {
    const val = str(k);
    check(
      val.length >= min && val.length <= max,
      "Check the length of " + k.replaceAll("_", " ") + ".",
    );
    return val;
  };
  const integer = (k: string, min: number, max: number) => {
    const val = str(k);
    check(
      /^\d+$/.test(val) && +val >= min && +val <= max,
      "Check " + k.replaceAll("_", " ") + ".",
    );
    return +val;
  };
  const date = (k: string) => {
    const val = str(k);
    check(
      /^\d{4}-\d\d-\d\d$/.test(val) &&
        Number.isFinite(Date.parse(val)) &&
        new Date(val).toISOString().slice(0, 10) === val,
      "Enter a valid date.",
    );
    return val;
  };
  const money = (k: string) => {
    const val = str(k);
    check(/^\d{1,9}(\.\d{1,2})?$/.test(val), "Use a valid rupee amount.");
    return Math.round(Number(val) * 100);
  };
  const requestId = str("requestId");
  if (!uuid.test(requestId)) return "Please reopen the form and try again.";
  const id = str("id"),
    type = str("kind");
  const removing = str("intent") === "delete";
  const right = recordGrant(
    type,
    removing ? "delete" : id || single.includes(type) ? "edit" : "add",
  );
  if (!right) return "Unknown action.";
  const db = await workspace(right);
  if (!db)
    return "Access unavailable. Check your permissions or sign in again.";
  const person = removing ? await access() : null;
  function saved(result: {
    error: { message: string; code: string } | null;
    data: unknown;
  }) {
    if (result.error) {
      if (!result.error.code)
        throw new InputError(
          "Could not confirm the save. Check the latest entries before retrying.",
        );
      const messages: Record<string, string> = {
        "Record changed": "This entry has changed. Refresh and try again.",
        "Customer exists":
          "A customer with this name and phone already exists.",
        "Rate changed":
          "The service or price changed. Refresh and choose again.",
        "Payment exceeds rate":
          "The new price is lower than the recorded payment. Check the payment first.",
        "Invalid time": "Check the date and start time in IST.",
        "Visit changed": "Appointment changed. Refresh and try again.",
        "Invalid split": splitError,
        "Already paid": "Payment already recorded. Refresh to see it.",
        "Invalid amount": "Enter the amount taken, above zero.",
        "Verified account required":
          "This email cannot be used for a staff login. Choose another one.",
        "Invalid email": "Check the sign-in email.",
        "Invalid password": passwordRule,
        "Password needed": "Enter a password for this new login.",
        "Already linked":
          "This email or profile is already linked to another account.",
        "Inactive staff": "Select an active therapist.",
      };
      if (
        type === "permissions" &&
        ["PGRST202", "23514"].includes(result.error.code)
      )
        throw new InputError("This is not switched on in the database yet.");
      if (result.error.code === "23503") {
        const linked: Record<string, string> = {
          visit:
            person && allowed(person, "charges")
              ? "This appointment has payments or extra charges, so only the admin can delete it."
              : "This appointment has linked records and cannot be deleted. Cancel it instead, or ask your admin.",
          customer:
            "This customer has visit history. The profile must stay linked to those visits.",
          service:
            "This service has appointments. Use Edit to make it inactive instead.",
          staff:
            "This staff member has an appointment or login. Deactivate the profile to keep the history.",
          group:
            "Move the expenses and expense names to another group before deleting this one.",
          expense_name:
            "This expense name has entries. Reassign them before deleting it.",
        };
        throw new InputError(
          (removing && linked[type]) ||
            "The linked record is unavailable. Refresh and try again.",
        );
      }
      if (result.error.code === "23505")
        throw new InputError(
          type === "visit" || type === "customer"
            ? "This slot already exists for this phone number."
            : "A matching record already exists. Refresh the list to check it.",
        );
      throw new InputError(
        messages[result.error.message] ||
          "Could not save. Refresh and check your access and input.",
      );
    }
    check(result.data, "This record has changed or is unavailable.");
  }
  try {
    if (id && type !== "service") check(uuid.test(id));
    if (removing && type !== "payment") {
      check(
        [
          "visit",
          "customer",
          "service",
          "staff",
          "group",
          "expense",
          "expense_name",
          "review",
          "announcement",
        ].includes(type),
      );
      check(type === "announcement" || id);
      if (type === "service") check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id));
      const expected = String(form.get("expected") ?? "");
      check(type === "visit" ? !expected || uuid.test(expected) : !!expected);
      saved(
        await db.rpc("delete_panel_record", {
          kind: type,
          record_key: id,
          expected,
        }),
      );
    } else
      switch (type) {
        case "payment": {
          const visit = str("visit"),
            previous = str("previous"),
            method = str("paid_by");
          check(
            uuid.test(id) &&
              uuid.test(visit) &&
              methods.includes(previous) &&
              (removing || methods.includes(method)),
          );
          saved(
            await db.rpc("correct_panel_payment", {
              payment: id,
              visit,
              old_method: previous,
              new_method: removing ? null : method,
            }),
          );
          break;
        }
        case "customer": {
          const contact = guestContact(form);
          check(uuid.test(id) && contact, contactError);
          saved(
            await db.rpc("edit_panel_customer", {
              person: id,
              old_name: String(form.get("old_name") ?? ""),
              old_phone: str("old_phone") || null,
              ...contact,
            }),
          );
          break;
        }
        case "visit": {
          const op = str("operation"),
            slot = op === "move" ? visitTime(form, "panel") : null,
            paid = str("paid_by"),
            therapist = str("therapist");
          if (op === "pay" && paid === "split") {
            check(uuid.test(id));
            const amounts = splitAmounts(form);
            check(amounts, splitError);
            const receipts = str("receipts");
            if (receipts)
              check(
                (await access())?.role === "admin" && receipts.length <= 600,
              );
            const previous = receipts ? JSON.parse(receipts) : null;
            check(
              !receipts ||
                (Array.isArray(previous) && [1, 2].includes(previous.length)),
            );
            saved(
              await db.rpc("split_visit_payment", {
                visit: id,
                expected_status: str("status"),
                ...amounts,
                previous,
              }),
            );
            break;
          }
          if (op === "pay" && paid && paid !== "split" && form.has("taken")) {
            check(uuid.test(id) && methods.includes(paid));
            const taken = toPaise(str("taken"));
            check(taken !== null && taken > 0, "Enter the amount taken.");
            saved(
              await db.rpc("collect_visit_payment", {
                visit: id,
                expected_status: str("status"),
                method: paid,
                taken_paise: taken,
              }),
            );
            break;
          }
          if (op === "edit") {
            // Only a visit already linked to a customer names a session.
            const linked = form.has("session");
            const contact = form.has("phone")
              ? guestContact(form, !linked)
              : null;
            check(
              !form.has("phone") || contact,
              linked
                ? contactError
                : "Enter a name and a 10-digit Indian mobile number.",
            );
            const revision = str("revision");
            check(
              uuid.test(id) &&
                (!revision || uuid.test(revision)) &&
                (!therapist || uuid.test(therapist)),
            );
            const changed =
              form.has("date") &&
              str("date") + "T" + str("time") !== str("previous_slot");
            const details = await hasVisitDetails();
            const extra = details && linked ? visitDetails(form) : null;
            if (extra?.error) throw new InputError(extra.error);
            check(
              details || !form.has("amount"),
              "Refresh to check the latest visit fields.",
            );
            const correctPayment = str("correct_payment") || null;
            check(!correctPayment || uuid.test(correctPayment));
            const clock = str("time");
            const correction =
              details &&
              linked &&
              (await access())?.role === "admin" &&
              clockPattern.test(clock);
            const start = !changed
              ? null
              : correction
                ? date("date") + "T" + clock + ":00+05:30"
                : visitTime(form, "panel");
            check(!changed || start, "Check the date and start time in IST.");
            const session = str("session");
            const selection =
              /^([a-z0-9]+(?:-[a-z0-9]+)*)\/(\d{1,4})\/(\d{1,7})$/.exec(
                session,
              );
            const preferred = str("preference");
            check(!session || selection);
            check(
              !preferred ||
                preferred === "none" ||
                /^service\/[a-z0-9]+(-[a-z0-9]+)*$/.test(preferred),
            );
            saved(
              await db.rpc(
                details ? "edit_panel_visit_details" : "edit_panel_visit",
                {
                  ...(details
                    ? {
                        agreed_paise: null,
                        out_clock: null,
                        room: null,
                        other_therapist: null,
                        ...extra?.values,
                        correct_payment: correctPayment,
                      }
                    : {}),
                  visit: id,
                  expected_revision: revision || null,
                  guest: contact?.guest ?? null,
                  mobile: contact?.mobile ?? null,
                  slot: start,
                  treatment: selection
                    ? selection[1]
                    : preferred === "none"
                      ? ""
                      : preferred.slice(8) || null,
                  duration_minutes: selection ? Number(selection[2]) : null,
                  expected_price: selection ? Number(selection[3]) : null,
                  therapist: therapist || null,
                },
              ),
            );
            break;
          }
          check(
            uuid.test(id) &&
              ["move", "pay", "assign", "completed", "cancelled"].includes(op),
          );
          check(op !== "move" || slot, "Check the date and start time in IST.");
          check(
            op !== "pay" || methods.includes(paid),
            "Choose how the guest paid.",
          );
          check(!therapist || uuid.test(therapist));
          saved(
            await db.rpc("change_visit", {
              visit: id,
              operation: op,
              expected_status: str("status"),
              slot,
              paid_by: paid || null,
              therapist: therapist || null,
            }),
          );
          break;
        }
        case "service": {
          const title = field("title", 90, 2),
            slug =
              id ||
              title
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
          check(
            /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug),
            "Use a unique English title for a new service.",
          );
          const minutes = integer("minutes", 1, 660),
            category = str("category");
          check(categories.includes(category));
          check(
            !!str("extended_minutes") === !!str("extended_price"),
            "Fill both extended fields or leave both empty.",
          );
          const values = {
            title,
            description: field("description", 800),
            category,
            minutes,
            price: integer("price", 0, 9999999),
            published: toggle("published"),
            extended_minutes: str("extended_minutes")
              ? integer("extended_minutes", minutes + 1, 660)
              : null,
            extended_price: str("extended_price")
              ? integer("extended_price", 0, 9999999)
              : null,
            sessions: str("sessions") ? integer("sessions", 2, 500) : null,
          };
          const table = db.from("services");
          saved(
            await (
              id
                ? table.update(values).eq("slug", id)
                : table.insert({ ...values, slug })
            )
              .select("slug")
              .single(),
          );
          break;
        }
        case "staff": {
          const phone = str("phone")
            .replace(/[ ()-]/g, "")
            .replace(/^\+91/, "");
          check(
            /^[6-9]\d{9}$/.test(phone),
            "Enter a 10-digit Indian mobile number.",
          );
          const email = str("email").toLowerCase();
          check(
            !email || (/^\S+@\S+\.\S+$/.test(email) && email.length <= 254),
            "Check the email address.",
          );
          const jobTitle = str("job_title");
          check(jobTitles.includes(jobTitle), "Choose a job title.");
          const avatar = avatarKey(str("avatar")) ?? null;
          check(
            !str("avatar") || avatar,
            "Choose a profile picture from the set.",
          );
          const values = {
            name: field("name", 80, 2),
            phone,
            email: email || null,
            job_title: jobTitle,
            joined_on: str("joined_on") ? date("joined_on") : null,
            salary_paise: str("salary") ? money("salary") : null,
            salary_date: str("salary_date") ? date("salary_date") : null,
            avatar,
            active: toggle("active"),
          };
          const table = db.from("staff");
          saved(
            await (
              id
                ? table.update(values).eq("id", id)
                : table.insert({ ...values, id: requestId })
            )
              .select("id")
              .single(),
          );
          break;
        }
        case "permissions": {
          check(uuid.test(id));
          const permissions = withView(form.getAll("grant").map(String));
          check(permissions.every((g) => grants.includes(g)));
          const secret = str("secret");
          check(
            !secret || (secret.length >= 12 && Buffer.byteLength(secret) <= 72),
            passwordRule,
          );
          saved(
            await db.rpc("set_staff_access", {
              person: id,
              login: str("email").toLowerCase(),
              areas: permissions,
              allow_login: toggle("enabled"),
              secret: secret || null,
            }),
          );
          break;
        }
        case "group": {
          const table = db.from("expense_groups"),
            name = field("name", 70);
          saved(
            await (
              id
                ? table.update({ name }).eq("id", id)
                : table.insert({ id: requestId, name })
            )
              .select("id")
              .single(),
          );
          break;
        }
        case "expense_name": {
          const group_id = str("group"),
            name = field("name", 160);
          check(uuid.test(group_id), "Select an expense group.");
          const table = db.from("expense_names");
          saved(
            await (
              id
                ? table.update({ group_id, name }).eq("id", id)
                : table.insert({ id: requestId, name, group_id })
            )
              .select("id")
              .single(),
          );
          break;
        }
        case "expense": {
          const amount = money("amount"),
            group = str("group");
          const details = await hasVisitDetails();
          const nameId = str("expense_name"),
            time = str("time"),
            remark = str("remark");
          check(amount > 0, "Enter an amount above zero.");
          if (details) {
            check(uuid.test(nameId), "Select an expense name.");
            check(clockPattern.test(time), "Enter a valid time.");
            check(remark.length <= 300, "Keep remarks under 301 characters.");
          } else check(uuid.test(group), "Choose a group.");
          const table = db.from("expenses");
          const values = {
            ...(details
              ? { expense_name_id: nameId, remark: remark || null }
              : { group_id: group, label: field("description", 160) }),
            amount_paise: amount,
            spent_at:
              date("date") + "T" + (details ? time : "12:00") + ":00+05:30",
          };
          saved(
            await (
              id
                ? table.update(values).eq("id", id)
                : table.insert({ id: requestId, ...values })
            )
              .select("id")
              .single(),
          );
          break;
        }
        case "contact": {
          const phone = str("phone").replace(/[ ()-]/g, ""),
            email = field("email", 254);
          check(
            /^[+][1-9]\d{7,14}$/.test(phone) &&
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
            "Use an international phone number and valid email.",
          );
          saved(
            await db
              .from("site_settings")
              .update({ phone, email, street: field("street", 300, 4) })
              .eq("id", true)
              .select("id")
              .single(),
          );
          break;
        }
        case "announcement": {
          const enabled = toggle("enabled");
          saved(
            await db
              .from("site_settings")
              .update({
                enabled,
                announcement: field("announcement", 160, enabled ? 1 : 0),
              })
              .eq("id", true)
              .select("id")
              .single(),
          );
          break;
        }
        case "review": {
          const values = {
            name: field("name", 80),
            text: field("text", 600),
            stars: integer("stars", 1, 5),
            published: toggle("published"),
          };
          const table = db.from("guest_reviews");
          saved(
            await (
              id
                ? table.update(values).eq("id", id)
                : table.insert({ ...values, id: requestId })
            )
              .select("id")
              .single(),
          );
          break;
        }
      }
  } catch (error) {
    return error instanceof InputError
      ? error.message
      : "Unable to confirm the change. Refresh before trying again.";
  }
  if (["service", "review", ...single].includes(type)) {
    updateTag(type === "service" ? "spa-services" : "spa-content");
    revalidatePath("/", "layout");
    if (type === "service") revalidatePath("/sitemap.xml");
  }
  revalidatePath(adminPath);
  return null;
}
