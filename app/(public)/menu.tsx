import { catalogue } from "../../lib/site";
import Link from "next/link";
import style from "./Details.module.css";
export default async function Menu() {
  const items = await catalogue();
  return (
    <section className={style.menu}>
      <small>Treatment menu</small>
      <h2>Our treatments</h2>
      {items.map((s) => (
        <Link
          className="row"
          key={s.slug}
          href={"/services/" + s.slug}
          prefetch={false}
        >
          <span>{s.title}</span>
          <div className={style.ratesList}>
            {[s, s.extended].map(
              (session) =>
                session && (
                  <div key={session.minutes}>
                    {session.minutes} min
                    {session.price != null && (
                      <>
                        {" "}
                        ·{" "}
                        <strong>
                          ₹{session.price.toLocaleString("en-IN")}
                        </strong>
                      </>
                    )}
                  </div>
                ),
            )}
          </div>
        </Link>
      ))}
      {!items.length && (
        <Link href="/contact">Contact us for the current menu ↗</Link>
      )}
    </section>
  );
}
