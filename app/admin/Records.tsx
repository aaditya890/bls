import {
  Allow,
  DeleteRecord,
  Toggle,
  Empty,
  Failed,
  Money,
  Pager,
} from "./Shared";
import { Avatar, AvatarField } from "./avatars";
import { Modal, Edit } from "./Controls";
import { StaffAccess } from "./StaffAccess";
import {
  categories,
  day,
  jobTitles,
  href,
  localDay,
  pageNumber,
  rupees,
  recordCode,
  uuid,
  type Query,
} from "./model";
import { ExpenseSelect, ExpenseDate } from "./ExpenseSelect";
import { costOptions, type CostPage, type CostOption } from "./costOptions";
import { hasVisitDetails } from "./visitDetails";
import { access, allowed, workspace } from "./owner";
import { range, size, listSize, windowFor } from "./paging";
import { PanelLink, ExpenseGroupSelect } from "./Navigation";
import { site } from "../../config/site";
import { lengthOf } from "../../lib/length";
type Service = {
  slug: string;
  title: string;
  description: string;
  category: string;
  minutes: number;
  price: number | null;
  extended_minutes: number | null;
  extended_price: number | null;
  sessions: number | null;
  published: boolean;
};
function TreatmentEditor({ item }: { item?: Service }) {
  return (
    <Allow to={item ? "services_edit" : "services_add"}>
      <Modal
        action={item ? "edit" : undefined}
        label={item ? "Edit" : "Add service"}
        primary={!item}
        title={item ? "Edit " + item.title : "New service or package"}
      >
        <Edit kind="service" id={item?.slug} submit="Save service">
          <label>
            Title
            <input
              name="title"
              required
              minLength={2}
              maxLength={90}
              defaultValue={item?.title}
            />
          </label>
          <label>
            Category
            <select
              name="category"
              defaultValue={item?.category ?? categories[0]}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Description
            <textarea
              name="description"
              rows={3}
              maxLength={800}
              required
              defaultValue={item?.description}
            />
          </label>
          <div className="pair">
            <label>
              Minutes
              <input
                name="minutes"
                required
                type="number"
                min="1"
                max="660"
                defaultValue={item?.minutes ?? 60}
              />
            </label>
            <Money name="price" label="Price" required value={item?.price} />
          </div>
          <div className="pair">
            <label>
              Extra option (min)
              <input
                name="extended_minutes"
                type="number"
                min="2"
                max="660"
                defaultValue={item?.extended_minutes ?? ""}
              />
            </label>
            <Money
              name="extended_price"
              label="Extra option"
              value={item?.extended_price}
            />
          </div>
          <label>
            Sessions in the package (leave empty for one visit)
            <input
              name="sessions"
              type="number"
              min="2"
              max="500"
              defaultValue={item?.sessions ?? ""}
            />
          </label>
          <Toggle
            name="published"
            label="Active on the website and booking menu"
            on={item?.published ?? true}
          />
        </Edit>
      </Modal>
    </Allow>
  );
}
export async function Services({ query }: { query: Query }) {
  const db = await workspace("services");
  if (!db) return <Failed />;
  const { data, error } = await db
    .from("services")
    .select(
      "slug,title,description,category,minutes,price,extended_minutes,extended_price,sessions,published",
    )
    .order("display_order")
    .order("title")
    .order("slug")
    .range(...range(query));
  if (error) return <Failed />;
  const rows = data.slice(0, size) as Service[];
  return (
    <>
      <div className="bar">
        <p className="muted">
          {rows.filter((s) => s.published).length} active · {rows.length} on
          this page
        </p>
        <TreatmentEditor />
      </div>
      {[...new Set(rows.map((r) => r.category ?? "Other"))].map((category) => (
        <section className="panel" key={category}>
          <h2 className="panelTitle">{category}</h2>
          {rows
            .filter((r) => (r.category ?? "Other") === category)
            .map((s) => (
              <div className="entry" key={s.slug}>
                <div className="guest">
                  <strong>{s.title}</strong>
                  <small>
                    {lengthOf({ ...s, sessions: s.sessions ?? undefined })} ·{" "}
                    {s.price === null ? "Unpriced" : rupees(s.price * 100)}
                    {s.extended_minutes
                      ? "  /  " +
                        s.extended_minutes +
                        " min · " +
                        rupees(s.extended_price! * 100)
                      : ""}
                  </small>
                </div>
                <span className={"tag " + (s.published ? "booked" : "")}>
                  {s.published ? "Active" : "Inactive"}
                </span>
                <div className="recordActions">
                  <TreatmentEditor item={s} />
                  <DeleteRecord
                    kind="service"
                    id={s.slug}
                    expected={s.title}
                    detail={s.title}
                    note="This removes it from the website and booking menu. If it has appointments, make it inactive instead."
                  />
                </div>
              </div>
            ))}
        </section>
      ))}
      {!rows.length && <Empty>No services on this page.</Empty>}
      <Pager query={query} more={data.length > size} />
    </>
  );
}

type Staff = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  job_title?: string;
  active: boolean;
  joined_on?: string;
  salary_paise: number | null;
  salary_date?: string;
  avatar?: string | null;
};
function StaffForm({ person: s }: { person?: Staff }) {
  return (
    <Allow to={s ? "staff_edit" : "staff_add"}>
      <Modal
        action={s ? "edit" : undefined}
        label={s ? "Edit profile" : "Add staff"}
        primary={!s}
        title={s ? s.name : "Add staff"}
      >
        <Edit kind="staff" id={s?.id} submit="Save staff">
          <div className="pair">
            <label>
              Name
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={s?.name}
              />
            </label>
            <label>
              Phone
              <input
                name="phone"
                type="tel"
                maxLength={18}
                required
                defaultValue={s?.phone}
              />
            </label>
          </div>
          <label>
            Email (optional)
            <input type="email" name="email" defaultValue={s?.email ?? ""} />
          </label>
          <AvatarField value={s?.avatar} />
          <div className="pair">
            <label>
              Job title
              <select
                name="job_title"
                required
                defaultValue={s?.job_title ?? ""}
              >
                <option value="" disabled>
                  Select role
                </option>
                {jobTitles.map((title) => (
                  <option key={title}>{title}</option>
                ))}
              </select>
            </label>
            <label>
              Joining date
              <input
                name="joined_on"
                type="date"
                defaultValue={s?.joined_on ?? ""}
                required
              />
            </label>
          </div>
          <div className="pair">
            <Money
              name="salary"
              label="Salary (optional)"
              decimal
              value={s?.salary_paise == null ? undefined : s.salary_paise / 100}
            />
            <label>
              Salary date
              <input
                name="salary_date"
                type="date"
                defaultValue={s?.salary_date ?? ""}
              />
            </label>
          </div>
          <Toggle
            name="active"
            label="Active staff member"
            on={s?.active ?? true}
          />
          {s && (
            <small>Deactivating this profile also disables panel access.</small>
          )}
        </Edit>
      </Modal>
    </Allow>
  );
}
export async function StaffList({ query }: { query: Query }) {
  const db = await workspace("staff");
  if (!db) return <Failed />;
  const { data, error } = await db
    .from("staff")
    .select(
      "id,name,phone,email,job_title,active,joined_on,salary_paise,salary_date,avatar",
    )
    .order("name")
    .order("id")
    .range(...range(query, listSize));
  if (error) return <Failed />;
  return (
    <>
      <div className="bar">
        <Allow to="admin">
          <PanelLink className="textLink" href={href("settings")}>
            Manage sign-in permissions →
          </PanelLink>
        </Allow>
        <StaffForm />
      </div>
      <section className="panel">
        <h2 className="panelTitle">Staff directory</h2>
        {(data as Staff[]).slice(0, listSize).map((s) => (
          <div className="entry" key={s.id}>
            <Avatar name={s.avatar} person={s.name} />
            <div className="guest">
              <strong>{s.name}</strong>
              <small>
                {s.job_title} · {s.phone}
              </small>
              <small>{s.email}</small>
            </div>
            <div className="guest">
              <small>
                {s.joined_on
                  ? "Joined " + day(s.joined_on)
                  : "Joining date unset"}
              </small>
              {s.salary_paise != null && (
                <strong>{rupees(s.salary_paise)}</strong>
              )}
              {s.salary_date && (
                <small>Salary date · {day(s.salary_date)}</small>
              )}
            </div>
            <span className={"tag " + (s.active ? "booked" : "")}>
              {s.active ? "Active" : "Inactive"}
            </span>
            <div className="recordActions">
              <StaffForm person={s} />
              <DeleteRecord
                kind="staff"
                id={s.id}
                expected={s.name}
                detail={s.name + " · " + s.phone}
                note="Profiles linked to appointments or a login must be deactivated instead."
              />
            </div>
          </div>
        ))}
        {!data.length && (
          <Empty>Add a staff profile to start assigning appointments.</Empty>
        )}
        <Pager
          query={query}
          more={data.length > listSize}
          records={Math.min(listSize, data.length)}
        />
      </section>
    </>
  );
}

export async function Permissions({ query }: { query: Query }) {
  const db = await workspace("admin");
  if (!db) return null;
  const staff = await db.rpc("permission_page", { skip_rows: range(query)[0] });
  if (staff.error) return <Failed />;
  type Member = Pick<Staff, "id" | "name" | "email" | "active"> & {
    login_email: string | null;
    permissions: string[] | null;
    enabled: boolean | null;
  };
  return (
    <section className="panel">
      <div className="panelTitle">
        <h2>Roles & permissions</h2>
        <span className="tag booked">Admin · full access</span>
      </div>
      {(staff.data as Member[]).slice(0, size).map((s) => {
        const account = s.login_email ? s : null;
        return (
          <div className="entry" key={s.id}>
            <div className="guest">
              <strong>{s.name}</strong>
              <small>
                Staff ·{" "}
                {account?.enabled && s.active ? "Sign-in enabled" : "No access"}
              </small>
            </div>
            {s.active && (
              <Modal label="Permissions" title={s.name + " · Staff"}>
                <StaffAccess
                  id={s.id}
                  email={account?.login_email ?? s.email ?? ""}
                  linked={!!account}
                  enabled={account?.enabled ?? true}
                  given={account?.permissions ?? []}
                />
              </Modal>
            )}
          </div>
        );
      })}
      {!staff.data.length && (
        <Empty>Add a staff profile before granting panel access.</Empty>
      )}
      <Pager query={query} more={staff.data.length > size} />
    </section>
  );
}

type Group = { id: string; name: string };
type Expense = {
  code?: number;
  remark?: string | null;
  expense_names?: CostOption | null;
  id: string;
  group_id: string | null;
  label: string;
  amount_paise: number;
  spent_at: string;
  expense_groups: { name: string } | null;
};
function GroupForm({ item, primary }: { item?: Group; primary?: boolean }) {
  return (
    <Allow to={item ? "expenses_edit" : "expenses_add"}>
      <Modal
        label={item ? "Edit group" : "Create group"}
        primary={primary}
        action={item ? "edit" : undefined}
      >
        <Edit kind="group" id={item?.id} submit="Save group">
          <label>
            Group name
            <input
              required
              name="name"
              maxLength={70}
              defaultValue={item?.name}
              placeholder="e.g. Supplies"
            />
          </label>
        </Edit>
      </Modal>
    </Allow>
  );
}
function ExpenseForm({
  item,
  groups,
  group,
  names,
  back,
}: {
  item?: Expense;
  groups: Group[];
  names?: CostPage;
  group?: string;
  back?: string;
}) {
  const selected = item?.group_id ?? group ?? "";
  return (
    <Allow to={item ? "expenses_edit" : "expenses_add"}>
      <Modal
        primary={!item}
        label={item ? "Edit expense" : "Add expense"}
        action={item ? "edit" : undefined}
      >
        <Edit
          kind="expense"
          id={item?.id}
          submit="Save expense"
          notice={item ? "Expense updated" : "Expense added"}
          back={back}
        >
          {names ? (
            <>
              <ExpenseSelect
                kind="expense_name"
                initial={names}
                current={
                  item?.expense_names
                    ? {
                        ...item.expense_names,
                        expense_groups: item.expense_groups,
                      }
                    : undefined
                }
              />
              <Money
                name="amount"
                label="Amount"
                required
                decimal
                value={item ? item.amount_paise / 100 : undefined}
              />
              <label>
                Remark
                <textarea
                  name="remark"
                  rows={2}
                  maxLength={300}
                  defaultValue={item?.remark ?? ""}
                  placeholder="Optional"
                />
              </label>
              <ExpenseDate spent={item?.spent_at} />
            </>
          ) : (
            <>
              <label>
                Group
                <select name="group" required defaultValue={selected}>
                  <option value="" disabled>
                    Select a group
                  </option>
                  {selected && !groups.some((g) => g.id === selected) && (
                    <option value={selected}>
                      {item?.expense_groups?.name ?? "Current group"}
                    </option>
                  )}
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Description
                <input
                  name="description"
                  required
                  maxLength={160}
                  defaultValue={item?.label}
                />
              </label>
              <div className="pair">
                <Money
                  name="amount"
                  label="Amount"
                  required
                  decimal
                  value={item ? item.amount_paise / 100 : undefined}
                />
                <label>
                  Date
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={
                      item ? localDay(new Date(item.spent_at)) : localDay()
                    }
                  />
                </label>
              </div>
            </>
          )}
        </Edit>
      </Modal>
    </Allow>
  );
}
function ExpenseNameForm({
  item,
  groups,
}: {
  item?: CostOption;
  groups: CostPage;
}) {
  const current = item?.group_id
    ? (groups.items.find((g) => g.id === item.group_id) ?? {
        id: item.group_id,
        name: item.expense_groups?.name ?? "Current group",
        code: item.expense_groups?.code ?? 0,
      })
    : undefined;
  return (
    <Allow to={item ? "expenses_edit" : "expenses_add"}>
      <Modal
        label={item ? "Edit expense name" : "Add expense name"}
        action={item ? "edit" : undefined}
      >
        <Edit kind="expense_name" id={item?.id} submit="Save expense name">
          <ExpenseSelect kind="group" initial={groups} current={current} />
          <label>
            Expense name
            <input
              required
              name="name"
              defaultValue={item?.name}
              maxLength={160}
              placeholder="e.g. Towel cleaning"
            />
          </label>
          {item && (
            <small>Changes apply to all entries using this expense name.</small>
          )}
        </Edit>
      </Modal>
    </Allow>
  );
}

function ExpenseDirectory({
  groups,
  names,
  query,
}: {
  groups: CostPage;
  names?: CostPage;
  query: Query;
}) {
  const page = names ?? groups;
  const kind = names ? "expense_name" : "group";
  const label = names ? "Expense names" : "Expense groups";
  const url = (index: number) =>
    href("expenses", {
      group: query.group,
      groups: query.groups,
      names: query.names,
      [names ? "names" : "groups"]: String(index),
    });
  return (
    <details
      className="panel expenseFold"
      open={!!(names ? query.names : query.groups)}
    >
      <summary>{label}</summary>
      <div className="bar foldTools">
        {names ? (
          groups.items.length ? (
            <ExpenseNameForm groups={groups} />
          ) : (
            <small>Create a group first.</small>
          )
        ) : (
          <GroupForm />
        )}
        {(page.more || page.page > 1) && (
          <nav className="actions" aria-label={label}>
            {page.page > 1 && (
              <PanelLink className="textLink" href={url(page.page - 1)}>
                ← Previous
              </PanelLink>
            )}
            <small>Page {page.page}</small>
            {page.more && (
              <PanelLink className="textLink" href={url(page.page + 1)}>
                More →
              </PanelLink>
            )}
          </nav>
        )}
      </div>
      {page.items.map((o) => (
        <div key={o.id} className="entry">
          <span className="recordCode">
            {recordCode(names ? "NAM" : "GRP", o.code)}
          </span>
          <div className="guest">
            <strong>{o.name}</strong>
            {o.expense_groups && <small>{o.expense_groups.name}</small>}
          </div>
          <div className="recordActions">
            {names ? (
              <ExpenseNameForm groups={groups} item={o} />
            ) : (
              <GroupForm item={o} />
            )}
            <DeleteRecord
              kind={kind}
              id={o.id}
              expected={o.name}
              detail={o.name}
              note={
                names
                  ? "Reassign linked expenses first."
                  : "Move linked expense names first."
              }
              back={
                !names && query.group === o.id
                  ? href("expenses")
                  : page.items.length === 1 && page.page > 1
                    ? url(page.page - 1)
                    : undefined
              }
            />
          </div>
        </div>
      ))}
    </details>
  );
}

export async function Expenses({ query }: { query: Query }) {
  const db = await workspace("expenses");
  if (!db) return <Failed />;
  const details = await hasVisitDetails();
  const group = query.group && uuid.test(query.group) ? query.group : "",
    view = windowFor(query, "spent_at");
  const groupPage = pageNumber({ page: query.groups });
  const groupStart = (groupPage - 1) * size;
  let records = db
    .from("expenses")
    .select(
      "id,label,amount_paise,spent_at,group_id,expense_groups(name)" +
        (details
          ? ",code,remark,expense_names!expense_category(id,name,code)"
          : ""),
    )
    .order("spent_at", { ascending: view.ascending })
    .order("id", { ascending: view.ascending })
    .limit(view.limit);
  if (view.edge && view.condition)
    records = records
      .filter("spent_at", view.ascending ? "gte" : "lte", view.edge.time)
      .or(view.condition);
  if (group) records = records.eq("group_id", group);
  const [list, entries, directory, names] = await Promise.all([
    details
      ? null
      : db
          .from("expense_groups")
          .select("id,name")
          .order("name")
          .order("id")
          .range(groupStart, groupStart + size),
    records,
    details ? costOptions("group", groupPage) : null,
    details
      ? costOptions("expense_name", pageNumber({ page: query.names }))
      : null,
  ]);
  if (list?.error || entries.error) return <Failed />;
  const groups = directory?.items ?? list?.data?.slice(0, size) ?? [];
  const selectedGroup = groups.find((g) => g.id === group);
  const { rows, pager } = view.slice(
    entries.data as unknown as Expense[],
    (e) => e.spent_at,
  );
  const groupUrl = (n: number) => href("expenses", { groups: String(n) });
  return (
    <>
      {directory && names ? (
        <>
          <ExpenseDirectory groups={directory} query={query} />
          <ExpenseDirectory groups={directory} names={names} query={query} />
          <div className="bar expenseTools">
            {(groups.length > 0 || group) && (
              <ExpenseGroupSelect
                groups={groups}
                selected={group}
                page={groupPage}
              />
            )}
            {names.items.length > 0 && (
              <ExpenseForm
                groups={groups}
                names={names}
                back={group || view.edge ? href("expenses") : undefined}
              />
            )}
          </div>
        </>
      ) : (
        list && (
          <>
            <div className="bar">
              <h2>Expense groups</h2>
              <div className="actions">
                <GroupForm primary={!groups.length} />
                {groups.length > 0 && (
                  <ExpenseForm
                    groups={groups}
                    group={group}
                    back={
                      view.edge
                        ? href("expenses", { group, groups: query.groups })
                        : undefined
                    }
                  />
                )}
              </div>
            </div>
            {groups.length > 4 ? (
              <ExpenseGroupSelect
                groups={groups}
                selected={group}
                page={groupPage}
              />
            ) : (
              !!groups.length && (
                <div className="filters">
                  <PanelLink
                    href={groupUrl(groupPage)}
                    aria-current={!group ? "page" : undefined}
                  >
                    All expenses
                  </PanelLink>
                  {groups.map((g) => (
                    <PanelLink
                      key={g.id}
                      href={href("expenses", {
                        group: g.id,
                        groups: query.groups,
                      })}
                      aria-current={group === g.id ? "page" : undefined}
                    >
                      {g.name}
                    </PanelLink>
                  ))}
                </div>
              )
            )}
            {selectedGroup && (
              <div className="groupTools">
                <strong>{selectedGroup.name}</strong>
                <GroupForm item={selectedGroup} />
                <DeleteRecord
                  kind="group"
                  id={selectedGroup.id}
                  expected={selectedGroup.name}
                  detail={selectedGroup.name}
                  note="Move any expenses to another group first."
                  back={groupUrl(
                    groups.length === 1
                      ? Math.max(1, groupPage - 1)
                      : groupPage,
                  )}
                />
              </div>
            )}
            {(groupPage > 1 || list.data.length > size) && (
              <nav aria-label="Expense groups" className="bar">
                {groupPage > 1 && (
                  <PanelLink
                    className="textLink"
                    href={groupUrl(groupPage - 1)}
                  >
                    ← Previous groups
                  </PanelLink>
                )}
                <small>
                  Group page {groupPage} · Choose a group here before adding an
                  expense.
                </small>
                {list.data.length > size && (
                  <PanelLink
                    className="textLink"
                    href={groupUrl(groupPage + 1)}
                  >
                    More groups →
                  </PanelLink>
                )}
              </nav>
            )}
          </>
        )
      )}
      <section className="panel ledger">
        <h2 className="panelTitle">Expense entries</h2>
        {rows.length > 0 && (
          <div className="listHead ledgerHead" aria-hidden="true">
            <span>Expense</span>
            <span>Group</span>
            <span>{details ? "Date & time · IST" : "Date"}</span>
            <span>Amount</span>
            <span>Actions</span>
          </div>
        )}
        {rows.map((e) => (
          <div key={e.id} className="entry ledgerRow">
            <div className="item">
              <div>
                {e.code && (
                  <span className="recordCode">
                    {recordCode("EXP", e.code)}
                  </span>
                )}
                <strong>{e.expense_names?.name ?? e.label}</strong>
              </div>
              {e.remark && <small>{e.remark}</small>}
            </div>
            <span className="tag">
              {e.expense_groups?.name ??
                groups.find((g) => g.id === e.group_id)?.name ??
                "Uncategorised"}
            </span>
            <time dateTime={e.spent_at}>{day(e.spent_at, details)}</time>
            <strong className="cost">{rupees(e.amount_paise)}</strong>
            <div className="recordActions">
              <ExpenseForm
                item={e}
                groups={groups}
                names={names ?? undefined}
              />
              <DeleteRecord
                kind="expense"
                id={e.id}
                expected={e.label + "/" + e.amount_paise}
                detail={
                  (e.expense_names?.name ?? e.label) +
                  " · " +
                  rupees(e.amount_paise)
                }
                note={
                  day(e.spent_at) +
                  " · " +
                  (e.expense_groups?.name ??
                    groups.find((g) => g.id === e.group_id)?.name ??
                    "Uncategorised")
                }
              />
            </div>
          </div>
        ))}
        {!entries.data.length && (
          <Empty>
            {names && !names.items.length
              ? groups.length
                ? "Add an expense name, then record your first expense."
                : "Create a group and expense name to get started."
              : groups.length
                ? "No expenses here yet."
                : "Create your first group, then add an expense."}
          </Empty>
        )}
        <Pager query={query} cursor={pager} records={rows.length} />
      </section>
    </>
  );
}

type Review = {
  id: string;
  name: string;
  stars: number;
  text: string;
  published: boolean;
};
function ReviewForm({ review: r }: { review?: Review }) {
  return (
    <Allow to={r ? "website_edit" : "website_add"}>
      <Modal
        action={r ? "edit" : undefined}
        label={r ? "Edit review" : "Add review"}
        title={r ? "Edit review" : "Add review"}
        primary={!r}
      >
        <Edit kind="review" id={r?.id} submit="Save review">
          <small>Use the guest’s original Google review and rating.</small>
          <label>
            Reviewer
            <input required name="name" maxLength={80} defaultValue={r?.name} />
          </label>
          <label>
            Rating
            <select name="stars" defaultValue={r?.stars ?? 5}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option value={n} key={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Review
            <textarea
              required
              name="text"
              rows={4}
              maxLength={600}
              defaultValue={r?.text}
            />
          </label>
          <Toggle name="published" label="Show on website" on={r?.published} />
        </Edit>
      </Modal>
    </Allow>
  );
}

export async function Website({ query }: { query: Query }) {
  const db = await workspace("website");
  if (!db) return <Failed />;
  const [settings, reviews] = await Promise.all([
    db
      .from("site_settings")
      .select("phone,email,street,announcement,enabled")
      .eq("id", true)
      .single(),
    db
      .from("guest_reviews")
      .select("id,name,stars,text,published")
      .order("display_order")
      .order("id")
      .range(...range(query)),
  ]);
  if (settings.error || reviews.error) return <Failed />;
  const s = settings.data;
  const person = await access();
  const canEdit = !!person && allowed(person, "website_edit");
  return (
    <>
      <div className="pair topAlign">
        <section className="panel inset">
          <div className="bar">
            <h2>Announcement bar</h2>
            {s.announcement && (
              <DeleteRecord
                kind="announcement"
                detail={s.announcement}
                expected={s.announcement}
              />
            )}
          </div>
          {!canEdit && (
            <p>
              {s.announcement || "No announcement"}{" "}
              <span className="tag">{s.enabled ? "Visible" : "Hidden"}</span>
            </p>
          )}
          <Allow to="website_edit">
            <Edit
              key={JSON.stringify([s.announcement, s.enabled])}
              kind="announcement"
              submit="Save announcement"
            >
              <label>
                Message
                <textarea
                  rows={3}
                  name="announcement"
                  maxLength={160}
                  defaultValue={s.announcement ?? ""}
                />
              </label>
              <Toggle
                name="enabled"
                label="Show above website navigation"
                on={s.enabled}
              />
            </Edit>
          </Allow>
        </section>
        <section className="panel inset">
          <h2>Contact details</h2>
          {!canEdit &&
            [
              s.phone || site.phone,
              s.email || site.email,
              s.street || site.street,
            ].map((line) => <p key={line}>{line}</p>)}
          <Allow to="website_edit">
            <Edit kind="contact" submit="Save contact details">
              <label>
                Phone & WhatsApp
                <input
                  required
                  type="tel"
                  name="phone"
                  defaultValue={s.phone || site.phone}
                />
              </label>
              <label>
                Public email
                <input
                  required
                  name="email"
                  type="email"
                  defaultValue={s.email || site.email}
                />
              </label>
              <label>
                Street address
                <textarea
                  required
                  name="street"
                  maxLength={300}
                  rows={2}
                  defaultValue={s.street || site.street}
                />
              </label>
              <small>City and state · {site.location}</small>
            </Edit>
          </Allow>
        </section>
      </div>
      <section className="panel">
        <div className="panelTitle">
          <h2>Google review excerpts</h2>
          <ReviewForm />
        </div>
        {(reviews.data as Review[]).slice(0, size).map((r) => (
          <div className="entry" key={r.id}>
            <div className="guest">
              <strong>
                {r.name} · {r.stars}/5
              </strong>
              <small>{r.text}</small>
            </div>
            <span className={"tag " + (r.published ? "booked" : "")}>
              {r.published ? "Visible" : "Hidden"}
            </span>
            <div className="recordActions">
              <ReviewForm review={r} />
              <DeleteRecord
                kind="review"
                id={r.id}
                expected={r.text}
                detail={r.name + " · " + r.stars + "/5"}
                note={r.text}
              />
            </div>
          </div>
        ))}
        {!reviews.data.length && <Empty>No reviews on this page.</Empty>}
        <Pager query={query} more={reviews.data.length > size} />
      </section>
    </>
  );
}
