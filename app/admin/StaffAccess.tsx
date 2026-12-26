"use client";
import { useState } from "react";
import { done, useSave } from "./Controls";
import { manage } from "./manage";
import { actions, grantKey, tabGrants, withoutView, withView } from "./model";

// Four groups without the letters and digits that get misread, because this
// one is read out or copied by hand for somebody else.
const alphabet = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXYZ234679";
function easyPassword() {
  const picks: string[] = [];
  while (picks.length < 16)
    for (const byte of crypto.getRandomValues(new Uint8Array(32)))
      // Leave out the bytes that would favour the start of the alphabet.
      if (picks.length < 16 && byte < 256 - (256 % alphabet.length))
        picks.push(alphabet[byte % alphabet.length]);
  return picks.join("").replace(/.{4}(?=.)/g, "$&-");
}

const headings = { view: "View", add: "Add", edit: "Edit", delete: "Delete" };

// One box for each thing a login may do in each tab. Ticking Add, Edit or
// Delete ticks View with it, and clearing View clears the three that need it.
function GrantTable({ given }: { given: string[] }) {
  const [on, setOn] = useState(given);
  const turn = (area: string, key: string, checked: boolean) =>
    setOn((now) =>
      checked
        ? withView([...now, key])
        : key === area
          ? withoutView(now, area)
          : now.filter((k) => k !== key),
    );
  return (
    <table className="grantTable">
      <thead>
        <tr>
          <th scope="col">Tab</th>
          {actions.map((action) => (
            <th scope="col" key={action}>
              {headings[action]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tabGrants.map(({ area, label, can }) => (
          <tr key={area}>
            <th scope="row">{label}</th>
            {actions.map((action) => {
              const key = grantKey(area, action);
              return (
                <td key={action}>
                  {can.includes(action) && (
                    <label>
                      <input
                        type="checkbox"
                        name="grant"
                        value={key}
                        aria-label={label + " · " + headings[action]}
                        checked={on.includes(key)}
                        onChange={(e) => turn(area, key, e.target.checked)}
                      />
                    </label>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A staff member's login: the email and password they sign in with, and what
// it opens. A password can be read here only while it is being set. After that
// only its hash exists, so a forgotten one is replaced and not looked up.
export function StaffAccess({
  id,
  email,
  linked,
  enabled,
  given,
}: {
  id: string;
  email: string;
  linked: boolean;
  enabled: boolean;
  given: string[];
}) {
  const { busy, begin, finish } = useSave();
  const [error, setError] = useState("");
  const [secret, setSecret] = useState("");
  const [login, setLogin] = useState<{ email: string; password: string }>();
  const [copied, setCopied] = useState("");
  if (login)
    return (
      <div className="fields">
        <p role="status">
          {
            "Login saved. Note this password now, because it can’t be shown again."
          }
        </p>
        <dl className="loginCard">
          <dt>Email</dt>
          <dd>{login.email}</dd>
          <dt>Password</dt>
          <dd>
            <code>{login.password}</code>
          </dd>
        </dl>
        <small>
          If it is forgotten, open Permissions again and set a new one.
        </small>
        {copied && <span role="status">{copied}</span>}
        <div className="actions decision">
          <button
            type="button"
            className="outlineBtn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  "Email: " + login.email + "\nPassword: " + login.password,
                );
                setCopied("Copied.");
              } catch {
                setCopied("Could not copy. Select the password instead.");
              }
            }}
          >
            Copy
          </button>
          <button
            type="button"
            className="primary"
            onClick={(e) => e.currentTarget.closest("dialog")?.close()}
          >
            Done
          </button>
        </div>
      </div>
    );
  return (
    <form
      className="fields"
      aria-busy={busy}
      inert={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = begin(form);
        if (!data) return;
        setError("");
        try {
          const issue = await manage(data);
          if (issue) setError(issue);
          else if (secret.trim())
            setLogin({
              email: String(data.get("email")).trim().toLowerCase(),
              password: secret.trim(),
            });
          else done(form, "Permissions saved");
        } catch {
          setError("Connection interrupted. Refresh before trying again.");
        } finally {
          finish();
        }
      }}
    >
      <input type="hidden" name="kind" value="permissions" />
      <input type="hidden" name="id" value={id} />
      <p>
        {linked
          ? "Saving signs this staff member out. They sign in again with the same email."
          : "Choose the email and password this staff member will sign in with."}
      </p>
      <label>
        Sign-in email
        <input
          type="email"
          name="email"
          required
          maxLength={254}
          autoComplete="off"
          defaultValue={email}
          readOnly={linked}
        />
      </label>
      <label>
        {linked ? "New password (optional)" : "Password"}
        <input
          type="text"
          name="secret"
          required={!linked}
          minLength={12}
          maxLength={72}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
        <span className="hint">
          {linked
            ? "Leave empty to keep the current one, which can’t be shown."
            : "At least 12 characters."}
        </span>
      </label>
      <div className="inlineActions">
        <button
          type="button"
          className="linkBtn"
          onClick={() => setSecret(easyPassword())}
        >
          Generate password
        </button>
      </div>
      {linked ? (
        <label className="check">
          <input type="checkbox" name="enabled" defaultChecked={enabled} />
          Allow sign-in
        </label>
      ) : (
        <input type="hidden" name="enabled" value="on" />
      )}
      <GrantTable given={given} />
      <small>
        On Appointments, Edit includes cancelling and recording payments. On
        Staff, View includes salaries. Visit Plus means the extra charges on
        visits and their totals. Everyone can change their own password under
        Settings.
      </small>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Saving…" : linked ? "Save permissions" : "Create login"}
      </button>
    </form>
  );
}
