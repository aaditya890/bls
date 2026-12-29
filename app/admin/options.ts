import "server-only";
import { catalogue } from "../../lib/site";
import { lengthOf } from "../../lib/length";

export async function sessionOptions() {
  const items = await catalogue();
  return items.flatMap(({ slug, title, minutes, price, extended, sessions }) =>
    [{ minutes, price, sessions }, extended].flatMap((session) =>
      !session || session.price == null
        ? []
        : [
            {
              key: slug + "/" + session.minutes,
              label:
                title +
                " · " +
                lengthOf(session) +
                " · ₹" +
                session.price.toLocaleString("en-IN"),
              price: session.price,
            },
          ],
    ),
  );
}
