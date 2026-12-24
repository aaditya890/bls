import { day, rupees, labels } from "./model";
import { Empty } from "./Shared";

type DailyActivity = { dt: string; visits: number; completed: number };
export type MoneyDay = { dt: string; taken: number; spent: number };
export type ServiceShare = { title: string; visits: number; taken: number };
export type PaymentMix = Record<string, number>;

const weekday = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  timeZone: "Asia/Kolkata",
});
const dateLabel = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});
const span = (rows: { dt: string }[]) =>
  dateLabel.format(new Date(rows[0].dt)) +
  " – " +
  dateLabel.format(new Date(rows[rows.length - 1].dt));

export function ActivityChart({ week }: { week: DailyActivity[] }) {
  const max = Math.max(1, ...week.map((d) => d.visits));
  const scheduled = week.reduce((n, d) => n + d.visits, 0);
  const closed = week.reduce((n, d) => n + d.completed, 0);
  return (
    <section className="panel activity" aria-label="Appointment activity">
      <div className="panelTitle">
        <h2>Last 7 days</h2>
        <small>{span(week)}</small>
      </div>
      <div className="legend">
        <span>
          Appointments <strong>{scheduled}</strong>
        </span>
        <span>
          Completed <strong>{closed}</strong>
        </span>
      </div>
      <div className="weekChart">
        {week.map(({ dt, visits, completed }, i) => {
          const description =
            day(dt) +
            " · " +
            visits +
            " appointments · " +
            completed +
            " completed";
          return (
            <div
              key={dt}
              className="dayGroup"
              role="img"
              aria-label={description}
              title={description}
            >
              <div className="bars" aria-hidden="true">
                <span style={{ height: (visits / max) * 100 + "%" }}>
                  <b>{visits}</b>
                </span>
                <span style={{ height: (completed / max) * 100 + "%" }}>
                  <b>{completed}</b>
                </span>
              </div>
              <time dateTime={dt}>
                {i === 6 ? "Today" : weekday.format(new Date(dt))}
              </time>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Fourteen days of money on one rupee scale. The plot is drawn at a fixed size
// and scaled by the panel, so the stroke widths stay even on every screen.
const plot = {
  width: 560,
  height: 190,
  top: 16,
  floor: 148,
  left: 12,
  right: 548,
};
function curve(values: number[], max: number) {
  const step = (plot.right - plot.left) / Math.max(1, values.length - 1);
  return values.map((value, i) => [
    plot.left + i * step,
    plot.floor - (max ? value / max : 0) * (plot.floor - plot.top),
  ]);
}
const line = (points: number[][]) =>
  points.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");

export function MoneyChart({
  days,
  taken,
  spent,
}: {
  days: MoneyDay[];
  taken: boolean;
  spent: boolean;
}) {
  const collected = days.reduce((n, d) => n + d.taken, 0);
  const paidOut = days.reduce((n, d) => n + d.spent, 0);
  const max = Math.max(
    1,
    ...days.map((d) => Math.max(taken ? d.taken : 0, spent ? d.spent : 0)),
  );
  const takenAt = curve(
    days.map((d) => d.taken),
    max,
  );
  const spentAt = curve(
    days.map((d) => d.spent),
    max,
  );
  const step = (plot.right - plot.left) / Math.max(1, days.length - 1);
  const summary =
    span(days) +
    (taken ? " · collected " + rupees(collected) : "") +
    (spent ? " · spent " + rupees(paidOut) : "");
  if (!collected && !paidOut)
    return (
      <section className="panel moneyPanel" aria-label="Money">
        <div className="panelTitle">
          <h2>Money · last 14 days</h2>
          <small>{span(days)}</small>
        </div>
        <Empty>Nothing collected or spent in the last 14 days.</Empty>
      </section>
    );
  return (
    <section className="panel moneyPanel" aria-label="Money">
      <div className="panelTitle">
        <h2>Money · last 14 days</h2>
        <small>{span(days)}</small>
      </div>
      {taken && spent ? (
        <div className="legend moneyLegend">
          <span>
            Collected <strong>{rupees(collected)}</strong>
          </span>
          <span>
            Spent <strong>{rupees(paidOut)}</strong>
          </span>
        </div>
      ) : (
        <div className="legend soloLegend">
          <span>
            {taken ? "Collected" : "Spent"}{" "}
            <strong>{rupees(taken ? collected : paidOut)}</strong>
          </span>
        </div>
      )}
      <div className="moneyChart">
        <small className="scaleMark">{rupees(max)}</small>
        <svg
          viewBox={`0 0 ${plot.width} ${plot.height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={"Daily money. " + summary}
        >
          {[0.25, 0.5, 0.75, 1].map((part) => (
            <line
              key={part}
              className="gridline"
              vectorEffect="non-scaling-stroke"
              x1={plot.left}
              x2={plot.right}
              y1={plot.floor - part * (plot.floor - plot.top)}
              y2={plot.floor - part * (plot.floor - plot.top)}
            />
          ))}
          <line
            className="axis"
            vectorEffect="non-scaling-stroke"
            x1={plot.left}
            x2={plot.right}
            y1={plot.floor}
            y2={plot.floor}
          />
          {taken && (
            <>
              <path
                className="takenArea"
                d={
                  "M" +
                  takenAt[0][0].toFixed(1) +
                  "," +
                  plot.floor +
                  " L" +
                  line(takenAt) +
                  " L" +
                  takenAt[takenAt.length - 1][0].toFixed(1) +
                  "," +
                  plot.floor +
                  " Z"
                }
              />
              <polyline
                className="takenLine"
                vectorEffect="non-scaling-stroke"
                points={line(takenAt)}
              />
            </>
          )}
          {spent && (
            <polyline
              className="spentLine"
              vectorEffect="non-scaling-stroke"
              points={line(spentAt)}
            />
          )}
          {days.map((d, i) => {
            const detail =
              day(d.dt) +
              (taken ? " · collected " + rupees(d.taken) : "") +
              (spent ? " · spent " + rupees(d.spent) : "");
            return (
              <rect
                key={d.dt}
                className="hit"
                x={takenAt[i][0] - step / 2}
                y={plot.top - 10}
                width={step}
                height={plot.floor - plot.top + 20}
              >
                <title>{detail}</title>
              </rect>
            );
          })}
        </svg>
        <div className="moneyDays" aria-hidden="true">
          <time dateTime={days[0].dt}>
            {dateLabel.format(new Date(days[0].dt))}
          </time>
          <time dateTime={days[7].dt}>
            {dateLabel.format(new Date(days[7].dt))}
          </time>
          <time dateTime={days[days.length - 1].dt}>Today</time>
        </div>
      </div>
    </section>
  );
}

export function PaymentShare({ mix }: { mix: PaymentMix }) {
  // The shade follows the method, not its rank, so a busier month never
  // repaints the key.
  const parts = Object.keys(labels)
    .map((method, step) => ({ method, step, paise: Number(mix[method] ?? 0) }))
    .sort((a, b) => b.paise - a.paise);
  const total = parts.reduce((n, p) => n + p.paise, 0);
  const share = (paise: number) => Math.round((paise / total) * 100);
  return (
    <section className="panel mixPanel" aria-label="Payment methods">
      <div className="panelTitle">
        <h2>Payment mix</h2>
        <small>Last 30 days</small>
      </div>
      {total ? (
        <>
          <div
            className="mixBar"
            role="img"
            aria-label={parts
              .map((p) => labels[p.method] + " " + share(p.paise) + "%")
              .join(", ")}
          >
            {parts
              .filter((p) => p.paise)
              .map((p) => (
                <span
                  key={p.method}
                  data-step={p.step}
                  style={{ flexGrow: p.paise }}
                  title={labels[p.method] + " · " + rupees(p.paise)}
                />
              ))}
          </div>
          <ul className="mixKeys">
            {parts.map((p) => (
              <li key={p.method}>
                <i data-step={p.step} aria-hidden="true" />
                <span>{labels[p.method]}</span>
                <b>{share(p.paise)}%</b>
                <small>{rupees(p.paise)}</small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Empty>No payments collected in the last 30 days.</Empty>
      )}
    </section>
  );
}

export function TopServices({ services }: { services: ServiceShare[] }) {
  const max = Math.max(1, ...services.map((s) => s.taken));
  return (
    <section className="panel rankPanel" aria-label="Top services">
      <div className="panelTitle">
        <h2>Top services</h2>
        <small>Last 30 days</small>
      </div>
      {services.length ? (
        <ul className="rankList">
          {services.map((s) => (
            <li key={s.title}>
              <span className="rankName">{s.title}</span>
              <b>{rupees(s.taken)}</b>
              <i
                aria-hidden="true"
                style={{ inlineSize: (s.taken / max) * 100 + "%" }}
              />
              <small>
                {s.visits} {s.visits === 1 ? "visit" : "visits"}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No visits in the last 30 days.</Empty>
      )}
    </section>
  );
}
