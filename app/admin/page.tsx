import { sessions, login, revoke } from "./actions";
import { client } from "../../lib/supabase";
export const metadata = {
  title: "Private administration",
  robots: { index: false, follow: false },
};
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const list = await sessions();
  const problem = (await searchParams).error;
  return (
    <main
      className={
        "min-h-screen grid place-items-center p-6 " +
        (process.env.ADMIN_THEME === "light"
          ? "bg-slate-100 text-slate-950"
          : "bg-slate-950 text-slate-100")
      }
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-500 p-8 grid gap-6">
        <small>BLS / Private workspace</small>
        <h1 className="text-3xl">
          {list.length ? "Your sessions" : "Owner sign in"}
        </h1>
        {problem && (
          <p role="alert">
            {problem === "session"
              ? "Session change could not be confirmed. Refresh and check again."
              : "Sign-in failed. Check your credentials and authenticator."}
          </p>
        )}
        {list.length ? (
          list.map((s) => (
            <form key={s.sid} action={revoke} className="grid gap-3">
              <p>
                {s.current_device ? "This device" : "Other session"} ·{" "}
                {new Date(s.started).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </p>
              <button
                className="p-3 border rounded-xl cursor-pointer"
                name="sid"
                value={s.sid}
              >
                {s.current_device ? "Sign out" : "Revoke"}
              </button>
            </form>
          ))
        ) : client() ? (
          <form action={login} className="grid gap-4">
            {["email", "password", "code"].map((item, i) => (
              <label key={item}>
                {["Email", "Password", "Authenticator code"][i]}
                <input
                  required
                  className="block mt-2 p-3 w-full border rounded-lg"
                  name={item}
                  type={i === 2 ? "text" : item}
                  autoComplete={
                    ["username", "current-password", "one-time-code"][i]
                  }
                />
              </label>
            ))}
            <button className="rounded-lg p-3 bg-teal-200 text-slate-950 cursor-pointer">
              Sign in
            </button>
          </form>
        ) : (
          <p>Sign-in is disabled until Supabase is configured.</p>
        )}
      </div>
    </main>
  );
}
