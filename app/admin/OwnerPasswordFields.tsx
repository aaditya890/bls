"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@";

function strongPassword() {
  let value: string;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    value = Array.from(bytes, (byte) => alphabet[byte & 63]).join("");
  } while (
    !/[A-Z]/.test(value) ||
    !/[a-z]/.test(value) ||
    !/\d/.test(value) ||
    !/[!@]/.test(value)
  );
  return value;
}

export function OwnerPasswordFields() {
  const first = useRef<HTMLInputElement>(null);
  const repeat = useRef<HTMLInputElement>(null);
  const [generated, setGenerated] = useState(false);
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState("");
  const { pending } = useFormStatus();

  function clearHint() {
    setGenerated(false);
    setFeedback("");
    setVisible(false);
  }

  function generate() {
    if (!first.current || !repeat.current) return;
    const value = strongPassword();
    first.current.value = value;
    repeat.current.value = value;
    setVisible(false);
    setGenerated(true);
    setFeedback(
      "Save this password in your password manager before continuing.",
    );
  }

  async function copy() {
    if (!first.current?.value) return;
    try {
      await navigator.clipboard.writeText(first.current.value);
      setFeedback("Copied. Save it in your password manager.");
    } catch {
      setFeedback("Use Show password to copy it manually.");
    }
  }

  return (
    <>
      <label>
        New password
        <input
          ref={first}
          name="password"
          type={visible ? "text" : "password"}
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          onInput={clearHint}
          required
        />
        {!generated && (
          <span className="hint">Use at least 12 characters.</span>
        )}
      </label>
      <div className="inlineActions">
        {generated ? (
          <>
            <button
              type="button"
              className="linkBtn"
              disabled={pending}
              onClick={copy}
            >
              Copy password
            </button>
            <button
              type="button"
              className="linkBtn"
              disabled={pending}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Hide password" : "Show password"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="linkBtn"
            disabled={pending}
            onClick={generate}
          >
            Generate strong password
          </button>
        )}
        {feedback && <span role="status">{feedback}</span>}
      </div>
      <label>
        Confirm new password
        <input
          ref={repeat}
          name="repeat"
          type="password"
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          onInput={clearHint}
          required
        />
      </label>
    </>
  );
}
