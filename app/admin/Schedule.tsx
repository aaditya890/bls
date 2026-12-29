import { hasVisitDetails } from "./visitDetails";
import { access, allowed, workspace } from "./owner";
import { sessionOptions } from "./options";
import {
  AppointmentForm,
  CollectPayment,
  SplitFields,
  ContactFields,
  VisitEditor,
  VisitFields,
  TherapistField,
  type Options,
} from "./AppointmentForm";
import { Edit, Modal } from "./Controls";
import { Allow, DeleteRecord, Empty, Failed, Pager } from "./Shared";
import { DirectoryToolbar } from "./DirectoryToolbar";
import {
  ExtraCharges,
  ExtraChargeButton,
  type ChargeRights,
} from "./ExtraCharges";
import {
  href,
  day,
  localDay,
  localTime,
  displayTime,
  methods,
  labels,
  rupees,
  recordCode,
  searchTerm,
  uuid,
  type Guest,
  type Query,
  type Therapist,
} from "./model";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { HourglassMediumIcon } from "@phosphor-icons/react/dist/ssr/HourglassMedium";
import { PhoneIcon } from "@phosphor-icons/react/dist/ssr/Phone";
import { ClockCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ClockCounterClockwise";
import { CalendarCheckIcon } from "@phosphor-icons/react/dist/ssr/CalendarCheck";
import { CurrencyInrIcon } from "@phosphor-icons/react/dist/ssr/CurrencyInr";
import { WalletIcon } from "@phosphor-icons/react/dist/ssr/Wallet";
import { CoinsIcon } from "@phosphor-icons/react/dist/ssr/Coins";

import { windowFor, size } from "./paging";
import {
  ActivityChart,
  MoneyChart,
  PaymentShare,
  TopServices,
  type MoneyDay,
  type ServiceShare,
  type PaymentMix,
} from "./Charts";
import { PanelLink } from "./Navigation";
import { loadTherapists } from "./actions";
type Row = {
  code?: number;
  room_no?: string | null;
  therapist_name?: string | null;
  treatment_minutes?: number | null;
  id: string;
  revision: string | null;
  customer_id: string | null;
  staff_id: string | null;
  created_at: string;
  source: string;
  service_title: string | null;
  service_slug: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  starts_at: string;
  ends_at: string | null;
  status: string;
  amount_paise: number | null;
  customers: { code?: number; name: string; phone: string | null } | null;
  services: { title: string } | null;
  payments: { id: string; amount_paise: number; method: string }[];
};
// Typed into the appointments search box. They only keep the screen tidy. What
// protects an extra charge is the login: the owner's, or one that was given
// Visit Plus. The server and the database both ask for it.
const extraKeys = { buttons: "/@9085", summary: "/@7890" };
const columns =
  "id,revision,created_at,source,customer_id,staff_id,service_title,service_slug,guest_name,guest_phone,starts_at,status,amount_paise,ends_at,customers(name,phone),services(title),payments(id,amount_paise,method)";
const phoneOf = (r: Row) => r.guest_phone ?? r.customers?.phone ?? "";
function bounds() {
  const start = new Date(localDay() + "T00:00:00+05:30");
  return [
    start.toISOString(),
    new Date(start.getTime() + 86400000).toISOString(),
  ];
}
type Choices = Options & { canEdit: boolean; charges: ChargeRights | null };
async function choices(): Promise<Choices> {
  const [options, team, person] = await Promise.all([
    sessionOptions(),
    loadTherapists(0),
    access(),
  ]);
  return {
    today: localDay(),
    details: await hasVisitDetails(),
    admin: person?.role === "admin",
    canEdit: !!person && allowed(person, "visits_edit"),
    charges:
      person && allowed(person, "charges")
        ? {
            add: allowed(person, "charges_add"),
            edit: allowed(person, "charges_edit"),
            remove: allowed(person, "charges_delete"),
          }
        : null,
    options,
    staff: team.slice(0, size),
    hasMoreStaff: team.length > size,
  };
}
async function PaymentActions({
  row,
  payment: p,
}: {
  row: Row;
  payment: Row["payments"][number];
}) {
  if ((await access())?.role !== "admin") return null;
  const detail =
    (row.guest_name ?? row.customers?.name ?? "Guest") +
    " · " +
    rupees(p.amount_paise) +
    " · " +
    labels[p.method];
  return (
    <>
      <Modal
        label="Edit payment"
        title="Edit payment method"
        action="editPayment"
      >
        <Edit
          kind="payment"
          id={p.id}
          submit="Save payment"
          notice="Payment method updated"
        >
          <input type="hidden" name="visit" value={row.id} />
          <input type="hidden" name="previous" value={p.method} />
          <p>
            {detail} · {day(row.starts_at, true)}
          </p>
          <label>
            Payment method
            <select name="paid_by" defaultValue={p.method}>
              {methods.map((m) => (
                <option key={m} value={m}>
                  {labels[m]}
                </option>
              ))}
            </select>
          </label>
        </Edit>
      </Modal>
      <DeleteRecord
        kind="payment"
        id={p.id}
        visit={row.id}
        expected={p.method}
        detail={detail}
        note={
          day(row.starts_at, true) +
          " · Only remove an incorrect payment entry. This changes the recorded balance and does not refund the guest."
        }
      />
    </>
  );
}

function Price({
  row,
  admin,
  canEdit,
  paid,
}: {
  row: Row;
  admin: boolean;
  canEdit: boolean;
  paid: number;
}) {
  if (row.amount_paise == null) return <strong>Not set</strong>;
  const due = Math.max(0, row.amount_paise - paid);
  const payable = ["booked", "completed", "in_progress"].includes(row.status);
  const collectible = canEdit && due > 0 && payable;
  const correctable = admin && payable && paid >= 2 && row.payments.length <= 2;
  const cash = row.payments.find((p) => p.method === "cash")?.amount_paise;
  const upi = row.payments.find((p) => p.method === "upi")?.amount_paise;
  const split = cash && upi ? { cash, upi } : undefined;
  return (
    <div className="pay">
      {row.amount_paise === 0 && <small>No charge</small>}
      {due > 0 && <small>{rupees(due)} due</small>}
      {row.payments.map((p) => (
        <div className="paymentLine" key={p.id}>
          <small>
            {due || row.payments.length > 1
              ? rupees(p.amount_paise) + " paid"
              : "Paid"}{" "}
            · {labels[p.method]}
          </small>
          <PaymentActions row={row} payment={p} />
        </div>
      ))}
      {correctable && (
        <Modal
          label={split ? "Edit Cash + UPI" : "Cash + UPI"}
          title="Cash + UPI"
        >
          <Edit
            kind="visit"
            id={row.id}
            submit="Save split"
            notice="Payment split updated"
          >
            <input type="hidden" name="operation" value="pay" />
            <input type="hidden" name="status" value={row.status} />
            <input type="hidden" name="paid_by" value="split" />
            <input
              type="hidden"
              name="receipts"
              value={JSON.stringify(row.payments)}
            />
            <div className="bar selection">
              <span>{row.guest_name ?? row.customers?.name}</span>
              <strong>{rupees(paid)} paid</strong>
            </div>
            <SplitFields total={paid} initial={split} />
          </Edit>
        </Modal>
      )}
      {collectible && (
        <Modal label="Record payment" title="Record payment">
          <Edit
            kind="visit"
            id={row.id}
            submit="Record payment"
            notice="Payment recorded"
          >
            <input type="hidden" name="operation" value="pay" />
            <input type="hidden" name="status" value={row.status} />
            <p>
              {row.guest_name ?? row.customers?.name} ·{" "}
              {day(row.starts_at, true)}
            </p>
            <div className="bar selection">
              <span>Amount due</span>
              <strong>{rupees(due)}</strong>
            </div>
            <CollectPayment due={due} />
          </Edit>
        </Modal>
      )}
    </div>
  );
}
function Visit({
  row: r,
  options,
  history = false,
}: {
  row: Row;
  options: Choices;
  history?: boolean;
}) {
  const name = r.guest_name ?? r.customers?.name ?? "Guest",
    phone = phoneOf(r);
  const booked = r.status === "booked",
    pending = r.status === "pending";
  const { canEdit } = options;
  const therapist = options.staff.find((t) => t.id === r.staff_id);
  const start = new Date(r.starts_at);
  const service =
    r.service_title ?? r.services?.title ?? r.service_slug ?? "No preference";
  const duration =
    r.treatment_minutes ??
    (r.ends_at
      ? Math.round((Date.parse(r.ends_at) - start.getTime()) / 60000)
      : null);
  const title = service + (duration ? " · " + duration + " min" : "");
  const totals = new Map<string, number>();
  for (const p of r.payments)
    totals.set(p.method, (totals.get(p.method) ?? 0) + p.amount_paise);
  const payType =
    methods
      .filter((m) => totals.has(m))
      .map((m) => labels[m])
      .join(" + ") ||
    (r.amount_paise === 0
      ? "No charge"
      : r.amount_paise == null
        ? "—"
        : "Unpaid");
  const paid = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const change = (op: string, label: string, fields?: React.ReactNode) => (
    <Modal label={label} title={label + " · " + name}>
      <Edit
        kind="visit"
        id={r.id}
        submit={op === "move" || op === "assign" ? "Save changes" : label}
        notice={
          op === "cancelled" ? "Appointment cancelled" : "Appointment updated"
        }
      >
        <input type="hidden" name="operation" value={op} />
        <input type="hidden" name="status" value={r.status} />
        <p>
          {service} · {day(r.starts_at, true)} IST
        </p>
        {fields}
        {op === "cancelled" && r.payments.length > 0 && (
          <p role="alert">
            This visit has a recorded payment. Cancelling preserves it and does
            not issue a refund.
          </p>
        )}
      </Edit>
    </Modal>
  );
  const code = recordCode("APT", r.code);
  const status = (
    <span className={"tag " + r.status}>
      {r.status === "no_show" ? "Missed visit" : r.status.replaceAll("_", " ")}
    </span>
  );
  const timeIn = <time dateTime={r.starts_at}>{displayTime(r.starts_at)}</time>;
  const timeOut = r.ends_at ? (
    <time dateTime={r.ends_at}>{displayTime(r.ends_at)}</time>
  ) : (
    "—"
  );
  const amount = r.amount_paise != null ? rupees(r.amount_paise) : "—";
  return (
    <tr className="visit">
      <th scope="row" className="visitName">
        <strong>{name}</strong>
        {code && <small className="recordCode">{code}</small>}
      </th>
      <td className="visitPhone">{phone || "—"}</td>
      <td className="visitDate">{day(r.starts_at)}</td>
      <td className="visitIn" data-label="In">
        {timeIn}
      </td>
      <td className="visitOut" data-label="Out">
        {timeOut}
      </td>
      <td className="visitRoom" data-label="Room">
        {r.room_no ? (
          <span className="roomTag">{r.room_no}</span>
        ) : (
          <span className="noValue">—</span>
        )}
      </td>
      <td className="payType" data-label="Pay type">
        <span className={"payTag" + (paid > 0 ? "" : " idle")}>{payType}</span>
      </td>
      {["cash", "upi"].map((m) => (
        <td
          key={m}
          data-label={labels[m]}
          className={"moneyCell " + m + (totals.has(m) ? "" : " noValue")}
        >
          {totals.has(m) ? rupees(totals.get(m)!) : "—"}
        </td>
      ))}
      <td className="rowPrice moneyCell" data-label="Amount">
        <strong>{amount}</strong>
      </td>
      <td className="visitStatus">{status}</td>
      <td className="visitView">
        <Modal
          action="view"
          label={"View appointment for " + name + (code ? " · " + code : "")}
          title={code || "Appointment details"}
        >
          <div className="recordBody visitDetails">
            <div className="visitIdentity">
              <div>
                <strong>{name}</strong>
                <small>{phone || "No number"}</small>
              </div>
              {status}
            </div>
            <div className="visitFacts">
              <div>
                <span className="factLabel">Date</span>
                <strong>{day(r.starts_at)}</strong>
              </div>
              <div>
                <span className="factLabel">In</span>
                <strong>{timeIn}</strong>
              </div>
              <div>
                <span className="factLabel">Out</span>
                <strong>{timeOut}</strong>
              </div>
              <div>
                <span className="factLabel">Room</span>
                <strong>{r.room_no || "Unassigned"}</strong>
              </div>
              <div className="treatmentFact">
                <span className="factLabel">Treatment</span>
                <strong>{title}</strong>
              </div>
              <div className="therapistFact">
                <span className="factLabel">Therapist</span>
                <strong>
                  {r.staff_id
                    ? (therapist?.name ?? "Former staff")
                    : r.therapist_name || "Unassigned"}
                </strong>
              </div>
              <div className="sourceFact">
                <span className="factLabel">Source</span>
                <strong>
                  {r.source === "website" ? "User created" : "Admin created"}
                </strong>
              </div>
            </div>
            <div className="visitPayment">
              <div>
                <span className="factLabel">Amount</span>
                <strong>{amount}</strong>
              </div>
              <div className="paymentFact">
                <span className="factLabel">Payment</span>
                <Price
                  row={r}
                  admin={options.admin}
                  canEdit={canEdit}
                  paid={paid}
                />
              </div>
            </div>
            <div className="actions">
              {pending && canEdit && (
                <Modal
                  label="Review and confirm"
                  title={"Confirm · " + name}
                  primary
                >
                  <p>
                    {phone} · {service}
                  </p>
                  <AppointmentForm
                    {...options}
                    pendingId={r.id}
                    phone={phone}
                    preferredSession={
                      options.options.find((x) =>
                        x.key.startsWith(r.service_slug + "/"),
                      )?.key
                    }
                    date={localDay(start)}
                    time={localTime(r.starts_at)}
                  />
                </Modal>
              )}
              {(booked || pending) &&
                canEdit &&
                change(
                  "move",
                  "Reschedule",
                  <VisitFields
                    today={options.today}
                    date={localDay(start)}
                    time={localTime(r.starts_at)}
                  />,
                )}
              {booked &&
                canEdit &&
                !r.therapist_name &&
                !!options.staff.length &&
                change(
                  "assign",
                  "Assign therapist",
                  <TherapistField
                    staff={options.staff}
                    more={options.hasMoreStaff}
                    initial={r.staff_id ?? undefined}
                  />,
                )}
              {(booked || pending) &&
                canEdit &&
                change("cancelled", "Cancel appointment")}
              <div className="recordActions">
                {r.customer_id && !history && (
                  <Allow to="customers">
                    <PanelLink
                      className="quickLink"
                      href={href("customers", { customer: r.customer_id })}
                    >
                      <ClockCounterClockwiseIcon size={16} aria-hidden />
                      History {r.customers?.code && "#" + r.customers.code}
                    </PanelLink>
                  </Allow>
                )}
                {phone && (
                  <a
                    className="quickLink"
                    href={"tel:" + (phone.startsWith("+") ? "" : "+91") + phone}
                  >
                    <PhoneIcon size={16} aria-hidden />
                    Call
                  </a>
                )}
                {canEdit && (
                  <VisitEditor
                    id={r.id}
                    revision={r.revision}
                    name={name}
                    phone={phone}
                    linked={!!r.customer_id}
                    current={
                      title +
                      (r.amount_paise != null
                        ? " · " + rupees(r.amount_paise)
                        : "")
                    }
                    date={localDay(start)}
                    time={localTime(r.starts_at)}
                    movable={booked || pending}
                    outTime={r.ends_at ? localTime(r.ends_at) : undefined}
                    amount={r.amount_paise}
                    room={r.room_no}
                    receipt={
                      r.payments.length === 1 &&
                      r.payments[0].amount_paise === r.amount_paise
                        ? r.payments[0].id
                        : undefined
                    }
                    staffId={r.staff_id}
                    choices={options}
                  />
                )}
                <DeleteRecord
                  kind="visit"
                  id={r.id}
                  expected={r.revision ?? ""}
                  detail={name + " · " + day(r.starts_at, true) + " IST"}
                  note={
                    service +
                    " · " +
                    (r.status === "completed"
                      ? "Deleting this visit reduces the completed visit count."
                      : "Cancel instead if you want to keep this in the history.")
                  }
                  also={
                    options.admin
                      ? (paid > 0
                          ? "The " + rupees(paid) + " paid and any"
                          : "Any") +
                        " extra charges on it are deleted too, and come off your totals."
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        </Modal>
        {options.charges && !history && (
          <ExtraChargeButton
            visit={r.id}
            name={name}
            code={code}
            detail={title + " · " + day(r.starts_at, true)}
            amount={r.amount_paise}
          />
        )}
      </td>
    </tr>
  );
}

function CustomerActions({
  guest: g,
  history = false,
}: {
  guest: Pick<Guest, "id" | "name" | "phone">;
  history?: boolean;
}) {
  return (
    <div className="recordActions">
      <Allow to="customers_edit">
        <Modal label="Edit customer" title="Edit customer" action="edit">
          <Edit
            kind="customer"
            id={g.id}
            submit="Save customer"
            notice="Customer updated"
          >
            <input type="hidden" name="old_name" value={g.name} />
            <input type="hidden" name="old_phone" value={g.phone ?? ""} />
            <ContactFields name={g.name} phone={g.phone} />
          </Edit>
        </Modal>
      </Allow>
      <DeleteRecord
        kind="customer"
        id={g.id}
        expected={g.name + "/" + (g.phone ?? "")}
        detail={g.name + (g.phone ? " · " + g.phone : "")}
        note="Only profiles with no appointments can be deleted. Visit history is protected."
        back={history ? href("customers") : undefined}
      />
    </div>
  );
}
export async function Schedule({ query }: { query: Query }) {
  const history =
    query.tab === "customers" && query.customer && uuid.test(query.customer)
      ? query.customer
      : null;
  const db = await workspace(history ? "customers" : "visits");
  if (!db) return <Failed />;
  const filters = [
    "all",
    "today",
    "pending",
    "booked",
    "completed",
    "cancelled",
    ...(query.filter === "completed today" ? ["completed today"] : []),
  ];
  const filter =
    !history && filters.includes(query.filter ?? "") ? query.filter! : "all";
  const details = await hasVisitDetails();
  const fields = details
    ? "code,room_no,therapist_name,treatment_minutes," +
      columns.replace("customers(name", "customers(code,name")
    : columns;
  let request = db.from("appointments").select(fields);
  if (history) request = request.eq("customer_id", history);
  else {
    if (filter === "today" || filter === "completed today") {
      const [lo, hi] = bounds();
      request = request.gte("starts_at", lo).lt("starts_at", hi);
      request =
        filter === "today"
          ? request.not("status", "in", "(cancelled,no_show)")
          : request.eq("status", "completed");
    } else if (filter !== "all") request = request.eq("status", filter);
    const term = searchTerm(query.q ?? "")
      .replace(/[^\p{L}\p{N}\p{M} '-]/gu, "")
      .trim();
    const code = details && /^(?:apt-?)?(\d{1,15})$/i.exec(term);
    if (term)
      request = request.or(
        "guest_name.ilike.*" +
          term +
          "*,guest_phone.ilike.*" +
          term +
          "*" +
          (code ? ",code.eq." + Number(code[1]) : ""),
      );
  }
  const field =
    history || filter === "today" || filter === "completed today"
      ? "starts_at"
      : "created_at";
  const view = windowFor(query, field, filter === "today");
  if (view.edge && view.condition) {
    // Give the planner a simple range condition as well as the tie-break.
    request = request
      .filter(field, view.ascending ? "gte" : "lte", view.edge.time)
      .or(view.condition);
  }
  const [list, options, person, count] = await Promise.all([
    request
      .order(field, { ascending: view.ascending })
      .order("id", { ascending: view.ascending })
      .limit(view.limit),
    choices(),
    history
      ? db
          .from("customers")
          .select(details ? "id,name,phone,code" : "id,name,phone")
          .eq("id", history)
          .single()
      : null,
    history
      ? db
          .from("appointments")
          .select("id", { count: "exact", head: true })
          .eq("customer_id", history)
          .eq("status", "completed")
      : null,
  ]);
  if (list.error || person?.error || count?.error) return <Failed />;
  const { rows, pager } = view.slice(
    list.data as unknown as Row[],
    (r) => r[field],
  );
  // If a booking belongs to someone beyond the first directory page,
  // request only the assigned names needed for these visible visits.
  if (options.hasMoreStaff) {
    const assigned = new Set(
      rows.map((r) => r.staff_id).filter((id): id is string => !!id),
    );
    for (const t of options.staff) assigned.delete(t.id);
    if (assigned.size) {
      const extra = await db
        .rpc("staff_directory")
        .in("id", Array.from(assigned))
        .limit(size);
      if (extra.error) return <Failed />;
      options.staff = options.staff.concat(extra.data as Therapist[]);
    }
  }
  const guest = person?.data
    ? ({
        ...(person.data as unknown as Guest),
        visits: count?.count ?? 0,
        last_visit: null,
      } as Guest)
    : undefined;
  const addVisit = (
    <Allow to={guest ? "customers_add" : "visits_add"}>
      <Modal
        primary
        label={guest ? "Add revisit" : "Add appointment"}
        shortLabel={guest ? undefined : "+ Add"}
      >
        <AppointmentForm
          {...options}
          guest={guest}
          completed={!!guest}
          goToList={!history && (filter !== "all" || !!view.edge || !!query.q)}
        />
      </Modal>
    </Allow>
  );
  const page = (
    <>
      {guest ? (
        <div className="bar">
          <div>
            <PanelLink className="textLink" href={href("customers")}>
              ← All customers
            </PanelLink>
            <h2>
              {guest.name}{" "}
              {guest.code && <span className="recordCode">#{guest.code}</span>}
            </h2>
            <p className="muted">
              {guest.phone ?? "No number"} · {guest.visits} completed{" "}
              {+guest.visits === 1 ? "visit" : "visits"}
            </p>
          </div>
          <div className="actions">
            <CustomerActions guest={guest} history />
            {addVisit}
          </div>
        </div>
      ) : (
        <DirectoryToolbar
          tab="appointments"
          q={query.q}
          filter={filter}
          filters={filters}
          phones={rows.map(phoneOf).filter(Boolean)}
        >
          {addVisit}
        </DirectoryToolbar>
      )}
      <section className="panel visitsPanel">
        <div className="panelTitle">
          <h2>
            {history
              ? "Visit history"
              : query.q
                ? "Search results"
                : filter === "today"
                  ? "Today’s visits"
                  : filter === "completed today"
                    ? "Completed today"
                    : filter[0].toUpperCase() + filter.slice(1) + " visits"}
          </h2>
        </div>
        {rows.length === 0 ? (
          <Empty>
            {filter === "pending"
              ? "No pending requests on this page."
              : "No visits found."}
          </Empty>
        ) : (
          <table
            className="visitTable"
            aria-label={history ? "Visit history" : "Appointments"}
          >
            <thead>
              <tr className="visitHead">
                <th scope="col">Name</th>
                <th scope="col" className="visitPhone">
                  Number
                </th>
                <th scope="col" className="visitDate">
                  Date
                </th>
                <th scope="col" className="visitIn">
                  In
                </th>
                <th scope="col" className="visitOut">
                  Out
                </th>
                <th scope="col" className="visitRoom">
                  Room
                </th>
                <th scope="col" className="payType">
                  Pay type
                </th>
                <th scope="col" className="moneyCell cash">
                  Cash
                </th>
                <th scope="col" className="moneyCell upi">
                  UPI
                </th>
                <th scope="col" className="moneyCell rowPrice">
                  Amount
                </th>
                <th scope="col" className="visitStatus">
                  Status
                </th>
                <th scope="col" className="visitView">
                  View
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Visit
                  row={r}
                  options={options}
                  key={r.id}
                  history={!!history}
                />
              ))}
            </tbody>
          </table>
        )}
        <Pager query={query} cursor={pager} records={rows.length} />
      </section>
    </>
  );
  if (!options.charges || history) return page;
  return (
    <ExtraCharges
      keys={extraKeys}
      visits={rows.map((r) => r.id)}
      can={options.charges}
    >
      {page}
    </ExtraCharges>
  );
}

export async function Customers({ query }: { query: Query }) {
  if (query.customer && uuid.test(query.customer))
    return <Schedule query={query} />;
  const db = await workspace("customers");
  if (!db) return <Failed />;
  const view = windowFor(query, "created_at");
  const [result, options] = await Promise.all([
    db.rpc((await hasVisitDetails()) ? "panel_customers" : "customer_page", {
      term: searchTerm(query.q ?? ""),
      edge_at: view.edge?.time ?? null,
      edge_id: view.edge?.id ?? null,
      backwards: view.backwards,
      take_rows: view.limit,
    }),
    choices(),
  ]);
  if (result.error) return <Failed />;
  const { rows, pager } = view.slice(
    result.data as (Guest & { created_at: string })[],
    (g) => g.created_at,
  );
  return (
    <>
      <DirectoryToolbar tab="customers" q={query.q}>
        <Allow to="customers_add">
          <Modal primary label="Add customer & visit" shortLabel="+ Add">
            <AppointmentForm {...options} completed />
          </Modal>
        </Allow>
      </DirectoryToolbar>
      <section className="panel">
        <div className="panelTitle">
          <h2>Guest directory</h2>
        </div>
        {rows.length > 0 && (
          <div className="listHead guestHead" aria-hidden="true">
            <span>Customer</span>
            <span>Phone</span>
            <span>Visits</span>
            <span>Customer since</span>
            <span>Last visit</span>
          </div>
        )}
        {rows.map((g) => (
          <details className="recordFold customerFold" key={g.id}>
            <summary>
              <span className="guest">
                <strong>{g.name}</strong>
                {g.code && <span className="recordCode">#{g.code}</span>}
              </span>
              <span className="guestPhone">{g.phone ?? "—"}</span>
              <span className="visitCount">
                {g.visits} {+g.visits === 1 ? "visit" : "visits"}
              </span>
              <span className="since">
                {g.created_at ? day(g.created_at) : "—"}
              </span>
              <span className="latest">
                {g.last_visit ? (
                  <>
                    <span>Last visit </span>
                    {day(g.last_visit)}
                  </>
                ) : (
                  "—"
                )}
              </span>
            </summary>
            <div className="recordBody">
              <div className="actions">
                {g.created_at && (
                  <small className="sinceMobile">
                    Customer since {day(g.created_at)}
                  </small>
                )}
                <PanelLink
                  className="outlineBtn"
                  href={href("customers", { customer: g.id })}
                >
                  History
                </PanelLink>
                <Allow to="customers_add">
                  <Modal label="Add revisit">
                    <AppointmentForm {...options} guest={g} completed />
                  </Modal>
                </Allow>
                <CustomerActions guest={g} />
              </div>
            </div>
          </details>
        ))}
        {!rows.length && (
          <Empty>
            {query.q
              ? "No matching customers."
              : "A customer profile is saved with the first booking."}
          </Empty>
        )}
        <Pager query={query} cursor={pager} records={rows.length} />
      </section>
    </>
  );
}

// The dashboard has room for six visits. On a fuller day it shows the ones still
// to be seen and fills up with the latest completed, so the evening's guests are
// not hidden behind the morning's.
function upNext<T extends { status: string }>(rows: T[], room = 6) {
  const open = rows.filter((r) => r.status !== "completed").slice(0, room);
  const done = rows.filter((r) => r.status === "completed");
  const shown = new Set([
    ...open,
    ...done.slice(Math.max(0, done.length - (room - open.length))),
  ]);
  return rows.filter((r) => shown.has(r));
}

export async function Dashboard({
  visits,
  expenses,
}: {
  visits: boolean;
  expenses: boolean;
}) {
  const db = await workspace("dashboard");
  if (!db) return <Failed />;
  const [lo, hi] = bounds();
  const details = await hasVisitDetails();
  const [stats, list] = await Promise.all([
    db.rpc("today_summary"),
    visits
      ? db
          .from("appointments")
          .select(
            (details ? "code," : "") +
              "id,guest_name,starts_at,status,service_title,services(title)",
          )
          .gte("starts_at", lo)
          .lt("starts_at", hi)
          .not("status", "in", "(cancelled,no_show)")
          .order("starts_at")
          .order("id")
          .limit(200)
      : null,
  ]);
  if (stats.error || list?.error) return <Failed />;
  // The charts stay out of the way until the 2026-12-24 summary ships.
  const money = stats.data.money as MoneyDay[] | undefined;
  // The last of the 14 days, so the card and the chart always agree.
  const today = money?.at(-1);
  const methods = stats.data.methods as PaymentMix | undefined;
  const services = stats.data.services as ServiceShare[] | undefined;
  const rows = upNext(
    (list?.data ?? []) as unknown as {
      id: string;
      code?: number;
      guest_name: string;
      starts_at: string;
      status: string;
      service_title: string | null;
      services: { title: string } | null;
    }[],
  );
  return (
    <>
      <div className="bar">
        <h2>At a glance</h2>
        {visits && (
          <PanelLink className="primary" href={href("appointments")}>
            Manage appointments →
          </PanelLink>
        )}
      </div>
      <div className="metrics overview">
        {visits && (
          <>
            <PanelLink href={href("appointments", { filter: "today" })}>
              <CalendarBlankIcon />
              <span>Today’s appointments</span>
              <strong>{stats.data.today}</strong>
            </PanelLink>
            <PanelLink href={href("appointments", { filter: "pending" })}>
              <HourglassMediumIcon />
              <span>Pending requests</span>
              <strong>{stats.data.pending}</strong>
            </PanelLink>
            {stats.data.completed != null && (
              <PanelLink
                href={href("appointments", { filter: "completed today" })}
              >
                <CalendarCheckIcon />
                <span>Completed today</span>
                <strong>{stats.data.completed}</strong>
              </PanelLink>
            )}
            {today && (
              <PanelLink href={href("appointments", { filter: "today" })}>
                <CurrencyInrIcon />
                <span>Today’s revenue</span>
                <strong>{rupees(Number(today.taken))}</strong>
              </PanelLink>
            )}
          </>
        )}
        {expenses && (
          <>
            <PanelLink href={href("expenses")}>
              <WalletIcon />
              <span>Today’s expenses</span>
              <strong>{rupees(Number(stats.data.expenses))}</strong>
            </PanelLink>
            {stats.data.expenses_total != null && (
              <PanelLink href={href("expenses")}>
                <CoinsIcon />
                <span>Total expenses</span>
                <strong>{rupees(Number(stats.data.expenses_total))}</strong>
              </PanelLink>
            )}
          </>
        )}
      </div>
      {visits && (
        <div className="todayLayout">
          {stats.data.week?.length === 7 && (
            <ActivityChart week={stats.data.week} />
          )}
          <section className="panel schedulePreview">
            <div className="panelTitle">
              <h2>Today’s schedule</h2>
              <PanelLink
                className="textLink"
                href={href("appointments", { filter: "today" })}
              >
                View all →
              </PanelLink>
            </div>
            {rows.length ? (
              rows.map((r) => (
                <PanelLink
                  key={r.id}
                  href={href("appointments", {
                    filter: "today",
                    q: recordCode("APT", r.code) || r.guest_name,
                  })}
                  className="entry"
                >
                  <strong>{displayTime(r.starts_at)}</strong>
                  <div className="guest">
                    <strong>
                      {r.guest_name ?? "Guest"}{" "}
                      {r.code && (
                        <span className="recordCode">
                          {recordCode("APT", r.code)}
                        </span>
                      )}
                    </strong>
                    <small>
                      {r.service_title ?? r.services?.title ?? "No preference"}
                    </small>
                  </div>
                  <span className={"tag " + r.status}>
                    {r.status.replace("_", " ")}
                  </span>
                </PanelLink>
              ))
            ) : (
              <Empty>No appointments scheduled for today.</Empty>
            )}
          </section>
        </div>
      )}
      {(visits || expenses) && money?.length === 14 && (
        <MoneyChart days={money} taken={visits} spent={expenses} />
      )}
      {visits && (methods || services) && (
        <div className="insightLayout">
          {methods && <PaymentShare mix={methods} />}
          {services && <TopServices services={services} />}
        </div>
      )}
      {!visits && !expenses && (
        <Empty>
          Open an assigned section from the menu. Your admin manages access.
        </Empty>
      )}
    </>
  );
}
