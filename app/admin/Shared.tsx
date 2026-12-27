import { href, pageNumber, recordGrant, type Query } from "./model";
import { listSize } from "./paging";
import { PanelLink } from "./Navigation";
import { access, allowed } from "./owner";
import { Edit, Modal } from "./Controls";
export function Pager({
  query,
  more,
  cursor,
  records,
}: {
  query: Query;
  more?: boolean;
  records?: number;
  cursor?: { number: number; before?: string; after?: string; reset: boolean };
}) {
  const n = cursor?.number ?? pageNumber(query);
  const prev = cursor ? !!cursor.before : n > 1;
  const next = cursor ? !!cursor.after : more;
  if (!prev && !next && !cursor?.reset && !records) return null;
  const page = (i: number) =>
    href(query.tab ?? "appointments", {
      filter: query.filter,
      q: query.q,
      customer: query.customer,
      group: query.group,
      groups: query.groups,
      names: query.names,
      devices: query.devices,
      page: String(i),
      before: i < n ? cursor?.before : undefined,
      after: i > n ? cursor?.after : undefined,
    });
  const start = (n - 1) * listSize;
  return (
    <nav aria-label="Pagination" className="bar pager">
      {cursor?.reset ? (
        <PanelLink href={page(1)}>Back to first page</PanelLink>
      ) : (
        <>
          {!!records && (
            <small>
              {records === 1 && n === 1 ? (
                "1 record"
              ) : (
                <>
                  {start + 1}–{start + records}
                </>
              )}{" "}
              · {listSize} per page
            </small>
          )}
          <div className="pageSteps">
            {prev ? (
              <PanelLink href={page(Math.max(1, n - 1))}>← Previous</PanelLink>
            ) : (
              <span aria-disabled="true">← Previous</span>
            )}
            <span aria-current="page">Page {n}</span>
            {next ? (
              <PanelLink href={page(n + 1)}>Next →</PanelLink>
            ) : (
              <span aria-disabled="true">Next →</span>
            )}
          </div>
        </>
      )}
    </nav>
  );
}
export const Failed = () => (
  <p role="alert">Could not load this section. Refresh or check your access.</p>
);
// Shows its children only to a login that may do what they are for. The save
// behind them asks again.
export async function Allow({
  to,
  children,
}: {
  to: string;
  children: React.ReactNode;
}) {
  const person = await access();
  return person && allowed(person, to) ? children : null;
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="empty" role="status">
      {children}
    </p>
  );
}
export function Money({
  name,
  label,
  value,
  required = false,
  decimal = false,
}: {
  name: string;
  label: string;
  value?: number | null;
  required?: boolean;
  decimal?: boolean;
}) {
  return (
    <label>
      {label} (₹)
      <input
        name={name}
        type="number"
        step={decimal ? "0.01" : "1"}
        min={name === "amount" ? 0.01 : 0}
        max={decimal ? 999999999 : 9999999}
        required={required}
        defaultValue={value ?? ""}
      />
    </label>
  );
}
export function Toggle({
  name,
  label,
  on,
}: {
  name: string;
  label: string;
  on?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={on} />
      {label}
    </label>
  );
}

const recordLabels = {
  visit: "appointment",
  customer: "customer",
  service: "service",
  staff: "staff profile",
  group: "expense group",
  expense_name: "expense name",
  expense: "expense",
  review: "review",
  payment: "payment",
  announcement: "announcement",
};

export async function DeleteRecord({
  kind,
  id,
  expected,
  detail,
  note,
  also,
  back,
  visit,
}: {
  kind: keyof typeof recordLabels;
  id?: string;
  expected: string;
  detail: string;
  note?: string;
  // What else goes with the record.
  also?: string;
  back?: string;
  visit?: string;
}) {
  const person = await access();
  if (!person || !allowed(person, recordGrant(kind, "delete") ?? "admin"))
    return null;
  const item = recordLabels[kind],
    label = "Delete " + item;
  return (
    <Modal
      label={label}
      title={label + "?"}
      action={kind === "payment" ? "deletePayment" : "delete"}
    >
      <Edit
        kind={kind}
        id={id}
        submit={label}
        destructive
        notice={item[0].toUpperCase() + item.slice(1) + " deleted"}
        back={back}
      >
        <input type="hidden" name="expected" value={expected} />
        {kind === "payment" && (
          <>
            <input type="hidden" name="visit" value={visit} />
            <input type="hidden" name="previous" value={expected} />
          </>
        )}
        <div className="selection">
          <strong>{detail}</strong>
          {note && <p>{note}</p>}
        </div>
        <p>This permanently removes the {item}. You can’t undo this.</p>
        {also && <p>{also}</p>}
      </Edit>
    </Modal>
  );
}
