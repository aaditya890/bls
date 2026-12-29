// What a price buys: a number of sessions for a prepaid package, or else the
// minutes one visit takes.
export function lengthOf(
  item: { minutes: number; sessions?: number },
  minutes = "min",
) {
  return item.sessions
    ? item.sessions + " sessions"
    : item.minutes + " " + minutes;
}
