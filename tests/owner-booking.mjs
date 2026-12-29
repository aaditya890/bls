// Test the admin flow against a loopback-only Supabase stand-in.
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright-core";
import { startFixture } from "./fixture.mjs";

// The owner's two keys, taken from the panel so that they are set in one place.
const [, buttonsKey, summaryKey] = readFileSync(
  new URL("../app/admin/Schedule.tsx", import.meta.url),
  "utf8",
).match(/extraKeys = \{ buttons: "([^"]+)", summary: "([^"]+)" \}/);

// The panel's address, also set in one place.
const [, adminPath] = readFileSync(
  new URL("../app/admin/path.ts", import.meta.url),
  "utf8",
).match(/adminPath = "([^"]+)"/);

const customer = {
  id: "a1012e13-6444-4e01-8849-48b39eca1ac4",
  name: "Fixture Guest",
  phone: "9000000000",
  visits: 0,
};
const settings = {
  id: true,
  phone: "+919000000001",
  street: "Fixture address",
  email: "contact@example.test",
  enabled: false,
};
const records = {
  staff: [],
  expenses: [],
  expense_groups: [],
  expense_names: [],
  guest_reviews: [],
};
let ownerName = null;
let restricted = false,
  enhanced = true;
let staffAreas = ["dashboard", "expenses", "expenses_add", "expenses_edit"];
// Requests the owner's own page sent, kept to be sent again by a staff login.
const ownerSent = new Map();
const staffSecrets = [];
const addedServices = [];
const extraCharges = [];
const chargePeriods = [];
let dropChargeReply = false;
const service = {
  published: true,
  slug: "potli-massage",
  title: "Potli massage",
  category: "Body massage",
  description: "Fixture only",
  minutes: 60,
  price: 1699,
  extended_minutes: 90,
  extended_price: 1999,
};
const appointment = {
  payments: [],
  id: "d1012e13-6444-4e01-8849-48b39eca1ac4",
  status: "pending",
  source: "website",
  services: { title: service.title },
  service_slug: service.slug,
  starts_at: "2099-03-21T10:00:00Z",
  guest_name: "Fixture Guest",
  guest_phone: "9000000000",
};
const appointments = [appointment];
// Supabase hands out a JWT that names the session it was issued for, and the
// panel reads that claim to retire the session a fresh sign-in replaces.
const accessToken = (id) =>
  "fixture." +
  Buffer.from(JSON.stringify({ session_id: id })).toString("base64url") +
  ".signature";
const sessionOf = (token) => {
  const body = token?.split(".")[1];
  try {
    return body
      ? JSON.parse(Buffer.from(body, "base64url").toString()).session_id
      : undefined;
  } catch {
    return undefined;
  }
};
const authSession = (id) => ({
  access_token: accessToken(id),
  refresh_token: "fixture-only",
  expires_in: 3600,
  user: { id: "fixture-user", email: "owner@example.test" },
});
const testKey = "test-session-registration-key-00001";
const devices = new Map();
const expired = new Set();
let serial = 0;
let ownerPassword = "fixture-only";
let owner = false;
let confirmed;
let privateReads = 0;
let unexpectedEmails = 0;
let signedOutAll = false;

// Exercise a large directory without sending the complete data set to the app.
// Ties on the timestamp make the UUID ordering observable on every page.
let bulk = false;
const ticks = "2026-12-21T08:20:00.123456+00:00";
const testId = (i) => "beef0000-1111-4222-8555-" + String(i).padStart(12, "0");
const ids = Array.from({ length: 10000 }, (_, i) => 10000 - i);
const seenRequests = [];
let dropExpenseReply = false;
const expenseAttempts = [];
const postCounts = new Map();
let holdSave;
const bookingKeys = new Set();
let transientSession = false;
let bookingFailure = false;
let firstAttempt;
let largeTeam = false;
let busyDay;
const shortLists = [
  "customer_page",
  "panel_customers",
  "appointments",
  "expenses",
  "staff",
];
function bulkList(path, params, data) {
  const kind = path.split("/").at(-1);
  if (
    ![
      "customer_page",
      "panel_customers",
      "permission_page",
      "appointments",
      "expenses",
      "guest_reviews",
      "staff",
      "services",
      "expense_groups",
    ].includes(kind)
  )
    return null;
  if (kind === "services" && !params.has("limit")) return null;
  const order = params.get("order") || "";
  const cursor = params.getAll("or").find((v) => v.includes(",id."));
  const edge = cursor?.match(/,id\.(gt|lt)\.([0-9a-f-]+)/);
  const reverse = edge ? edge[1] === "gt" : data.backwards;
  const lastId = data.edge_id || edge?.[2];
  const offset = Number(params.get("offset") || data.skip_rows || 0);
  const limit =
    kind === "permission_page"
      ? 21
      : Number(params.get("limit") || data.take_rows || 0);
  seenRequests.push({
    kind,
    order,
    offset,
    limit,
    cursor,
    term: data.term,
    query: params.getAll("or"),
    lastId,
    edgeAt: data.edge_at,
  });
  if (
    limit !== (shortLists.includes(kind) ? 11 : 21) ||
    (cursor && !cursor.includes(ticks))
  )
    return [];
  if (
    data.term === "6267" ||
    params.getAll("or").some((q) => q.includes("6267"))
  )
    return [];
  let list = ids;
  if (lastId)
    list = ids.filter((i) =>
      reverse ? testId(i) > lastId : testId(i) < lastId,
    );
  if (reverse) list = list.slice().reverse();
  return list.slice(offset, offset + limit).map((i) => {
    const id = testId(i),
      name = "Record " + i;
    if (kind === "customer_page" || kind === "panel_customers")
      return {
        ...customer,
        id,
        name,
        created_at: ticks,
        code: i + 1000,
        last_visit: ticks,
      };
    if (kind === "appointments")
      return {
        ...appointment,
        id,
        created_at: ticks,
        starts_at: i === 9999 ? "2026-12-23T23:23:00+05:30" : ticks,
        ends_at:
          i === 9999
            ? "2026-12-24T00:08:00+05:30"
            : new Date(Date.parse(ticks) + 60 * 60000).toISOString(),
        guest_name: i === 9999 ? "Record 9999 Kumar" : name,
        guest_phone: String(9000000000 + i),
        service_title: service.title,
        status: i % 3 === 0 ? "booked" : "completed",
        room_no: String((i % 10) + 1).padStart(2, "0"),
        code: i,
        amount_paise: i % 2 === 0 ? 100000 : 239900,
        payments:
          i % 2 === 0
            ? [
                { id: testId(i), method: "cash", amount_paise: 20000 },
                { id: testId(i + 10000), method: "upi", amount_paise: 80000 },
              ]
            : [{ id: testId(i), method: "card", amount_paise: 239900 }],
      };
    if (kind === "expense_groups") return { id, name: "Group " + i };
    if (kind === "expenses")
      return {
        id,
        label: name,
        code: i,
        remark: "Restocked towels",
        spent_at: ticks,
        amount_paise: 10000,
        expense_groups: { name: "Test" },
      };
    if (kind === "services")
      return { ...service, title: name, slug: "test-" + i };
    if (kind === "guest_reviews")
      return { id, name, text: "Fixture", stars: 4 };
    return { id, name, active: true, phone: "9000000000" };
  });
}
const api = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  let body = "";
  for await (const chunk of req) body += chunk;
  const data = body ? JSON.parse(body) : {};
  const json = (value, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  if (bulk && req.method !== "HEAD") {
    const rows = bulkList(
      path,
      new URL(req.url, "http://localhost").searchParams,
      data,
    );
    if (rows) {
      await wait(185);
      return json(rows);
    }
  }
  if (path === "/rest/v1/rpc/published_content")
    return json({
      ...settings,
      announcement: settings.enabled ? settings.announcement : null,
      reviews: records.guest_reviews.filter((r) => r.published),
    });
  if (path === "/rest/v1/services" && req.method === "GET")
    return json([service]);
  if (path === "/auth/v1/token")
    return data.email === "owner@example.test" &&
      data.password === ownerPassword
      ? json(authSession(testId(++serial)))
      : json({ message: "Incorrect credentials" }, 400);
  if (["/auth/v1/otp", "/auth/v1/recover", "/auth/v1/verify"].includes(path))
    unexpectedEmails++;
  const sid = sessionOf(req.headers.authorization?.replace(/^Bearer /, ""));
  if (path === "/auth/v1/user" && req.method === "PUT") {
    if (
      data.current_password !== ownerPassword ||
      !sid?.startsWith("beef0000-")
    )
      return json({ message: "Denied" }, 403);
    ownerPassword = data.password;
    return json(authSession(sid).user);
  }
  if (path === "/auth/v1/logout") {
    if (req.url.endsWith("scope=global")) {
      devices.clear();
      signedOutAll = true;
    } else devices.delete(sid);
    return res.writeHead(204).end();
  }
  if (path === "/rest/v1/rpc/register_owner_device") {
    if (!owner || data.session_key !== testKey || !sid?.startsWith("beef0000-"))
      return json(false);
    devices.set(sid, data.device_name);
    return json(true);
  }
  if (path === "/rest/v1/rpc/active_owner")
    return json(owner && devices.has(sid));
  // A token past its own lifetime is refused while its device row lives on.
  if (expired.has(sid)) return json({ message: "JWT expired" }, 401);
  if (!owner || !devices.has(sid)) return json({ message: "Denied" }, 403);
  if (path === "/rest/v1/rpc/panel_access" && transientSession)
    return json({ message: "Retry later" }, 429);
  if (
    req.method === "POST" &&
    [
      "save_panel_booking",
      "save_panel_visit",
      "save_customer_visit",
      "save_split_visit",
      "split_visit_payment",
      "collect_visit_payment",
      "edit_panel_visit_details",
      "expense_names",
      "edit_panel_visit",
      "edit_panel_customer",
      "correct_panel_payment",
      "delete_panel_record",
      "change_visit",
      "expenses",
      "staff",
      "guest_reviews",
      "expense_groups",
      "extra_charges",
    ].includes(path.split("/").at(-1))
  ) {
    const kind = path.split("/").at(-1);
    postCounts.set(kind, (postCounts.get(kind) ?? 0) + 1);
    if (holdSave?.kind === kind) await holdSave.promise;
    else await wait(400);
  }
  if (path === "/rest/v1/rpc/panel_access")
    return json({
      admin_schema: enhanced ? 11 : 10,
      role: restricted ? "staff" : "admin",
      email: "owner@example.test",
      permissions: restricted ? staffAreas : [],
      name: restricted ? "Desk Fixture" : ownerName,
    });
  if (path === "/rest/v1/rpc/today_summary")
    return json({
      today: 8,
      pending: 1,
      expenses: 32000,
      appointments: 128,
      customers: 76,
      completed: 5,
      week: [4, 6, 0, 5, 9, 7, 8].map((visits, index) => ({
        dt: "2026-12-" + (17 + index),
        visits,
        completed: [3, 6, 0, 4, 8, 6, 5][index],
      })),
      money: Array.from({ length: 14 }, (_, index) => ({
        dt: "2026-12-" + String(10 + index).padStart(2, "0"),
        taken: [0, 120000, 90000, 450000, 260000, 310000, 0][index % 7],
        spent: [0, 32000, 18000, 64000, 25000, 41000, 12000][index % 7],
      })),
      methods: { cash: 3950000, upi: 3250000, card: 2400000 },
      services: [
        { title: "Potli massage", visits: 18, taken: 3600000 },
        { title: "Aroma therapy", visits: 11, taken: 2400000 },
      ],
    });
  if (largeTeam && path === "/rest/v1/rpc/staff_directory") {
    const params = new URL(req.url, "http://localhost").searchParams;
    const team = Array.from({ length: 24 }, (_, i) => ({
      id: testId(i),
      name: "Therapist " + i,
    }));
    const assigned = params.get("id");
    if (assigned) {
      assert.equal(Number(params.get("limit")), 20);
      return json(team.filter((t) => assigned.includes(t.id)));
    }
    const first = Number(params.get("offset"));
    assert.equal(Number(params.get("limit")), 21);
    return json(team.slice(first, first + 21));
  }
  if (path === "/rest/v1/rpc/staff_directory")
    return json(
      records.staff
        .filter((s) => s.active && s.job_title === "Therapist")
        .map(({ id, name }) => ({ id, name })),
    );
  if (path === "/rest/v1/rpc/staff_access_list") return json([]);
  if (path === "/rest/v1/rpc/permission_page")
    return json(records.staff.slice(data.skip_rows, data.skip_rows + 21));
  if (path === "/rest/v1/rpc/set_staff_access") {
    assert(!restricted);
    const person = records.staff.find((s) => s.id === data.person);
    person.login_email = data.login;
    person.permissions = data.areas;
    person.enabled = data.allow_login;
    staffSecrets.push(data.secret);
    return json(true);
  }
  if (path === "/rest/v1/rpc/panel_customers")
    return json([{ ...customer, code: 1000, created_at: ticks }]);
  if (path === "/rest/v1/rpc/customer_page") return json([customer]);
  if (path === "/rest/v1/customers") return json(customer);
  const conflict = () =>
    json({ code: "23503", message: "Still referenced" }, 409);
  if (path === "/rest/v1/rpc/delete_panel_record") {
    const { kind, record_key, expected } = data;
    // The only delete a staff login gets as far as asking for here.
    assert(
      !restricted || (kind === "visit" && staffAreas.includes("visits_delete")),
    );
    if (kind === "announcement") {
      assert.equal(expected, settings.announcement);
      settings.enabled = false;
      settings.announcement = null;
      return json(true);
    }
    if (
      kind === "service" &&
      appointments.some((a) => a.service_slug === record_key)
    )
      return conflict();
    if (
      kind === "customer" &&
      appointments.some((a) => a.customer_id === record_key)
    )
      return conflict();
    if (
      kind === "group" &&
      records.expenses.some((e) => e.group_id === record_key)
    )
      return conflict();
    const rows = {
      visit: appointments,
      group: records.expense_groups,
      expense_name: records.expense_names,
      expense: records.expenses,
      staff: records.staff,
      review: records.guest_reviews,
    }[kind];
    const index = rows?.findIndex((row) => row.id === record_key);
    assert(index >= 0);
    if (kind === "visit") {
      // The owner's delete takes the money along; a staff login's is refused.
      const charged = (c) => c.appointment_id === record_key;
      if (
        restricted &&
        (rows[index].payments.length || extraCharges.some(charged))
      )
        return conflict();
      while (extraCharges.some(charged))
        extraCharges.splice(extraCharges.findIndex(charged), 1);
    }
    rows.splice(index, 1);
    return json(true);
  }
  if (path === "/rest/v1/rpc/edit_panel_customer") {
    assert.equal(data.person, customer.id);
    assert.equal(customer.name, data.old_name);
    customer.name = data.guest;
    customer.phone = data.mobile;
    for (const visit of appointments.filter(
      (a) => a.customer_id === data.person,
    )) {
      visit.guest_name = data.guest;
      visit.guest_phone = data.mobile;
    }
    return json(true);
  }
  const splitReceipts = (amount, old = []) => {
    assert(data.cash_paise > 0 && data.upi_paise > 0);
    // Money already in the till only moves between labels, so a re-split has
    // to keep its total. A fresh collection carries the visit amount with it.
    if (amount !== null) assert.equal(data.cash_paise + data.upi_paise, amount);
    return ["cash", "upi"].map((method, index) => ({
      id: old[index]?.id ?? crypto.randomUUID(),
      method,
      amount_paise: data[method + "_paise"],
    }));
  };
  if (path === "/rest/v1/rpc/split_visit_payment") {
    const row = appointments.find((a) => a.id === data.visit);
    assert.equal(row.status, data.expected_status);
    const paid = row.payments.reduce((sum, p) => sum + p.amount_paise, 0);
    if (data.previous) {
      assert(!restricted);
      assert.deepEqual(data.previous, row.payments);
      row.payments = splitReceipts(paid, row.payments);
    } else {
      row.payments.push(...splitReceipts(null));
      row.amount_paise = paid + data.cash_paise + data.upi_paise;
    }
    return json(true);
  }
  if (path === "/rest/v1/rpc/collect_visit_payment") {
    const row = appointments.find((a) => a.id === data.visit);
    assert.equal(row.status, data.expected_status);
    assert(
      data.taken_paise > 0 && ["cash", "upi", "card"].includes(data.method),
    );
    const paid = row.payments.reduce((sum, p) => sum + p.amount_paise, 0);
    assert(paid < row.amount_paise);
    row.payments.push({
      id: crypto.randomUUID(),
      method: data.method,
      amount_paise: data.taken_paise,
    });
    row.amount_paise = paid + data.taken_paise;
    return json(true);
  }
  if (path === "/rest/v1/rpc/correct_panel_payment") {
    assert(!restricted);
    const row = appointments.find((a) => a.id === data.visit);
    const index = row.payments.findIndex(
      (p) => p.id === data.payment && p.method === data.old_method,
    );
    assert(index >= 0);
    if (data.new_method === null) row.payments.splice(index, 1);
    else row.payments[index].method = data.new_method;
    return json(true);
  }
  if (
    path === "/rest/v1/rpc/edit_panel_visit" ||
    path === "/rest/v1/rpc/edit_panel_visit_details"
  ) {
    const row = appointments.find((a) => a.id === data.visit);
    if ((row.revision ?? null) !== data.expected_revision)
      return json({ code: "P0001", message: "Visit changed" }, 409);
    row.revision = crypto.randomUUID();
    if (data.guest) {
      row.guest_name = data.guest;
      row.guest_phone = data.mobile;
    }
    if (data.slot) row.starts_at = data.slot;
    if (data.treatment !== null) row.service_slug = data.treatment || null;
    if (data.duration_minutes) {
      assert.equal(
        data.expected_price,
        data.duration_minutes === 60 ? service.price : service.extended_price,
      );
      row.ends_at = new Date(
        Date.parse(row.starts_at) + data.duration_minutes * 60000,
      ).toISOString();
      row.amount_paise = data.agreed_paise ?? data.expected_price * 100;
    }
    return json(true);
  }
  if (path === "/rest/v1/rpc/close_due_visits") {
    let closed = 0;
    for (const a of appointments)
      if (
        ["booked", "in_progress"].includes(a.status) &&
        Date.parse(a.ends_at) < Date.now()
      ) {
        a.status = "completed";
        closed++;
      }
    customer.visits = appointments.filter(
      (a) => a.customer_id === customer.id && a.status === "completed",
    ).length;
    return json(closed);
  }
  if (path === "/rest/v1/rpc/change_visit") {
    const row = appointments.find((a) => a.id === data.visit);
    if (data.operation === "pay")
      row.payments.push({
        id: crypto.randomUUID(),
        method: data.paid_by,
        amount_paise: row.amount_paise,
      });
    else if (data.operation === "move") {
      const duration = Date.parse(row.ends_at) - Date.parse(row.starts_at);
      row.starts_at = data.slot;
      row.ends_at = new Date(Date.parse(data.slot) + duration).toISOString();
    } else row.status = data.operation;
    customer.visits = appointments.filter(
      (a) => a.customer_id === customer.id && a.status === "completed",
    ).length;
    return json(true);
  }
  if (path.includes("/extra_charge")) {
    // A staff login is turned away before a request it may not make is sent.
    const need = { POST: "_add", PATCH: "_edit", DELETE: "_delete" };
    const right =
      "charges" + (path.includes("/rpc/") ? "" : (need[req.method] ?? ""));
    assert(!restricted || staffAreas.includes(right), "staff without " + right);
    if (!enhanced)
      return json({ code: "PGRST205", message: "Not in the schema" }, 404);
  }
  if (path === "/rest/v1/extra_charges") {
    const params = new URL(req.url, "http://localhost").searchParams;
    if (req.method === "GET" && params.has("id"))
      return json(extraCharges.find((c) => params.get("id") === "eq." + c.id));
    if (req.method === "GET") {
      const visits = params.get("appointment_id").slice(4, -1).split(",");
      assert(visits.length <= 10);
      return json(
        extraCharges.filter((c) => visits.includes(c.appointment_id)),
      );
    }
    if (req.method === "POST") {
      assert.match(data.id, /^[a-f0-9-]{36}$/);
      if (extraCharges.some((c) => c.id === data.id))
        return json({ code: "23505", message: "Duplicate id" }, 409);
      extraCharges.push({ ...data });
      if (dropChargeReply) {
        dropChargeReply = false;
        return json({ message: "Lost response" }, 503);
      }
      return json(data);
    }
    const index = extraCharges.findIndex(
      (c) =>
        params.get("id") === "eq." + c.id &&
        params.get("appointment_id") === "eq." + c.appointment_id,
    );
    assert(index >= 0);
    if (req.method === "PATCH")
      return json(Object.assign(extraCharges[index], data));
    assert.equal(req.method, "DELETE");
    extraCharges.splice(index, 1);
    return res.writeHead(204).end();
  }
  if (path === "/rest/v1/rpc/extra_charge_summary") {
    chargePeriods.push(data.days);
    // All time has enough older charges to need a second and a third page.
    const older = data.days ? 0 : 44;
    const list = [
      ...extraCharges,
      ...Array.from({ length: older }, (_, i) => ({
        id: testId(i + 1),
        appointment_id: testId(i + 1),
        cash_paise: 10000,
        upi_paise: 0,
      })),
    ];
    const total = (key) => list.reduce((sum, c) => sum + c[key], 0);
    const [cash, upi] = [total("cash_paise"), total("upi_paise")];
    const dates = Array.from({ length: data.days ?? 0 }, (_, i) =>
      new Date(Date.UTC(2026, 11, 25 - data.days + 1 + i))
        .toISOString()
        .slice(0, 10),
    );
    return json({
      since: dates[0] ?? "2026-01-02",
      until: "2026-12-25",
      cash,
      upi,
      charges: list.length,
      visits: new Set(list.map((c) => c.appointment_id)).size,
      daily: dates.map((dt, i) => ({
        dt,
        paise: i === dates.length - 1 ? cash + upi : 0,
      })),
      rows: list
        .slice(data.skip_rows, data.skip_rows + 20)
        .map(({ id, cash_paise, upi_paise }, i) => ({
          id,
          cash: cash_paise,
          upi: upi_paise,
          at: ticks,
          code: data.skip_rows + i + 1,
          name: "Fixture Guest",
          service: service.title,
        })),
    });
  }
  if (path === "/rest/v1/site_settings")
    return json(Object.assign(settings, data));
  if (path === "/rest/v1/services" && req.method === "POST") {
    addedServices.push(data);
    return json(data);
  }
  if (path === "/rest/v1/services") return json(Object.assign(service, data));
  const table = records[path.split("/").pop()];
  if (table) {
    if (req.method === "GET") return json(table);
    if (req.method === "PATCH") {
      const id = new URL(req.url, "http://localhost").searchParams
        .get("id")
        .slice(3);
      const target = table.find((row) => row.id === id);
      assert(target);
      return json(Object.assign(target, data));
    }
    assert.match(data.id, /^[a-f0-9-]{36}$/);
    if (table === records.expenses) expenseAttempts.push(data.id);
    if (table.some((r) => r.id === data.id))
      return json({ code: "23505", message: "Duplicate id" }, 409);
    const entry = { ...data, code: table.length + 1 };
    if (table === records.expense_names)
      entry.expense_groups = records.expense_groups.find(
        (o) => o.id === data.group_id,
      );
    if (table === records.expenses && enhanced) {
      const chosen = records.expense_names.find(
        (o) => o.id === data.expense_name_id,
      );
      Object.assign(entry, {
        group_id: chosen.group_id,
        expense_names: chosen,
        expense_groups: chosen.expense_groups,
        label: chosen.name,
      });
    }
    table.push(entry);
    if (table === records.expenses && dropExpenseReply) {
      dropExpenseReply = false;
      return json({ message: "Lost response" }, 503);
    }
    return json(entry);
  }
  if (path === "/rest/v1/rpc/list_owner_devices") {
    const params = new URL(req.url, "http://localhost").searchParams;
    const start = Number(params.get("offset") ?? 0);
    const condition = params.get("sid");
    const current = params.get("current_device");
    const list = Array.from(devices, ([key, device]) => ({
      sid: key,
      device,
      started: new Date().toISOString(),
      current_device: key === sid,
    }));
    return json(
      list
        .filter(
          (d) =>
            (!condition || condition === "eq." + d.sid) &&
            (!current || d.current_device),
        )
        .slice(start, start + Number(params.get("limit") ?? list.length)),
    );
  }
  if (path === "/rest/v1/rpc/end_session")
    return json(devices.delete(data.target));
  if (path === "/rest/v1/appointments") {
    privateReads++;
    if (req.method === "HEAD") {
      res.setHeader("Content-Range", "0-0/" + customer.visits);
      return res.end();
    }
    const pending = new URL(req.url, "http://localhost").searchParams.get(
      "status",
    );
    // The dashboard is the only list that leaves cancelled visits out.
    if (busyDay && pending === "not.in.(cancelled,no_show)")
      return json(busyDay);
    return json(
      pending === "eq.pending"
        ? appointments.filter((row) => row.status === "pending")
        : appointments,
    );
  }
  if (
    path === "/rest/v1/rpc/save_panel_booking" ||
    path === "/rest/v1/rpc/save_panel_visit" ||
    path === "/rest/v1/rpc/save_customer_visit" ||
    path === "/rest/v1/rpc/save_split_visit"
  ) {
    const split = path.endsWith("/save_split_visit");
    const completed = split
      ? data.completed
      : path.endsWith("/save_customer_visit");
    if (split) {
      assert.equal(data.paid_by, undefined);
      assert.equal(data.other_therapist, undefined);
    }
    assert.match(data.request_id, /^[a-f0-9-]{36}$/);
    if (bookingFailure) {
      firstAttempt = data;
      bookingFailure = false;
      return json({ message: "Temporarily unavailable" }, 503);
    }
    if (firstAttempt) {
      assert.deepEqual(data, firstAttempt);
      firstAttempt = undefined;
    }
    if (bookingKeys.has(data.request_id))
      return json({ message: "Already saved" }, 400);
    bookingKeys.add(data.request_id);
    const walkIn = data.slot === null;
    data.slot ??= new Date().toISOString();
    let end = Date.parse(data.slot) + data.duration_minutes * 60000;
    if (data.out_clock) {
      const date = new Date(Date.parse(data.slot) + 330 * 60000)
        .toISOString()
        .slice(0, 10);
      end = Date.parse(date + "T" + data.out_clock + ":00+05:30");
      if (end < Date.parse(data.slot)) end += 86400000;
    }
    const booking = {
      code: appointments.length + 1,
      room_no: data.room,
      therapist_name: data.other_therapist,
      out_clock: data.out_clock,
      treatment_minutes: data.duration_minutes,
      walkIn,
      status: completed ? "completed" : "booked",
      staff_id: data.therapist,
      starts_at: data.slot,
      ends_at: new Date(end).toISOString(),
      service_slug: data.service,
      services: { title: service.title },
      // A new guest gets a customer of their own, as in the database.
      customer_id:
        data.customer ?? (data.pending_id ? customer.id : crypto.randomUUID()),
      payments: split
        ? splitReceipts(data.agreed_paise)
        : data.paid_by
          ? [
              {
                id: crypto.randomUUID(),
                method: data.paid_by,
                amount_paise: data.agreed_paise ?? data.expected_price * 100,
              },
            ]
          : [],
      amount_paise: data.agreed_paise ?? data.expected_price * 100,
    };
    if (completed || data.pending_id === null) {
      if (completed) {
        assert.equal(data.pending_id, split ? null : undefined);
        assert(Date.parse(data.slot) <= Date.now());
        if (data.customer === customer.id) customer.visits++;
      }
      const manual = {
        ...booking,
        id: crypto.randomUUID(),
        source: "admin",
        guest_name: data.guest ?? customer.name,
        guest_phone: data.customer ? customer.phone : data.mobile,
      };
      appointments.unshift(manual);
      return json(manual.id);
    }
    confirmed = data;
    Object.assign(appointment, booking);
    return json(appointment.id);
  }
  json({ message: "Unsupported" }, 404);
});
api.listen(0, "127.0.0.1");
await once(api, "listening");
const origin = "http://127.0.0.1:3489";
let app, browser;
try {
  app = await startFixture(3489, {
    ...process.env,
    MAINTENANCE_MODE: "false",
    PUBLISH_SITE: "false",
    MENU_SOURCE: "supabase",
    ADMIN_SWEEP_MS: "250",
    SUPABASE_URL: "http://127.0.0.1:" + api.address().port,
    SUPABASE_PUBLISHABLE_KEY: "offline-test-only",
    ADMIN_SESSION_KEY: testKey,
    ADMIN_EMAIL: "owner@example.test",
    CONTACT_EMAIL: "contact@example.test",
  });
  for (let i = 0; i < 50; i++) {
    assert.equal(app.exitCode, null);
    try {
      if ((await fetch(origin + adminPath)).ok) break;
    } catch {}
    await wait(150);
  }
  const retired = await fetch(origin + adminPath + "/setup");
  assert.equal(retired.url, origin + adminPath);
  assert.doesNotMatch(await retired.text(), /authenticator|setup QR/i);
  // next.config.mjs repeats the address, so its headers have to follow a move.
  assert.match(retired.headers.get("cache-control"), /no-store/);
  assert.match(retired.headers.get("x-robots-tag"), /noindex/);
  assert.equal(retired.headers.get("x-frame-options"), "DENY");
  // The panel's first address is gone. Neither that nor the public site gives
  // the present one away, not even in the data Next sends along with a page.
  for (const [path, expected] of Object.entries({
    "/admin": 404,
    "/admin/setup": 404,
    "/admin/session": 404,
    "/": 200,
    "/about": 200,
    [`/services/${service.slug}`]: 200,
    "/robots.txt": 200,
    "/sitemap.xml": 200,
  })) {
    const open = await fetch(origin + path, { redirect: "manual" });
    assert.equal(open.status, expected, path);
    assert(!(await open.text()).includes(adminPath.slice(1)), path);
  }
  // The themes' artwork is addressed from the stylesheet and moves along.
  const css = readFileSync(
    new URL("../app/admin/admin.css", import.meta.url),
    "utf8",
  );
  const art = [...css.matchAll(/url\("(\/[^"]+)"\)/g)].map((m) => m[1]);
  assert(art.length);
  for (const path of art)
    assert.equal((await fetch(origin + path)).status, 200, path);
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7000);
  await page.route("https://**/*", (r) => r.abort());
  page.on("request", (r) => {
    if (restricted || !r.headers()["next-action"]) return;
    const body = r.postDataBuffer()?.toString() ?? "";
    const field = (name) =>
      body.match(
        new RegExp(`name="[^"]*\\d_${name}"\\r\\n\\r\\n([^\\r]*)`),
      )?.[1];
    const kind = field("kind");
    const action =
      field("intent") ??
      (field("id") || ["announcement", "contact"].includes(kind)
        ? "edit"
        : "add");
    // Taking a payment or cancelling is an edit of its own.
    if (kind)
      ownerSent.set(
        [kind, action, field("operation")].filter(Boolean).join(" "),
        r,
      );
    else if (field("session"))
      ownerSent.set(
        field("pendingId")
          ? "visit edit confirm"
          : field("entry")
            ? "customer add"
            : "visit add",
        r,
      );
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const url = origin + adminPath;
  const go = async (p, password, email = "owner@example.test") => {
    await p.goto(url);
    assert.equal(await p.locator("input:visible").count(), 2);
    await p.getByLabel("Email", { exact: true }).fill(email);
    await p.getByLabel("Password", { exact: true }).fill(password);
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  const denied = async () =>
    page.getByText(/Check your email and password/).waitFor();
  const status = async (p) => (await p.request.get(url + "/session")).status();
  await go(page, ownerPassword, "contact@example.test");
  await denied();
  assert.equal(serial, 0);
  await go(page, "wrong");
  await denied();
  await go(page, ownerPassword);
  await denied();
  assert.equal(privateReads, 0);
  assert.equal(await status(page), 401);
  owner = true;
  await page.goto(url);
  await page.getByLabel("Email", { exact: true }).fill("owner@example.test");
  await page.getByLabel("Password", { exact: true }).fill(ownerPassword);
  const beforeLogin = serial;
  await page.locator("form").evaluate((form) => {
    for (let i = 0; i < 6; i++) form.requestSubmit();
  });
  await page.getByText("Fixture Guest").waitFor();
  assert.equal(serial, beforeLogin + 1);
  // Who is signed in, with the role below: the spa's name until the admin has
  // one of their own. The page is as narrow as a phone here.
  const signedIn = () => page.locator(".signedIn > :visible").allInnerTexts();
  assert.deepEqual(await signedIn(), ["Bliss Spa", "Admin"]);
  ownerName = "Owner Fixture";
  await page.reload();
  assert.deepEqual(await signedIn(), ["Owner Fixture", "Admin"]);
  assert.equal(await status(page), 204);
  const cookie = (await page.context().cookies()).find(
    (c) => c.name === "__Host-bls",
  );
  assert(cookie?.secure && cookie.httpOnly && cookie.sameSite === "Strict");
  // Twelve-hour policy, still bounded by the access token the stand-in issues.
  const life = cookie.expires - Date.now() / 1000;
  assert(life > 901 && life <= 3601, "session cookie life " + life);
  assert(
    !(await page.evaluate(() =>
      document.body.innerHTML.includes("owner@example.test"),
    )),
  );
  // Signing in again from this browser takes the session it replaces with it,
  // even when that token had already run out, so Active sessions never lists
  // a device nobody is on.
  expired.add(Array.from(devices.keys())[0]);
  const beforeAgain = serial;
  await go(page, ownerPassword);
  await page.getByText("Fixture Guest").waitFor();
  assert.equal(serial, beforeAgain + 1);
  assert.equal(devices.size, 1);
  expired.clear();
  const other = await browser.newPage();
  await other.route("https://**/*", (r) => r.abort());
  await go(other, ownerPassword);
  await other.getByText("Fixture Guest").waitFor();
  for (let i = 100; i < 121; i++) devices.set(testId(i), "Mock device " + i);
  await other.goto(url + "?tab=settings");
  // Each row says what its time means and when the window closes.
  await other
    .getByText(/^Signed in .+ IST · signs out /)
    .first()
    .waitFor();
  if (process.env.ADMIN_QA)
    await other
      .locator("#devices")
      .screenshot({ path: ".next/qa-sessions.png" });
  await other.getByRole("link", { name: "Older →" }).click();
  await other.getByText("Mock device 120").waitFor();
  for (let i = 100; i < 121; i++) devices.delete(testId(i));
  await other.getByRole("link", { name: "← Newer" }).click();
  await other.getByText("Mock device 120").waitFor({ state: "hidden" });
  // Active sessions keep themselves current: a sign-in or a removal somewhere
  // else shows up without reloading the page.
  // One dispatched focus can land before the refresh it asks for has anything
  // new to read, so keep nudging until the list catches up.
  const onFocus = async (locator, state) => {
    for (let i = 0; i < 12; i++) {
      await other.evaluate(() => window.dispatchEvent(new Event("focus")));
      try {
        return await locator.waitFor({ state, timeout: 1500 });
      } catch {}
    }
    await locator.waitFor({ state, timeout: 4000 });
  };
  devices.set(testId(99), "Mock device 99");
  await other.bringToFront();
  await onFocus(other.getByText("Mock device 99"), "visible");
  devices.delete(testId(99));
  await onFocus(other.getByText("Mock device 99"), "hidden");
  // A removal returns to the page of the list it was made from.
  for (let i = 100; i < 121; i++) devices.set(testId(i), "Mock device " + i);
  await other.goto(url + "?tab=settings&devices=2");
  await other.getByText("Mock device 120").waitFor();
  await other
    .getByRole("button", { name: "Remove", exact: true })
    .first()
    .click();
  await other.waitForURL((u) => u.searchParams.get("devices") === "2");
  await other.getByText("Device signed out.").waitFor();
  for (let i = 100; i < 121; i++) devices.delete(testId(i));
  await other.goto(url + "?tab=settings");
  await other.getByRole("button", { name: "Remove", exact: true }).click();
  await other.getByText("Device signed out.").waitFor();
  assert.equal(await status(page), 401);
  assert.equal(await status(other), 204);
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await button("Sign in").waitFor({ timeout: 14000 });
  await other.getByRole("button", { name: "Sign out", exact: true }).click();
  await other.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  assert.equal(devices.size, 0);
  await go(page, ownerPassword);
  await page.getByText("Fixture Guest").waitFor();
  const open = async (tab) => {
    await page.goto(url + "?tab=" + tab);
    await page.locator(".canvas .panel:not(.loadingRows)").first().waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      tab + " should fit",
    );
  };
  if (process.env.ADMIN_QA) {
    await open("settings");
    await button("Midnight").click();
    const size = page.viewportSize();
    await page.setViewportSize({ width: 1296, height: 820 });
    bulk = true;
    await open("appointments");
    await page
      .locator('.spaAdmin[data-admin-theme="midnight"] .visitTable')
      .waitFor();
    await page.screenshot({ path: ".next/qa-appointments-midnight.png" });
    await page.setViewportSize(size);
    bulk = false;
    await open("settings");
    await button("Forest").click();
  }
  await open("appointments");
  const burst = async (kind) => {
    const dialogForm = page.locator("dialog[open] form");
    const count = postCounts.get(kind) ?? 0;
    // Keep the save in flight until Escape is checked, even on a busy machine.
    const during = page.locator('dialog[open] form[aria-busy="true"]');
    holdSave = { kind, ...Promise.withResolvers() };
    try {
      await dialogForm.evaluate((form) => {
        for (let i = 0; i < 6; i++) form.requestSubmit();
      });
      await during.waitFor();
      assert(await during.locator("button.primary").isDisabled());
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator("dialog[open]:not(.visitDialog)").count(),
        1,
      );
    } finally {
      holdSave.resolve();
      holdSave = undefined;
    }
    await during.waitFor({ state: "hidden" });
    assert.equal(postCounts.get(kind), count + 1, kind + " duplicate submit");
  };
  const online = page.locator("tr.visit").filter({ hasText: "Fixture Guest" });
  const view = async (row) => {
    await row.getByRole("button", { name: /^View appointment for/ }).click();
    await row.locator(".visitDialog[open]").waitFor();
  };
  const closeView = async (row) => {
    await row
      .locator(".visitDialog[open]")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await row.locator(".visitDetails").waitFor({ state: "detached" });
  };
  assert.equal(
    await page.locator("tr.visit details, tr.visit summary").count(),
    0,
  );
  assert.equal(await button("Edit appointment").count(), 0);
  await online.locator(".visitName").click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await view(online);
  await page.keyboard.press("Escape");
  await online.locator(".visitDialog[open]").waitFor({ state: "hidden" });
  assert(
    await online
      .locator(".viewVisit")
      .evaluate((el) => document.activeElement === el),
  );
  await view(online);
  await online.getByText("User created", { exact: true }).waitFor();
  await online
    .locator(".visitIdentity")
    .getByText(/^pending$/i)
    .waitFor();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-visits.png", fullPage: true });
  const editForm = page.locator("dialog[open] form");
  const confirmDelete = async (label) => {
    await editForm.getByRole("button", { name: label, exact: true }).click();
    await editForm.waitFor({ state: "hidden" });
  };
  const inside = (item, name) =>
    item.getByRole("button", { name, exact: true });
  await button("Edit appointment").click();
  await editForm.getByLabel("Phone").fill("9000000002");
  await editForm
    .getByLabel("Requested service")
    .selectOption("service/potli-massage");
  await burst("edit_panel_visit_details");
  assert.equal(appointment.guest_phone, "9000000002");
  await button("Edit appointment").click();
  await editForm.getByLabel("Phone").fill(customer.phone);
  await button("Save appointment").click();
  await editForm.waitFor({ state: "hidden" });
  assert.equal(appointment.guest_phone, customer.phone);
  await button("Review and confirm").click();
  const review = page.locator("dialog[open]:not(.visitDialog)");
  const choice = review.locator("[name=session]");
  assert.equal(await choice.inputValue(), "potli-massage/60");
  await choice.selectOption("potli-massage/90");
  await review.locator("[name=time]").fill("22:00");
  // The guest has not come in yet, so this is the one place a visit may be
  // saved as unpaid. It still has to be said.
  assert.equal(
    await review.evaluate((el) => !el.querySelector("form:invalid")),
    false,
  );
  await review
    .locator("[name=paid_by]")
    .selectOption({ label: "Not paid yet" });
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-modal.png" });
  await burst("save_panel_visit");
  await online
    .locator(".visitIdentity")
    .getByText(/^booked$/i)
    .waitFor();
  await online.getByText("User created", { exact: true }).waitFor();
  assert.equal(confirmed.pending_id, appointment.id);
  assert.equal(confirmed.paid_by, null);
  assert.equal(confirmed.service, service.slug);
  assert.equal(confirmed.duration_minutes, 90);
  assert.equal(confirmed.slot, "2099-03-21T22:00:00+05:30");
  assert.equal(confirmed.expected_price, service.extended_price);
  await closeView(online);
  await page.getByRole("link", { name: /^pending$/i }).click();
  await page.getByText("No pending requests on this page.").waitFor();
  await button("Add appointment").click();
  const form = page.locator("dialog[open] form");
  await form.locator("[name=name]").fill("Walk In");
  await form.getByLabel("Phone").fill("9000000001");
  // The admin picks any day, and the form opens on today.
  const dateField = form.getByLabel("Date");
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  assert.equal(await dateField.inputValue(), today);
  for (const date of ["2025-03-25", today, "2099-03-22"]) {
    await dateField.fill(date);
    assert(await dateField.evaluate((el) => el.checkValidity()), date);
  }
  const timeField = form.getByLabel("In time (IST)");
  // Opening hours are the website's business. The counter writes a guest in
  // whenever they came, so no hour is refused here, morning included.
  for (const time of ["00:00", "00:01", "08:30", "10:59", "11:00", "23:59"]) {
    await timeField.fill(time);
    assert.equal(
      await timeField.evaluate((el) => el.checkValidity()),
      true,
      time,
    );
  }
  await form.locator("[name=session]").selectOption("potli-massage/60");
  // Forty-five minutes after the In time, whatever the treatment runs to.
  assert.equal(await form.locator("[name=out_time]").inputValue(), "00:44");
  await form.locator("[name=out_time]").fill("01:05");
  await form.locator("[name=amount]").fill("1400.50");
  assert.deepEqual(await form.locator("[name=room] option").allTextContents(), [
    "Unassigned",
    "01",
    "02",
    "03",
    "04",
    "05",
    "06",
    "07",
    "08",
    "09",
    "10",
  ]);
  await form.locator("[name=room]").selectOption("02");
  assert.equal(await form.locator("[name=therapist]").inputValue(), "");
  assert.equal(
    await form.locator("[name=therapist] option[value=other]").count(),
    0,
  );
  // Nothing is chosen for the counter, and the form waits until it is.
  const payment = form.locator("[name=paid_by]");
  assert.equal(await payment.inputValue(), "");
  assert.deepEqual(await payment.locator("option").allTextContents(), [
    "Choose type",
    "Cash",
    "UPI",
    "Card",
    "Cash + UPI",
  ]);
  assert.equal(await payment.evaluate((el) => el.checkValidity()), false);
  assert.equal(await form.evaluate((el) => el.checkValidity()), false);
  // A visit given away has nothing to choose.
  await form.locator("[name=amount]").fill("0");
  assert(await payment.isDisabled());
  assert.equal(
    await payment.locator("option:checked").textContent(),
    "No charge",
  );
  assert(await form.evaluate((el) => el.checkValidity()));
  await form.locator("[name=amount]").fill("1400.50");
  await payment.selectOption("upi");
  assert(await form.evaluate((el) => el.checkValidity()));
  assert(await form.evaluate((el) => el.scrollWidth <= el.clientWidth));
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-details.png" });
  // Some mobile browsers lack randomUUID. The submit lock must still work.
  await page.evaluate(() =>
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
    }),
  );
  bookingFailure = true;
  await button("Book appointment").click();
  await page.waitForURL(url + "?tab=appointments");
  const manual = page.locator("tr.visit").filter({ hasText: "Walk In" });
  await view(manual);
  await manual.getByText("Admin created", { exact: true }).waitFor();
  await manual
    .locator(".visitIdentity")
    .getByText(/^booked$/i)
    .waitFor();
  assert.equal(await page.locator("tr.visit").count(), 2);
  await manual.getByText("Paid · UPI").waitFor();
  await manual.locator(".visitRoom").filter({ hasText: "02" }).waitFor();
  // An out time past midnight carries no marker: the date is in the row.
  assert.equal(await manual.locator(".visitOut sup").count(), 0);
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-visit-facts.png" });
  assert.equal(appointments[0].out_clock, "01:05");
  assert.equal(appointments[0].amount_paise, 140050);
  assert.equal(appointments[0].payments[0].amount_paise, 140050);
  await manual.locator(".visitName").getByText("APT-002").waitFor();
  assert.equal(await manual.locator(".visitIn time").textContent(), "11:59 PM");
  assert.equal(await manual.locator(".visitOut time").textContent(), "1:05 AM");
  await closeView(manual);
  await view(online);
  await online.getByText("User created", { exact: true }).waitFor();
  assert.equal(appointments[0].starts_at, "2099-03-22T23:59:00+05:30");
  await online.getByRole("button", { name: "Record payment" }).click();
  // The guest bargained at the counter, so the visit settles at what was taken.
  await form.locator("[name=taken]").fill("900");
  await form.locator("[name=paid_by]").selectOption("cash");
  await burst("collect_visit_payment");
  await online.getByText("Paid · Cash").waitFor();
  assert.equal(appointment.payments.length, 1);
  assert.equal(appointment.payments[0].amount_paise, 90000);
  assert.equal(appointment.amount_paise, 90000);
  // Nothing marks a visit finished by hand now. Put its out time behind us
  // and the next load of the panel closes it.
  await closeView(online);
  appointment.ends_at = new Date(Date.now() - 60_000).toISOString();
  // The panel sweeps after it has answered, and not on every render, so the
  // load that starts the sweep still shows the visit open and the one after
  // it is where the guest has gone home. Walk in through the tab the way
  // every other step does, rather than reloading underneath the page.
  await page.waitForTimeout(300);
  await open("appointments");
  await open("appointments");
  await view(online);
  await online
    .locator(".visitIdentity")
    .getByText(/^completed$/i)
    .waitFor();
  await closeView(online);
  await view(manual);
  await manual.getByRole("button", { name: "Reschedule" }).click();
  await form.locator("[name=date]").fill("2099-03-23");
  await form.locator("[name=time]").fill("00:00");
  await button("Save changes").click();
  await form.waitFor({ state: "hidden" });
  assert.equal(appointments[0].starts_at, "2099-03-23T00:00:00+05:30");
  await manual
    .locator(".visitIn time")
    .filter({ hasText: "12:00 AM" })
    .waitFor();
  await manual.getByRole("button", { name: "Cancel appointment" }).click();
  await form.getByRole("button", { name: "Cancel appointment" }).click();
  await manual
    .locator(".visitIdentity")
    .getByText(/^cancelled$/i)
    .waitFor();
  assert.equal(appointments[0].payments[0].method, "upi");
  assert.equal(await page.getByText(/no[ _-]show/i).count(), 0);
  await inside(manual, "Edit payment").click();
  await form.locator("[name=paid_by]").selectOption("card");
  await burst("correct_panel_payment");
  await manual.getByText("Paid · Card").waitFor();
  await inside(manual, "Delete payment").click();
  await burst("correct_panel_payment");
  assert.equal(appointments[0].payments.length, 0);
  await inside(manual, "Delete appointment").click();
  await form.getByText(/^Any extra charges on it are deleted too/).waitFor();
  await inside(form, "Cancel").click();
  assert.equal(appointments.length, 2);
  // Money on the visit no longer stops the owner. The dialog says it goes too.
  appointments[0].payments.push({
    id: testId(9001),
    amount_paise: 140050,
    method: "upi",
    paid_at: ticks,
  });
  extraCharges.push({
    id: testId(9002),
    appointment_id: appointments[0].id,
    cash_paise: 50000,
    upi_paise: 0,
  });
  await open("appointments");
  await view(manual);
  await inside(manual, "Delete appointment").click();
  await form
    .getByText(
      /^The ₹1,400\.50 paid and any extra charges on it are deleted too/,
    )
    .waitFor();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-delete-paid.png" });
  await burst("delete_panel_record");
  await manual.waitFor({ state: "hidden" });
  assert.equal(appointments.length, 1);
  assert.equal(extraCharges.length, 0);
  await open("customers");
  await page.getByText("1 visit", { exact: true }).waitFor();
  await page.getByText(/#1000/).first().waitFor();
  const guestRow = page.locator(".customerFold").first();
  assert.equal(await guestRow.locator("button:visible").count(), 0);
  await guestRow.locator("summary").click();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-guest-row.png" });
  await button("Delete customer").click();
  await inside(form, "Delete customer").click();
  await form.getByText(/has visit history/).waitFor();
  await inside(form, "Cancel").click();
  await button("Edit customer").click();
  await form.getByLabel("Phone").fill("9000000004");
  await burst("edit_panel_customer");
  assert.equal(appointment.guest_phone, "9000000004");
  await page.getByText("History", { exact: true }).click();
  await page
    .getByText(/1 completed visits?/)
    .first()
    .waitFor();
  await button("Add revisit").click();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-revisit.png" });
  await form.locator("[name=date]").fill("2025-03-25");
  await form.locator("[name=time]").fill("23:30");
  await form.locator("[name=session]").selectOption("potli-massage/60");
  assert.equal(await form.locator("[name=walk_in]").count(), 0);
  assert.equal(await form.evaluate((el) => el.checkValidity()), false);
  await form.locator("[name=paid_by]").selectOption("cash");
  await burst("save_customer_visit");
  assert.equal(appointments[0].status, "completed");
  assert.equal(appointments[0].customer_id, customer.id);
  assert.equal(appointments[0].starts_at, "2025-03-25T23:30:00+05:30");
  assert.equal(appointments[0].payments[0].method, "cash");
  // Visits from before payment had to be chosen are still unpaid. Make this
  // one of them, to collect on it below.
  appointments[0].payments = [];
  console.log(
    "Panel confirmation, new booking, reschedule at midnight and late revisit passed.",
  );
  assert.equal(customer.visits, 2);
  await page
    .getByText("2 completed visits", { exact: false })
    .first()
    .waitFor();
  await view(page.locator("tr.visit").first());
  assert.equal(await button("Mark completed").count(), 0);
  assert.equal(await button("Mark complete").count(), 0);
  await button("Edit appointment").first().click();
  await form
    .locator("[name=session]")
    .selectOption("potli-massage/90/" + service.extended_price);
  await form.locator("[name=time]").fill("23:45");
  assert.equal(await form.locator("[name=out_time]").inputValue(), "00:30");
  assert.equal(
    await form.locator("[name=amount]").inputValue(),
    String(service.extended_price),
  );
  await form.locator("[name=amount]").fill("2500");
  await burst("edit_panel_visit_details");
  assert.equal(appointments[0].amount_paise, 250000);
  assert.equal(appointments[0].starts_at, "2025-03-25T23:45:00+05:30");
  await button("Edit appointment").first().click();
  assert.equal(await form.locator("[name=session]").inputValue(), "");
  assert.equal(await form.locator("[name=amount]").inputValue(), "2500");
  appointments[0].revision = crypto.randomUUID();
  await button("Save appointment").click();
  await form.getByText(/Appointment changed/).waitFor();
  await page.keyboard.press("Escape");
  const revisit = page.locator("tr.visit").first();
  await inside(revisit, "Record payment").click();
  await form.locator("[name=paid_by]").selectOption("split");
  await form.locator("[name=cash]").fill("500.25");
  assert.equal(await form.locator("[name=upi]").inputValue(), "");
  await form.locator("[name=upi]").fill("1999.70");
  await page.waitForFunction(
    () =>
      document.querySelector("dialog[open] [name=taken]")?.value === "2499.95",
  );
  assert(await form.evaluate((el) => el.checkValidity()));
  await form.locator("[name=upi]").fill("1999.75");
  assert.equal(await form.locator("[name=cash]").inputValue(), "500.25");
  await burst("split_visit_payment");
  await revisit.locator(".payType").filter({ hasText: "Cash + UPI" }).waitFor();
  assert.deepEqual(
    appointments[0].payments.map((p) => p.amount_paise),
    [50025, 199975],
  );
  assert.equal(appointments[0].amount_paise, 250000);
  largeTeam = true;
  await open("appointments");
  await button("Add appointment").click();
  await button("Load more therapists").click();
  await form
    .locator("[name=therapist]")
    .selectOption({ label: "Therapist 23" });
  await form.getByLabel("Returning guest").fill("9000000");
  await form.getByRole("button", { name: /Fixture Guest/ }).click();
  await form.getByLabel("Walk-in now").check();
  assert(await form.locator("[name=out_time]").isEditable());
  await form.locator("[name=session]").selectOption("potli-massage/60");
  await form.locator("[name=paid_by]").selectOption("card");
  await burst("save_panel_visit");
  // The list refreshes after the dialog closes, so wait for the new row.
  await page.locator("tr.visit").first().filter({ hasText: "Card" }).waitFor();
  await view(page.locator("tr.visit").first());
  await page.getByText("Paid · Card").waitFor();
  await page.getByText("Therapist 23", { exact: true }).waitFor();
  assert(appointments[0].walkIn && appointments[0].customer_id === customer.id);
  await closeView(page.locator("tr.visit").first());
  // A guest who gave no number. The name is still needed, and a number that is
  // typed has to be a real one.
  await button("Add appointment").click();
  await form.getByLabel("Walk-in now").check();
  await form.locator("[name=session]").selectOption("potli-massage/60");
  await form.locator("[name=paid_by]").selectOption("cash");
  assert.equal(await form.evaluate((el) => el.checkValidity()), false);
  await form.locator("[name=name]").fill("No Number");
  assert(await form.evaluate((el) => el.checkValidity()));
  await form.getByLabel("Phone (optional)").fill("12345");
  await button("Save walk-in").click();
  await form.getByText(/can be left empty/).waitFor();
  await form.getByLabel("Phone (optional)").clear();
  await burst("save_panel_visit");
  const unnumbered = page.locator("tr.visit").filter({ hasText: "No Number" });
  await unnumbered.locator(".visitPhone").filter({ hasText: "—" }).waitFor();
  assert.equal(appointments[0].guest_phone, null);
  await view(unnumbered);
  await unnumbered
    .locator(".visitIdentity")
    .getByText("No number", { exact: true })
    .waitFor();
  assert.equal(await unnumbered.locator('a[href^="tel:"]').count(), 0);
  await closeView(unnumbered);
  // Copy takes the numbers on screen, a line each, and skips a visit without.
  await page
    .context()
    .grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const copied = async () => {
    await page.evaluate(() => navigator.clipboard.writeText("stale"));
    await button("Copy numbers").click();
    await page
      .locator(".saved")
      .filter({ hasText: /copied$/ })
      .waitFor();
    return page.evaluate(() => navigator.clipboard.readText());
  };
  const listed = async () =>
    (await page.locator("tr.visit td.visitPhone").allInnerTexts()).map((t) =>
      t.trim(),
    );
  const withDash = await listed();
  assert(withDash.includes("—"));
  assert.equal(await copied(), withDash.filter((t) => t !== "—").join("\n"));
  await view(unnumbered);
  await inside(unnumbered, "Edit appointment").click();
  assert.equal(await form.getByLabel("Phone (optional)").inputValue(), "");
  await form.locator("[name=amount]").fill("1700");
  await burst("edit_panel_visit_details");
  assert.equal(appointments[0].guest_phone, null);
  await closeView(unnumbered);
  appointments.shift();
  console.log(
    "Payment type required on every new visit, and a guest without a number passed.",
  );
  largeTeam = false;
  // Extra charges. One key in the search box brings out a button beside every
  // View, another opens the summary, and neither one is ever a search.
  await open("appointments");
  const keyBox = page.getByLabel("Search name or phone");
  const extras = page.locator(".extraVisit");
  const popup = page.locator("dialog[open]");
  const pick = (name) =>
    popup.locator(".choice").getByText(name, { exact: true }).click();
  const sums = () => popup.locator(".extraTotal dd").allTextContents();
  assert.equal(await extras.count(), 0);
  const part = buttonsKey.slice(0, -1);
  await keyBox.fill(part);
  await keyBox.press("Enter");
  await wait(500);
  assert.equal(new URL(page.url()).search, "?tab=appointments");
  assert.equal(await keyBox.inputValue(), part);
  // One of each thing the owner asks the server for here, under the permission
  // a staff login needs for it, to send again later.
  const chargeSent = new Map();
  const keepSent = (r) => {
    if (!r.headers()["next-action"]) return;
    const body = r.postDataBuffer()?.toString() ?? "";
    if (body.includes('_paid_by"'))
      chargeSent.set(/\d_id"/.test(body) ? "charges_edit" : "charges_add", r);
    else if (/^\["[0-9a-f]{8}-/.test(body)) chargeSent.set("charges_delete", r);
    else chargeSent.set(body.startsWith("[[") ? "charges" : "charges sum", r);
  };
  page.on("request", keepSent);
  await keyBox.fill(buttonsKey);
  await extras.first().waitFor();
  assert.equal(await extras.count(), await page.locator("tr.visit").count());
  assert.equal(await keyBox.inputValue(), "");
  assert.equal(new URL(page.url()).search, "?tab=appointments");
  const charged = page
    .locator("tr.visit")
    .filter({ hasText: "₹2,500" })
    .locator(".extraVisit");
  await charged.click();
  await popup.getByLabel("Extra amount (₹)").fill("350.50");
  await pick("Cash");
  await burst("extra_charges");
  await popup.getByText("Extra charge added").waitFor();
  assert.deepEqual(await sums(), ["₹2,500", "₹350.50", "₹2,850.50"]);
  await inside(popup, "Edit ₹350.50").click();
  await pick("Cash + UPI");
  await popup.getByLabel("Cash (₹)").fill("100");
  await popup.getByLabel("UPI (₹)").fill("300");
  await inside(popup, "Save changes").click();
  await popup.getByText("Extra charge updated").waitFor();
  assert.deepEqual(await sums(), ["₹2,500", "₹400", "₹2,900"]);
  assert.deepEqual(
    extraCharges.map((c) => [c.cash_paise, c.upi_paise]),
    [[10000, 30000]],
  );
  // The charge went in and only the answer was lost. Trying again must find
  // it there, not add it a second time.
  dropChargeReply = true;
  await popup.getByLabel("Extra amount (₹)").fill("75");
  await pick("UPI");
  await inside(popup, "Add ₹75").click();
  await popup.getByText(/will not be added twice/).waitFor();
  await inside(popup, "Add ₹75").click();
  await popup.getByText("Extra charge added").waitFor();
  assert.equal(extraCharges.length, 2);
  assert.deepEqual(await sums(), ["₹2,500", "₹475", "₹2,975"]);
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-extra-visit.png" });
  await inside(popup, "Delete ₹75").click();
  await inside(popup, "Cancel").click();
  assert.equal(extraCharges.length, 2);
  await inside(popup, "Delete ₹75").click();
  await inside(popup, "Delete").click();
  await popup.getByText("Extra charge deleted").waitFor();
  assert.equal(extraCharges.length, 1);
  await inside(popup, "Close").click();
  assert.match(await charged.getAttribute("aria-label"), /₹400$/);
  await button("Hide extra charges").click();
  assert.equal(await extras.count(), 0);
  assert.equal(await button("Hide extra charges").count(), 0);
  await keyBox.fill(summaryKey);
  const entries = popup.locator(".extraEntries li");
  const settled = popup.locator('.extraBoard[aria-busy="false"]');
  // It opens on all of them, so a charge on an older visit is never missing.
  const figure = (text) =>
    popup.locator(".extraHero").getByText(text, { exact: true }).waitFor();
  await figure("₹4,800");
  page.off("request", keepSent);
  assert.deepEqual([...chargeSent.keys()].sort(), [
    "charges",
    "charges sum",
    "charges_add",
    "charges_delete",
    "charges_edit",
  ]);
  assert.equal(await inside(popup, "All").getAttribute("aria-pressed"), "true");
  assert.equal(await extras.count(), 0);
  await inside(popup, "Today").click();
  await figure("₹400");
  for (const [name, bars] of [
    ["Week", 7],
    ["Month", 30],
  ]) {
    await inside(popup, name).click();
    await settled.waitFor();
    await popup
      .locator(".extraBars > span")
      .nth(bars - 1)
      .waitFor();
    assert.equal(await popup.locator(".extraBars > span").count(), bars);
    assert(await popup.evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-extra-summary.png" });
  await inside(popup, "All").click();
  await inside(popup, "Show more (25 left)").click();
  await inside(popup, "Show more (5 left)").click();
  await entries.nth(44).waitFor();
  assert.equal(await entries.count(), 45);
  assert.equal(await popup.getByText(/^Show more/).count(), 0);
  assert.deepEqual([...new Set(chargePeriods)], [null, 1, 7, 30]);
  await inside(popup, "Cancel").click();
  assert.equal(await popup.count(), 0);
  assert.equal(new URL(page.url()).search, "?tab=appointments");
  await open("settings");
  for (const theme of [
    "Ivory",
    "Espresso",
    "Forest",
    "Sage",
    "Lavender",
    "Blush",
    "Amethyst",
    "Midnight",
  ]) {
    await button(theme).click();
    assert.equal(await button(theme).getAttribute("aria-pressed"), "true");
    // The lit themes wash the rail, the header and the page behind them.
    const lit = ["Lavender", "Blush", "Amethyst"].includes(theme);
    const wash = await page
      .locator(".spaAdmin")
      .evaluate((el) =>
        ["--wash-page", "--wash-rail", "--wash-head"].map((name) =>
          getComputedStyle(el).getPropertyValue(name).trim(),
        ),
      );
    for (const value of wash)
      assert.equal(value === "none", !lit, theme + " wash: " + value);
    if (process.env.ADMIN_QA) {
      // The rail only exists at desktop width, and the swatches redraw on the
      // refresh the click starts, so settle before looking.
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.reload();
      await page.getByRole("heading", { name: "Admin theme" }).waitFor();
      await page.screenshot({ path: ".next/qa-theme-" + theme + ".png" });
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await page.reload();
  await page.locator('.spaAdmin[data-admin-theme="midnight"]').waitFor();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-themes.png" });
  if (process.env.ADMIN_QA) {
    // The designs Aaditya sent are of a services list, so shoot the lit
    // themes on that page too and compare like with like.
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const theme of ["Lavender", "Blush", "Amethyst"]) {
      await open("settings");
      await button(theme).click();
      await open("services");
      await page.getByRole("heading", { name: "Services" }).first().waitFor();
      await page.screenshot({ path: ".next/qa-services-" + theme + ".png" });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await open("settings");
    await button("Midnight").click();
  }
  await open("expenses");
  const folds = page.locator("details.expenseFold");
  assert.equal(await folds.count(), 2);
  assert.equal(await page.locator("details.expenseFold[open]").count(), 0);
  await folds.first().locator("summary").click();
  await button("Create group").click();
  await form.locator("[name=name]").fill("Stock");
  await burst("expense_groups");
  await folds.last().locator("summary").click();
  await button("Add expense name").click();
  await form.locator("[name=group]").selectOption(records.expense_groups[0].id);
  await form.locator("[name=name]").fill("Massage oils");
  await burst("expense_names");
  await button("Add expense").click();
  await form
    .locator("[name=expense_name]")
    .selectOption(records.expense_names[0].id);
  await form.locator("[name=amount]").fill("970.50");
  await form.locator("[name=remark]").fill("Two bottles");
  await form.locator("[name=date]").fill("2026-11-14");
  await form.locator("[name=time]").fill("13:45");
  await burst("expenses");
  await page.getByText("EXP-001").waitFor();
  await page.getByText("Two bottles").waitFor();
  await page.getByText("₹970.50", { exact: true }).waitFor();
  assert.equal(records.expenses[0].spent_at, "2026-11-14T13:45:00+05:30");
  assert.equal(records.expenses[0].amount_paise, 97050);
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-ledger.png", fullPage: true });
  await button("Edit expense").click();
  assert.equal(await form.locator("[name=time]").inputValue(), "13:45");
  await form.locator("[name=remark]").fill("Correction");
  await button("Save expense").click();
  await form.waitFor({ state: "hidden" });
  await page
    .locator(".entry small")
    .filter({ hasText: "Correction" })
    .waitFor();
  await button("Delete expense").click();
  await confirmDelete("Delete expense");
  for (const [i, label] of [
    [1, "Delete expense name"],
    [0, "Delete expense group"],
  ]) {
    const fold = folds.nth(i);
    if (!(await fold.evaluate((el) => el.open)))
      await fold.locator("summary").click();
    await button(label).click();
    await confirmDelete(label);
  }
  console.log(
    "Passed 011 prices, midnight exits, room, therapist, codes, themes, expense names and timestamp edits.",
  );
  // Continue with the existing 010 rollout and high-volume regression checks.
  enhanced = false;
  await open("expenses");
  const checkEmpty = async (text) => {
    const message = page.locator(".empty").filter({ hasText: text });
    await message.waitFor();
    assert(
      await message.evaluate((el) => {
        const css = getComputedStyle(el);
        return (
          [
            css.paddingTop,
            css.paddingBottom,
            css.paddingLeft,
            css.paddingRight,
          ].every((p) => parseFloat(p) >= 12) &&
          el.scrollWidth <= el.clientWidth + 1
        );
      }),
      text + " needs enough room",
    );
  };
  await checkEmpty("Create your first group");
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-expenses.png" });
  await button("Create group").click();
  await form.getByLabel("Group name").fill("Supplies");
  await burst("expense_groups");
  await button("Add expense").click();
  await form.locator("[name=group]").selectOption({ label: "Supplies" });
  await form.getByLabel("Description").fill("Fresh towels");
  await form.locator("[name=amount]").fill("360.50");
  await burst("expenses");
  await page.getByText("Fresh towels").waitFor();
  assert.equal(records.expenses[0].amount_paise, 36050);
  assert.equal(records.expenses[0].group_id, records.expense_groups[0].id);
  await button("Add expense").click();
  await form.locator("[name=group]").selectOption({ label: "Supplies" });
  await form.getByLabel("Description").fill("Lost acknowledgement");
  await form.locator("[name=amount]").fill("250");
  dropExpenseReply = true;
  await button("Save expense").click();
  await form.getByRole("alert").waitFor();
  await button("Save expense").click();
  await form.getByText(/matching record already exists/).waitFor();
  assert.equal(expenseAttempts.at(-1), expenseAttempts.at(-2));
  assert.equal(records.expenses.length, 2);
  await page.keyboard.press("Escape");
  await open("expenses");
  await page.getByRole("link", { name: "Supplies", exact: true }).click();
  await button("Edit group").click();
  await form.getByLabel("Group name").fill("Laundry");
  await button("Save group").click();
  await form.waitFor({ state: "hidden" });
  assert.equal(records.expense_groups[0].name, "Laundry");
  await button("Delete expense group").click();
  await inside(form, "Delete expense group").click();
  await form.getByText(/Move the expenses/).waitFor();
  await inside(form, "Cancel").click();
  await button("Edit expense").first().click();
  assert.equal(await form.locator("[name=amount]").inputValue(), "360.5");
  await form.locator("[name=amount]").fill("405.75");
  await button("Save expense").click();
  await form.waitFor({ state: "hidden" });
  assert.equal(records.expenses[0].amount_paise, 40575);
  for (let i = 0; i < 2; i++) {
    await button("Delete expense").first().click();
    await confirmDelete("Delete expense");
  }
  await button("Delete expense group").click();
  await confirmDelete("Delete expense group");
  assert.equal(records.expense_groups.length, 0);
  console.log(
    "Passed admin edits, payment corrections, cancellations, duplicate deletes, stale edits and linked-record protections.",
  );
  enhanced = true;
  await open("staff");
  await button("Add staff").click();
  await form.locator("[name=name]").fill("Test Staff");
  await form.locator("[name=phone]").fill("9000000020");
  await form.locator("[name=joined_on]").fill("2026-01-01");
  assert.deepEqual(
    await form.locator("[name=job_title] option").allTextContents(),
    ["Select role", "Therapist", "Receptionist", "Manager"],
  );
  await form.locator("[name=job_title]").selectOption("Therapist");
  // A profile starts on its initials and takes a drawn portrait instead of
  // a photo; the set is fixed, so the value is a key, not an upload.
  assert.equal(await form.locator("[name=avatar]").count(), 9);
  assert.equal(await form.locator("[name=avatar]:checked").inputValue(), "");
  // The radio itself is visually hidden, so pick it the way a person does.
  await form.locator('label:has([name=avatar][value="willow"])').click();
  assert.equal(
    await form.locator("[name=avatar]:checked").inputValue(),
    "willow",
  );
  if (process.env.ADMIN_QA) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: ".next/qa-staff-portraits.png" });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await burst("staff");
  const added = page.locator(".entry").filter({ hasText: "Test Staff" });
  await added.locator("strong").first().waitFor();
  await added.locator("svg.avatar").waitFor();
  assert.equal(records.staff[0].salary_paise, null);
  assert.equal(records.staff[0].job_title, "Therapist");
  assert.equal(records.staff[0].avatar, "willow");
  await open("customers");
  await button("Add customer & visit").click();
  await form.locator("[name=name]").fill("New Fixture");
  await form.locator("[name=phone]").fill("9000000030");
  await form.locator("[name=date]").fill("2025-05-01");
  await form.locator("[name=time]").fill("12:20");
  assert.equal(await form.locator("[name=out_time]").inputValue(), "13:05");
  await form.locator("[name=session]").selectOption("potli-massage/60");
  await form.locator("[name=therapist]").selectOption({ label: "Test Staff" });
  await form.locator("[name=room]").selectOption("10");
  await form.locator("[name=amount]").fill("1000");
  await form.locator("[name=paid_by]").selectOption("split");
  await form.locator("[name=upi]").fill("1001");
  assert.equal(await form.evaluate((el) => el.checkValidity()), false);
  await form.locator("[name=upi]").fill("800");
  assert.equal(await form.locator("[name=cash]").inputValue(), "");
  await form.locator("[name=cash]").fill("200");
  await form.locator("[name=amount]").clear();
  assert.equal(await form.locator("[name=cash]").inputValue(), "200");
  await form.locator("[name=amount]").fill("1000");
  assert.equal(await form.locator("[name=upi]").inputValue(), "800");
  assert(await form.evaluate((el) => el.checkValidity()));
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-customer-visit.png" });
  await burst("save_split_visit");
  assert.equal(appointments[0].status, "completed");
  assert.equal(appointments[0].staff_id, records.staff[0].id);
  assert.equal(appointments[0].room_no, "10");
  assert.deepEqual(
    appointments[0].payments.map((p) => [p.method, p.amount_paise]),
    [
      ["cash", 20000],
      ["upi", 80000],
    ],
  );
  await open("appointments");
  const splitVisit = page
    .locator("tr.visit")
    .filter({ hasText: "New Fixture" });
  const top = splitVisit;
  assert.deepEqual(await page.locator(".visitHead th").allTextContents(), [
    "Name",
    "Number",
    "Date",
    "In",
    "Out",
    "Room",
    "Pay type",
    "Cash",
    "UPI",
    "Amount",
    "Status",
    "View",
  ]);
  for (const [cls, value] of Object.entries({
    visitPhone: "9000000030",
    visitIn: "12:20 PM",
    visitOut: "1:05 PM",
    visitRoom: "10",
    payType: "Cash + UPI",
    cash: "₹200",
    upi: "₹800",
    rowPrice: "₹1,000",
    tag: "completed",
  })) {
    await top
      .locator("." + cls)
      .filter({ hasText: value })
      .waitFor();
  }
  assert.equal(await top.getByText(/Potli massage/).count(), 0);
  await view(splitVisit);
  await splitVisit
    .getByText(/Potli massage · 60 min/)
    .first()
    .waitFor();
  await inside(splitVisit, "Edit Cash + UPI").click();
  assert.equal(await form.locator("[name=cash]").inputValue(), "200");
  assert.equal(await form.locator("[name=upi]").inputValue(), "800");
  await form.locator("[name=cash]").fill("250");
  assert.equal(await form.locator("[name=upi]").inputValue(), "800");
  assert.equal(await form.evaluate((el) => el.checkValidity()), false);
  assert.equal(await form.getByRole("button", { name: /^Use ₹/ }).count(), 0);
  await form.locator("[name=upi]").fill("750");
  assert.equal(await form.locator("[name=cash]").inputValue(), "250");
  await burst("split_visit_payment");
  await top.locator(".upi").filter({ hasText: "₹750" }).waitFor();
  await closeView(splitVisit);
  assert.deepEqual(
    appointments[0].payments.map((p) => p.amount_paise),
    [25000, 75000],
  );
  await button("Add appointment").click();
  await form.locator("[name=name]").fill("Split Booking");
  await form.getByLabel("Phone").fill("9000000040");
  await form.getByLabel("Date").fill("2099-03-22");
  await form.locator("[name=time]").fill("15:30");
  await form.locator("[name=session]").selectOption("potli-massage/60");
  await form.locator("[name=amount]").fill("1000");
  await form.locator("[name=paid_by]").selectOption("split");
  await form.locator("[name=cash]").fill("200");
  assert.equal(await form.locator("[name=upi]").inputValue(), "");
  await form.locator("[name=upi]").fill("800");
  await burst("save_split_visit");
  await page
    .locator("tr.visit")
    .filter({ hasText: "Split Booking" })
    .locator(".visitStatus .tag")
    .filter({ hasText: "booked" })
    .waitFor();
  assert.deepEqual(
    appointments[0].payments.map((p) => p.amount_paise),
    [20000, 80000],
  );
  appointments.shift();
  await open("appointments");
  await button("Add appointment").click();
  await form.locator("[name=name]").fill("Bargained Walk-in");
  await form.getByLabel("Phone").fill("9000000050");
  await form.locator("[name=walk_in]").check();
  await form.locator("[name=session]").selectOption("potli-massage/90");
  await form.locator("[name=paid_by]").selectOption("split");
  const cashField = form.locator("[name=cash]");
  const upiField = form.locator("[name=upi]");
  const visitAmount = form.locator("[name=amount]");
  assert.equal(await visitAmount.inputValue(), "1999");
  await cashField.fill("1000");
  assert.equal(await upiField.inputValue(), "");
  await upiField.fill("800");
  await cashField.fill("950");
  assert.equal(await upiField.inputValue(), "800");
  await upiField.clear();
  assert.equal(await cashField.inputValue(), "950");
  await upiField.fill("800");
  await cashField.fill("1000");
  // The counter bargains, so the visit amount follows what was handed over.
  // Nothing to click and nothing to fix before saving.
  await page.waitForFunction(
    () =>
      document.querySelector("dialog[open] [name=amount]")?.value === "1800",
  );
  assert.equal(await form.getByRole("button", { name: /^Use ₹/ }).count(), 0);
  assert(await form.evaluate((el) => el.checkValidity()));
  assert(await form.evaluate((el) => el.scrollWidth <= el.clientWidth));
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-manual-split.png" });
  assert.equal(await cashField.inputValue(), "1000");
  assert.equal(await upiField.inputValue(), "800");
  assert.equal(await form.locator("[name=price]").inputValue(), "1999");
  assert(await form.evaluate((el) => el.checkValidity()));
  await burst("save_split_visit");
  const discounted = page
    .locator("tr.visit")
    .filter({ hasText: "Bargained Walk-in" });
  await discounted.locator(".rowPrice").filter({ hasText: "₹1,800" }).waitFor();
  assert.equal(appointments[0].walkIn, true);
  assert.equal(appointments[0].amount_paise, 180000);
  assert.deepEqual(
    appointments[0].payments.map((p) => p.amount_paise),
    [100000, 80000],
  );
  appointments.shift();
  console.log(
    "Manual Cash + UPI on discounted walk-ins, bookings, completed visits, collection, correction, duplicate submits and visible appointment columns passed.",
  );
  appointments.shift(); // Remove the fixture visit before deleting its therapist.
  console.log(
    "Customer and revisit completion, room options, staff roles and therapist selection passed.",
  );
  await open("staff");
  await button("Edit profile").click();
  await form.locator("[name=phone]").fill("9000000021");
  await button("Save staff").click();
  await form.waitFor({ state: "hidden" });
  assert.equal(records.staff[0].phone, "9000000021");
  await button("Delete staff profile").click();
  await confirmDelete("Delete staff profile");
  assert.equal(records.staff.length, 0);
  enhanced = false;
  await page.setViewportSize({ width: 1360, height: 820 });
  await open("services");
  await button("Edit").click();
  await form.locator("[name=price]").fill("1750");
  await button("Save service").click();
  await page.getByText(/1,750/).first().waitFor();
  await button("Add service").click();
  await form.locator("[name=title]").fill("Fixture Steam");
  await form.locator("[name=description]").fill("Fixture only");
  await form.locator("[name=price]").fill("900");
  await button("Save service").click();
  await form.waitFor({ state: "hidden" });
  assert.deepEqual(
    addedServices.map((added) => added.slug),
    ["fixture-steam"],
  );
  await button("Delete service").click();
  await inside(form, "Delete service").click();
  await form.getByText(/make it inactive/).waitFor();
  await inside(form, "Cancel").click();
  await open("website");
  await page.getByLabel("Message").fill("Local preview only");
  await page.getByLabel("Show above website navigation").check();
  await button("Save announcement").click();
  await page.getByText("Changes saved").waitFor();
  assert((await (await fetch(origin)).text()).includes("Local preview only"));
  await page.getByLabel("Public email").fill("changed@example.test");
  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.request().method() === "POST" && res.url().includes(adminPath),
    ),
    button("Save contact details").click(),
  ]);
  assert.equal(settings.email, "changed@example.test");
  await button("Add review").click();
  await form.locator("[name=name]").fill("Guest Example");
  await form.locator("[name=text]").fill("Fixture review");
  await form.getByLabel("Show on website").check();
  await burst("guest_reviews");
  await page.getByText("Fixture review").waitFor();
  const updated = await (await fetch(origin + "/contact")).text();
  assert(updated.includes("changed@example.test"));
  assert((await (await fetch(origin)).text()).includes("Fixture review"));
  await button("Delete review").click();
  await confirmDelete("Delete review");
  assert.equal(records.guest_reviews.length, 0);
  await button("Delete announcement").click();
  await confirmDelete("Delete announcement");
  assert.equal(settings.announcement, null);
  assert.equal(await page.getByLabel("Message").inputValue(), "");
  assert(!(await (await fetch(origin)).text()).includes("Fixture review"));
  transientSession = true;
  assert.equal(await status(page), 503);
  transientSession = false;
  assert.equal(await status(page), 204);
  async function checkLayout(tab) {
    const desktop = page.viewportSize();
    for (const width of [320, 390, 768, desktop.width]) {
      await page.setViewportSize({ width, height: desktop.height });
      const overflow = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".shell,.panel,.canvas,.entry,.visit,header,.directoryToolbar,.filters,.panelTitle,.pager",
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className || e.tagName),
      );
      assert.deepEqual(overflow, [], tab + " at " + width + "px");
      if (tab === "appointments") {
        const overnight = page
          .locator("tr.visit .visitOut time")
          .filter({ hasText: "12:08 AM" });
        assert(
          await overnight
            .first()
            .evaluate((el) => el.getBoundingClientRect().height < 24),
          "Keep AM and the next-day marker on the same line at " + width,
        );
        const details = page.locator("tr.visit").first();
        assert.equal(await details.locator("td").count(), 11);
        assert(
          await details
            .locator(".visitStatus + .visitView .viewVisit")
            .isVisible(),
        );
        if (width >= 1280) {
          const offsets = await page
            .locator(".visitTable")
            .evaluate((table) => {
              const [head, first] = table.rows;
              return [...head.cells].map((cell, i) =>
                Math.abs(
                  cell.getBoundingClientRect().x -
                    first.cells[i].getBoundingClientRect().x,
                ),
              );
            });
          assert(offsets.every((delta) => delta < 1));
        }
      }
      if (tab === "appointments" && width === 320) {
        const row = page.locator("tr.visit").first();
        await view(row);
        assert(
          await row
            .locator(".visitDialog")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        const payment = row.locator(".paymentLine").first();
        const controls = await payment
          .locator("button:visible")
          .evaluateAll((nodes) =>
            nodes.map((node) => node.getBoundingClientRect().top),
          );
        assert.equal(controls.length, 2);
        assert.equal(
          controls[0],
          controls[1],
          "Payment actions should share a row on small screens",
        );
        if (process.env.ADMIN_QA)
          await page.screenshot({ path: ".next/qa-view-mobile.png" });
        await closeView(row);
        const status = await row.locator(".visitStatus .tag").boundingBox();
        const price = await row.locator(".rowPrice").boundingBox();
        const cash = await row.locator(".cash").boundingBox();
        const upi = await row.locator(".upi").boundingBox();
        assert(
          status.y + status.height <= price.y &&
            cash.x + cash.width <= upi.x + 1 &&
            upi.x + upi.width <= price.x + 1,
          "Mobile payment columns should be separate and below status",
        );
      }
      if (process.env.ADMIN_QA && tab === "appointments" && width === 768)
        await page.screenshot({ path: ".next/qa-tablet-appointments.png" });
      if (process.env.ADMIN_QA && width === 320)
        await page.screenshot({ path: ".next/qa-small-" + tab + ".png" });
    }
  }
  await open("settings");
  await button("Sage").click();
  await page.locator('.spaAdmin[data-admin-theme="light"]').waitFor();
  await open("dashboard");
  await checkLayout("dashboard");
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-dashboard-wide.png" });
  assert.equal(await page.locator(".weekChart .dayGroup").count(), 7);
  assert.deepEqual(await page.locator(".overview a span").allTextContents(), [
    "Today’s appointments",
    "Pending requests",
    "Completed today",
    "Today’s revenue",
    "Today’s expenses",
  ]);
  assert.equal(await page.locator(".moneyChart .hit").count(), 14);
  assert.equal(await page.locator(".mixKeys li").count(), 3);
  assert.equal(await page.locator(".rankList li").count(), 2);
  assert((await page.locator(".moneyPanel").innerText()).includes("Collected"));
  // A full day shows who is still to come before who has already been.
  busyDay = Array.from({ length: 9 }, (_, i) => ({
    ...appointment,
    id: testId(i),
    code: 200 + i,
    guest_name: "Busy " + i,
    starts_at: "2026-12-24T" + (11 + i) + ":00:00+05:30",
    status: i < 5 ? "completed" : i === 5 ? "pending" : "booked",
  }));
  await open("dashboard");
  assert.deepEqual(
    (await page.locator(".schedulePreview .guest strong").allInnerTexts()).map(
      (t) => t.match(/Busy \d/)?.[0],
    ),
    ["Busy 3", "Busy 4", "Busy 5", "Busy 6", "Busy 7", "Busy 8"],
  );
  busyDay = undefined;
  await open("dashboard");
  if (process.env.ADMIN_QA) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.screenshot({ path: ".next/qa-dashboard-money.png" });
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.getByRole("link", { name: /Completed today/ }).click();
  await page.waitForURL(
    (u) => u.searchParams.get("filter") === "completed today",
  );
  await page.locator(".visitsPanel").waitFor();
  assert.equal(
    await page
      .locator(".filters [aria-current]")
      .innerText()
      .then((s) => s.toLowerCase()),
    "completed today",
  );
  bulk = true;
  const nav = page.getByRole("navigation", { name: "Pagination" });
  const row = (n) => page.getByText("Record " + n, { exact: false }).first();
  const move = async (label, number) => {
    await nav.getByRole("link", { name: label }).click();
    await nav.getByText("Page " + number, { exact: true }).waitFor();
  };
  for (const tab of [
    "customers",
    "appointments",
    "expenses",
    "staff",
    "services",
    "website",
    "settings",
  ]) {
    enhanced = ["customers", "appointments", "expenses"].includes(tab);
    await open(tab);
    await nav.getByText("Page 1", { exact: true }).waitFor();
    await checkLayout(tab);
    await row(10000).waitFor();
    const take = ["customers", "appointments", "expenses", "staff"].includes(
      tab,
    )
      ? 10
      : 20;
    await row(10001 - take).waitFor();
    assert.equal(await row(10000 - take).count(), 0);
    if (take === 10) {
      await nav.getByText("1–10 · 10 per page").waitFor();
      if (tab === "staff")
        assert.equal(await page.locator(".panel details").count(), 0);
      if (tab === "expenses")
        assert(
          (await page.locator(".ledgerRow").first().boundingBox()).height < 78,
        );
      if (tab === "appointments") {
        // The visit table lays out fixed, so a column that is too narrow does
        // not grow: its text runs out of the cell and into the one beside it,
        // which is how the In and Out times came to touch. Check it at the
        // narrowest width this layout is used at, on a row whose hour takes
        // two digits and whose number takes ten.
        const was = page.viewportSize();
        const tight = page.locator("tr.visit").filter({ hasText: "9999" });
        // The owner's extra charge button takes some of that width as well.
        for (const withExtras of [false, true]) {
          if (withExtras) {
            await keyBox.fill(buttonsKey);
            await extras.first().waitFor();
            await checkLayout(tab);
          }
          for (const width of [1280, 1340, 1420, 1520, 1680]) {
            const at = width + (withExtras ? " with extras" : "");
            await page.setViewportSize({ width, height: 900 });
            await tight.first().waitFor();
            const fit = await tight.first().evaluate((tr) => {
              const box = (sel) =>
                tr.querySelector(sel).getBoundingClientRect();
              const run = document.createRange();
              run.selectNodeContents(tr.querySelector(".visitPhone"));
              const cell = box(".visitView");
              return {
                gap: Math.round(
                  box(".visitOut time").left - box(".visitIn time").right,
                ),
                lines: run.getClientRects().length,
                held: [...tr.querySelectorAll(".visitView > button")].every(
                  (el) => {
                    const { left, right } = el.getBoundingClientRect();
                    return left >= cell.left && right <= cell.right;
                  },
                ),
              };
            });
            assert(
              fit.gap >= 6,
              "at " + at + " In and Out sit " + fit.gap + "px apart",
            );
            assert.equal(
              fit.lines,
              1,
              "at " + at + " the number takes " + fit.lines + " lines",
            );
            assert(fit.held, "at " + at + " a button leaves the View column");
          }
          await page.setViewportSize(was);
        }
        await button("Hide extra charges").click();
      }
      if (process.env.ADMIN_QA) {
        if (tab === "appointments") {
          const first = page.locator("tr.visit").first();
          await view(first);
          await page.screenshot({ path: ".next/qa-appointment-view.png" });
          await closeView(first);
        }
        await page.screenshot({ path: ".next/qa-list-" + tab + ".png" });
      }
    }
    const seek = ["customers", "appointments", "expenses"].includes(tab);
    if (seek) ids.unshift(10001);
    await move("Next →", 2);
    await row(10000 - take).waitFor();
    assert.equal(
      await row(10001 - take).count(),
      0,
      tab + " duplicated a page boundary",
    );
    await row(10001 - 2 * take).waitFor();
    await move("Next →", 3);
    await row(10000 - 2 * take).waitFor();
    await move("← Previous", 2);
    await row(10000 - take).waitFor();
    await move("← Previous", 1);
    await row(10000).waitFor();
    if (seek) ids.shift();
  }
  // Exercise the older customer endpoint as well as the current one above.
  enhanced = false;
  await open("customers");
  await move("Next →", 2);
  await row(9990).waitFor();
  await open("expenses");
  const groupFilter = page.getByLabel("Filter by expense group");
  await groupFilter.selectOption({ label: "Group 10000" });
  await page.waitForURL((u) => u.searchParams.get("group") === testId(10000));
  await button("Edit group").waitFor();
  await groupFilter.selectOption("");
  await page.waitForURL((u) => !u.searchParams.has("group"));
  await open("appointments");
  await keyBox.fill(summaryKey);
  await popup.getByText(/not switched on in the database/).waitFor();
  await inside(popup, "Cancel").click();
  const search = page.getByLabel("Search name or phone");
  assert.equal(await button("Search").count(), 0);
  await search.fill("6267");
  await page.waitForFunction(() =>
    document.querySelector('.look[aria-busy="true"]'),
  );
  await search.fill("Record");
  await page.waitForURL(/q=Record/);
  await row(10000).waitFor();
  assert.equal(await search.inputValue(), "Record");
  assert(
    await search.evaluate((el) => el === document.activeElement),
    "live search should retain focus",
  );
  await move("Next →", 2);
  assert.equal(new URL(page.url()).searchParams.get("q"), "Record");
  assert(
    seenRequests.some(
      (r) =>
        r.kind === "appointments" &&
        r.query.length === 2 &&
        r.lastId === testId(9991),
    ),
  );
  assert(
    seenRequests.some((r) => r.kind === "customer_page" && r.edgeAt === ticks),
  );
  const beforeRefresh = page.url();
  const reads = seenRequests.length;
  await button("Refresh appointments").click();
  await page.waitForFunction(() =>
    document.querySelector('.refresh[aria-busy="true"]'),
  );
  await page.locator('.refresh[aria-busy="false"]').waitFor();
  assert(seenRequests.length > reads);
  assert.equal(page.url(), beforeRefresh);
  assert.equal((await listed()).length, 10);
  assert.equal(await copied(), (await listed()).join("\n"));
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-copy-numbers.png" });
  await search.fill("6267");
  await checkEmpty("No visits found.");
  assert(await button("Copy numbers").isDisabled());
  assert.equal(new URL(page.url()).searchParams.has("after"), false);
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-empty.png" });
  const completed = page
    .getByRole("navigation", { name: "Appointment filters" })
    .getByRole("link", { name: /^completed$/i });
  await completed.click();
  await page.waitForURL((u) => u.searchParams.get("filter") === "completed");
  assert.equal(await search.inputValue(), "6267");
  await button("Clear search").click();
  await row(10000).waitFor();
  assert.equal(new URL(page.url()).searchParams.has("q"), false);
  assert.equal(new URL(page.url()).searchParams.get("filter"), "completed");
  await open("customers");
  await search.fill("6267");
  await checkEmpty("No matching customers.");
  await button("Clear search").click();
  await row(10000).waitFor();
  assert(
    seenRequests.every(
      (r) => r.limit === (shortLists.includes(r.kind) ? 11 : 21),
    ),
  );
  assert(
    seenRequests.some(
      (r) => r.kind === "panel_customers" && r.lastId === testId(9991),
    ),
  );
  assert(
    seenRequests
      .filter((r) =>
        [
          "customer_page",
          "panel_customers",
          "appointments",
          "expenses",
        ].includes(r.kind),
      )
      .every((r) => r.offset === 0),
  );
  assert(seenRequests.some((r) => r.kind === "staff" && r.offset === 20));
  console.log(
    "Passed 10,000-row fixture pagination, equal timestamps, concurrent inserts, forward/back, search, slow six-submit bursts, lost expense response, and transient session failure.",
  );
  bulk = false;
  restricted = true;
  await page.goto(url + "?tab=staff");
  await page.getByRole("heading", { name: "Dashboard" }).waitFor();
  assert.deepEqual(await signedIn(), ["Desk Fixture", "Staff"]);
  assert.equal(await page.locator('a[href*="tab=staff"]').count(), 0);
  assert.equal(await page.locator(".weekChart").count(), 0);
  assert.equal(await page.locator(".overview a").count(), 1);
  records.expenses.push({
    id: testId(101),
    label: "Staff test",
    amount_paise: 12500,
    spent_at: ticks,
  });
  await open("expenses");
  await button("Edit expense").waitFor();
  assert.equal(await button("Delete expense").count(), 0);
  // Staff who look after appointments get no button and no summary, the keys
  // are ordinary searches for them, and the owner's own request is refused.
  staffAreas = [
    ...["dashboard", "visits", "customers", "services", "staff"],
    ...["expenses", "website", "visits_edit", "customers_edit"],
  ];
  enhanced = true;
  await open("appointments");
  for (const key of [buttonsKey, summaryKey]) {
    await keyBox.fill(key);
    await page.waitForURL((u) => u.searchParams.get("q") === key);
    await wait(300);
    assert.equal(await extras.count(), 0);
    assert.equal(await popup.count(), 0);
  }
  assert.doesNotMatch(await page.content(), /extra.?charge/i);
  const chargesBefore = JSON.stringify(extraCharges);
  const chargeRights = ["charges", "charges_add", "charges_edit"].concat(
    "charges_delete",
  );
  const refusedCharge = async (name) => {
    const asked = chargeSent.get(name);
    const { cookie: _, ...sent } = asked.headers();
    const replay = await page.request.post(asked.url(), {
      headers: sent,
      data: asked.postDataBuffer(),
    });
    assert.match(await replay.text(), /Access unavailable/, name);
    assert.equal(JSON.stringify(extraCharges), chargesBefore, name);
  };
  for (const name of chargeSent.keys()) await refusedCharge(name);
  // Visit Plus gives them in four parts. The same keys bring them out, each
  // part shows its own button and nothing else, and a request for a part that
  // was not given is refused.
  for (const given of chargeRights) {
    staffAreas = [...new Set(["visits", "charges", given])];
    await open("appointments");
    assert.equal(await extras.count(), 0);
    await keyBox.fill(buttonsKey);
    await extras.first().waitFor();
    assert.equal(await extras.count(), await page.locator("tr.visit").count());
    await charged.click();
    await popup.getByText("₹400", { exact: true }).first().waitFor();
    for (const [part, name] of [
      ["charges_add", "Add extra charge"],
      ["charges_edit", "Edit ₹400"],
      ["charges_delete", "Delete ₹400"],
    ])
      assert.equal(
        await inside(popup, name).count(),
        part === given ? 1 : 0,
        given + ": " + name,
      );
    if (process.env.ADMIN_QA)
      await page.screenshot({ path: `.next/qa-plus-${given}.png` });
    if (given === "charges_edit") {
      await inside(popup, "Edit ₹400").click();
      await inside(popup, "Save changes").click();
      await popup.getByText("Extra charge updated").waitFor();
      assert.equal(await inside(popup, "Add extra charge").count(), 0);
    }
    await inside(popup, "Close").click();
    if (given === "charges_add") {
      // An answer lost on the way is found again without changing anything.
      dropChargeReply = true;
      await charged.click();
      await popup.getByLabel("Extra amount (₹)").fill("60");
      await pick("UPI");
      await inside(popup, "Add ₹60").click();
      await popup.getByText(/will not be added twice/).waitFor();
      await inside(popup, "Add ₹60").click();
      await popup.getByText("Extra charge added").waitFor();
      assert.deepEqual(await sums(), ["₹2,500", "₹460", "₹2,960"]);
      await inside(popup, "Close").click();
      assert.equal(extraCharges.length, 2);
      extraCharges.pop();
    }
    if (given === "charges") {
      await keyBox.fill(summaryKey);
      await figure("₹4,800");
      await inside(popup, "Cancel").click();
    }
    for (const name of [
      "Add appointment",
      "Edit appointment",
      "Record payment",
    ])
      assert.equal(
        await page
          .getByRole("button", { name, exact: true, includeHidden: true })
          .count(),
        0,
      );
    assert.equal(JSON.stringify(extraCharges), chargesBefore);
  }
  for (const name of chargeRights) {
    staffAreas = ["visits", "visits_edit", ...chargeRights].filter((right) =>
      name === "charges" ? !right.startsWith(name) : right !== name,
    );
    await refusedCharge(name);
  }
  // The last part given alone: deleting one says so and leaves no form behind.
  staffAreas = ["visits", "charges", "charges_delete"];
  await open("appointments");
  await keyBox.fill(buttonsKey);
  await charged.click();
  await inside(popup, "Delete ₹400").click();
  await inside(popup, "Delete").click();
  await popup.getByText("Extra charge deleted").waitFor();
  assert.equal(await popup.locator(".extraForm").count(), 0);
  await inside(popup, "Close").click();
  assert.equal(extraCharges.length, 0);
  extraCharges.push(...JSON.parse(chargesBefore));
  // Every tab is given in four parts. The page offers what was given, and the
  // owner's own requests, sent again by a staff login, are refused for the
  // rest before they reach the database.
  appointments.unshift({
    ...appointment,
    id: testId(301),
    customer_id: customer.id,
    status: "booked",
    source: "admin",
    guest_name: "Unpaid Guest",
    guest_phone: "9000000061",
    amount_paise: 169900,
    ends_at: "2099-03-21T10:45:00Z",
    payments: [],
  });
  records.staff.push({
    id: testId(302),
    name: "Desk Staff",
    phone: "9000000062",
    email: "desk@example.test",
    job_title: "Receptionist",
    active: true,
  });
  records.guest_reviews.push({
    id: testId(303),
    name: "Fixture Reviewer",
    stars: 5,
    text: "Fixture review",
    published: true,
  });
  const groupOf = (name) => ({
    id: testId(304),
    code: 1,
    name,
    group_id: testId(304),
  });
  records.expense_groups.push(groupOf("Fixture group"));
  records.expense_names.push(groupOf("Fixture name"));
  const tabs = {
    appointments: {
      area: "visits",
      add: ["Add appointment"],
      edit: [
        "Record payment",
        "Reschedule",
        "Cancel appointment",
        "Edit appointment",
      ],
      delete: ["Delete appointment"],
    },
    customers: {
      area: "customers",
      add: ["Add customer & visit", "Add revisit"],
      edit: ["Edit customer"],
      delete: ["Delete customer"],
    },
    services: {
      area: "services",
      add: ["Add service"],
      edit: ["Edit"],
      delete: ["Delete service"],
    },
    staff: {
      area: "staff",
      add: ["Add staff"],
      edit: ["Edit profile"],
      delete: ["Delete staff profile"],
    },
    expenses: {
      area: "expenses",
      add: ["Create group", "Add expense name", "Add expense"],
      edit: ["Edit group", "Edit expense name", "Edit expense"],
      delete: ["Delete expense group", "Delete expense name", "Delete expense"],
    },
    website: {
      area: "website",
      add: ["Add review"],
      edit: ["Save announcement", "Save contact details", "Edit review"],
      delete: ["Delete review"],
    },
  };
  const unpaid = page.locator("tr.visit").filter({ hasText: "Unpaid Guest" });
  const parts = ["add", "edit", "delete"];
  for (const [tab, { area, ...names }] of Object.entries(tabs))
    for (const given of ["view", ...parts]) {
      staffAreas = given === "view" ? [area] : [area, area + "_" + given];
      await open(tab);
      if (tab === "appointments") await view(unpaid);
      assert.deepEqual(
        await page.locator(".shell > aside nav a:not(.out)").allInnerTexts(),
        [await page.locator("header h1").innerText(), "Settings & Permissions"],
      );
      for (const part of parts)
        for (const name of names[part]) {
          const found = await page
            .getByRole("button", { name, exact: true, includeHidden: true })
            .count();
          assert.equal(found > 0, part === given, `${tab} ${given}: ${name}`);
        }
      if (process.env.ADMIN_QA && given === "view")
        await page.screenshot({ path: `.next/qa-staff-${tab}.png` });
    }
  // The tabs a login was not given do not open from their address either.
  staffAreas = ["services"];
  for (const tab of ["dashboard", "customers", "staff", "expenses"]) {
    await page.goto(url + "?tab=" + tab);
    await page.getByRole("heading", { name: "Services & Packages" }).waitFor();
  }
  const areaOf = {
    visit: "visits",
    customer: "customers",
    service: "services",
    staff: "staff",
    expense: "expenses",
    expense_name: "expenses",
    group: "expenses",
    review: "website",
    announcement: "website",
    contact: "website",
  };
  const everyPart = Object.values(tabs).flatMap(({ area }) => [
    area,
    ...parts.map((part) => area + "_" + part),
  ]);
  const needed = (name) => {
    const [kind, action] = name.split(" ");
    return areaOf[kind] ? areaOf[kind] + "_" + action : null;
  };
  // The run above has to have sent one of each, or this proves nothing.
  const missing = new Set(everyPart.filter((right) => right.includes("_")));
  for (const name of ownerSent.keys()) missing.delete(needed(name));
  assert.deepEqual([...missing], [], "never sent by the owner");
  assert(ownerSent.has("payment edit") && ownerSent.has("payment delete"));
  const writesBefore = JSON.stringify([...postCounts]);
  for (const [name, asked] of ownerSent) {
    // Everything there is to give, short of the one this needs.
    staffAreas = everyPart.filter((right) => right !== needed(name));
    const { cookie: _, ...sent } = asked.headers();
    const answer = await page.request.post(asked.url(), {
      headers: sent,
      data: asked.postDataBuffer(),
    });
    assert.match(
      await answer.text(),
      /Access unavailable|Sign in again to manage/,
      name + " was not refused",
    );
  }
  assert.equal(JSON.stringify([...postCounts]), writesBefore);
  staffAreas = ["visits", "visits_delete"];
  // A visit with a payment is the admin's to delete. The answer is the same
  // whatever is on the visit, so it gives no extra charge away.
  await open("appointments");
  const paidRow = page.locator("tr.visit").filter({ hasText: "Cash" }).first();
  const held = appointments.length;
  await view(paidRow);
  await inside(paidRow, "Delete appointment").click();
  assert.equal(await form.getByText(/extra charge/i).count(), 0);
  await inside(form, "Delete appointment").click();
  await form.getByText(/linked records.*ask your admin/).waitFor();
  assert.equal(await form.getByText(/extra charge|payment/i).count(), 0);
  await inside(form, "Cancel").click();
  await closeView(paidRow);
  assert.equal(appointments.length, held);
  await view(unpaid);
  const kept = appointments.length;
  await inside(unpaid, "Delete appointment").click();
  await burst("delete_panel_record");
  await unpaid.waitFor({ state: "hidden" });
  assert.equal(appointments.length, kept - 1);
  restricted = false;
  // The owner makes the login here, email, password and all, and sees the
  // password once. Visit Plus is off to begin with, needs Appointments, and is
  // said in plain words without the keys.
  await open("settings");
  const member = page.locator(".entry").filter({ hasText: "Desk Staff" });
  await inside(member, "Permissions").click();
  const box = (name) => popup.getByRole("checkbox", { name, exact: true });
  const ticked = () =>
    popup
      .locator("[name=grant]:checked")
      .evaluateAll((all) => all.map((el) => el.value));
  assert.equal(await popup.locator("[name=grant]").count(), 29);
  assert.deepEqual(await ticked(), []);
  await box("Appointments · Edit").check();
  assert.deepEqual(await ticked(), ["visits", "visits_edit"]);
  await box("Appointments · Delete").check();
  await box("Appointments · View").uncheck();
  assert.deepEqual(await ticked(), []);
  await box("Visit Plus · Add").check();
  assert.deepEqual(await ticked(), ["visits", "charges", "charges_add"]);
  await box("Visit Plus · View").uncheck();
  assert.deepEqual(await ticked(), ["visits"]);
  await box("Visit Plus · Delete").check();
  await box("Appointments · View").uncheck();
  assert.deepEqual(await ticked(), []);
  assert.deepEqual(
    await popup.locator(".grantTable tbody th").allInnerTexts(),
    [
      ...["Dashboard", "Appointments", "Customers", "Services & packages"],
      ...["Staff", "Expenses", "Visit Plus", "Website"],
    ],
  );
  await box("Dashboard · View").check();
  await box("Appointments · Add").check();
  await box("Expenses · Delete").check();
  assert.match(
    await popup.innerText(),
    /Visit Plus means the extra charges on visits/,
  );
  assert.doesNotMatch(await popup.innerText(), /supabase/i);
  for (const key of [buttonsKey, summaryKey])
    assert(!(await popup.innerText()).includes(key.slice(1)));
  const secretBox = popup.getByLabel("Password", { exact: false });
  await inside(popup, "Create login").click();
  assert.equal(staffSecrets.length, 0, "a new login needs a password");
  await inside(popup, "Generate password").click();
  const generated = await secretBox.inputValue();
  assert.match(generated, /^(?:[a-zA-Z2-9]{4}-){3}[a-zA-Z2-9]{4}$/);
  if (process.env.ADMIN_QA) {
    await page.screenshot({ path: ".next/qa-permissions.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: ".next/qa-permissions-mobile.png" });
    await box("Website · Delete").scrollIntoViewIfNeeded();
    await page.screenshot({ path: ".next/qa-permissions-mobile-end.png" });
    await page.setViewportSize({ width: 1360, height: 820 });
  }
  await inside(popup, "Create login").click();
  await popup.getByText(generated, { exact: true }).waitFor();
  await popup.getByText("desk@example.test", { exact: true }).waitFor();
  if (process.env.ADMIN_QA)
    await page.screenshot({ path: ".next/qa-login-made.png" });
  const desk = records.staff.at(-1);
  assert.deepEqual(desk.permissions.slice().sort(), [
    "dashboard",
    "expenses",
    "expenses_delete",
    "visits",
    "visits_add",
  ]);
  assert(desk.enabled && desk.login_email === "desk@example.test");
  await inside(popup, "Done").click();
  await page.getByText(generated).waitFor({ state: "detached" });
  // Afterwards the password is not to be seen, only replaced or left alone.
  await inside(member, "Permissions").click();
  assert.equal(await secretBox.inputValue(), "");
  assert.equal((await ticked()).length, 5);
  assert(!(await page.content()).includes(generated));
  await inside(popup, "Save permissions").click();
  await popup.waitFor({ state: "hidden" });
  await inside(member, "Permissions").click();
  await secretBox.fill("  another password ");
  await inside(popup, "Save permissions").click();
  await popup.getByText("another password", { exact: true }).waitFor();
  await inside(popup, "Done").click();
  assert.deepEqual(staffSecrets, [generated, null, "another password"]);
  if (process.env.ADMIN_QA) {
    await open("appointments");
    await page.screenshot({ path: ".next/qa-desktop.png" });
    await open("dashboard");
    await page.screenshot({ path: ".next/qa-dashboard.png" });
  }
  await open("settings");
  const change = async (current, password, confirm = password) => {
    await page.getByLabel("Current password").fill(current);
    await page.locator("input[name=password]").fill(password);
    await page.getByLabel("Confirm new password").fill(confirm);
    await button("Save new password").click();
  };
  const previous = ownerPassword;
  const next = "new-fixture-password";
  await change(previous, next, "different-value");
  await page.getByText(/Choose a different password/).waitFor();
  await change("wrong", next);
  await page.getByText(/current password was incorrect/).waitFor();
  assert.equal(ownerPassword, previous);
  await change(previous, next);
  await page.getByText(/Password updated/).waitFor();
  assert(signedOutAll && devices.size === 0 && ownerPassword === next);
  await go(page, previous);
  await denied();
  await go(page, next);
  await page.getByRole("heading", { name: "Dashboard" }).waitFor();
  await button("Sign out").click();
  await button("Sign in").waitFor();
  assert.equal(devices.size, 0);
  assert.equal(unexpectedEmails, 0);
  assert.equal(
    (await page.context().cookies()).some((c) => c.name === "__Host-bls"),
    false,
  );
  console.log(
    "Passed owner password login, session revocation, website confirmation, manual booking, payment methods, revisit, expenses, staff access, service and website changes, extra charges for the owner and whoever has Visit Plus, password change and logout.",
  );
} finally {
  await browser?.close();
  app?.kill();
  api.close();
}
