import "server-only";
import { catalogue } from "../../lib/site";

export async function sessionOptions() {
  const items = await catalogue();
  return items.flatMap(({ slug, title, minutes, price, extended }) =>
    [{ minutes, price }, extended].flatMap((session) =>
      !session || session.price == null
        ? []
        : [
            {
              key: slug + "/" + session.minutes,
              label:
                title +
                " · " +
                session.minutes +
                " min · ₹" +
                session.price.toLocaleString("en-IN"),
              price: session.price,
            },
          ],
    ),
  );
}
