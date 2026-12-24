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

export function OwnerPasswordFields({ field }: { field: string }) {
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
          className={field}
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
          <span className="text-sm opacity-80">
            Use at least 12 characters.
          </span>
        )}
      </label>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {generated ? (
          <>
            <button
              type="button"
              className="underline underline-offset-4"
              disabled={pending}
              onClick={copy}
            >
              Copy password
            </button>
            <button
              type="button"
              className="underline underline-offset-4"
              disabled={pending}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Hide password" : "Show password"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="underline underline-offset-4"
            disabled={pending}
            onClick={generate}
          >
            Generate strong password
          </button>
        )}
        {feedback && (
          <span role="status" className="basis-full">
            {feedback}
          </span>
        )}
      </div>
      <label>
        Confirm new password
        <input
          ref={repeat}
          className={field}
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
