import { pageNumber, uuid, type Query } from "./model";

// Keep lookup lists (services, therapist choices and expense categories) at 20.
export const size = 20;
export const listSize = 10;
export function range(query: Query, count = size): [number, number] {
  const start = (pageNumber(query) - 1) * count;
  return [start, start + count]; // Inclusive end gives one lookahead row.
}

type Edge = { id: string; time: string };
// Keep the database timestamp including microseconds. JS Date would truncate it.
function decode(raw?: string): Edge | null {
  if (!raw || raw.length > 80) return null;
  const [time, id, extra] = raw.split("_");
  if (
    extra !== undefined ||
    !uuid.test(id) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(
      time,
    ) ||
    !Number.isFinite(Date.parse(time))
  )
    return null;
  return { time, id };
}
export function windowFor(
  query: Query,
  field: "created_at" | "starts_at" | "spent_at",
  oldest = false,
) {
  const edge = decode(query.before ?? query.after);
  const backwards = !!edge && !!query.before;
  const ascending = backwards !== oldest;
  const op = ascending ? "gt" : "lt";
  return {
    limit: listSize + 1,
    edge,
    backwards,
    ascending,
    condition: edge
      ? `${field}.${op}."${edge.time}",and(${field}.eq."${edge.time}",id.${op}.${edge.id})`
      : null,
    slice<T extends { id: string }>(input: T[], timestamp: (row: T) => string) {
      const rows = input.slice(0, listSize);
      if (backwards) rows.reverse();
      const more = input.length > listSize;
      const token = (row: T) => timestamp(row) + "_" + row.id;
      const first = rows.at(0),
        last = rows.at(-1);
      return {
        rows,
        pager: {
          number: edge ? pageNumber(query) : 1,
          before: first && (backwards ? more : edge) ? token(first) : undefined,
          after: last && (backwards ? edge : more) ? token(last) : undefined,
          reset: !!edge && !rows.length,
        },
      };
    },
  };
}
