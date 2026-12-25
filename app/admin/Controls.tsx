"use client";
import { useId, useRef, useState, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { EyeIcon } from "@phosphor-icons/react/dist/csr/Eye";
import { ListIcon } from "@phosphor-icons/react/dist/csr/List";
import { TrashIcon } from "@phosphor-icons/react/dist/csr/Trash";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { manage } from "./manage";

// The panel's one dialog frame. It stays put while a form inside it is saving.
export function Dialog({
  open,
  onClose,
  title,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const saving = () => !!ref.current?.querySelector('form[aria-busy="true"]');
  const dismiss = () => {
    if (!saving()) ref.current?.close();
  };
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={className}
      onClose={(e) => {
        // Edits and payment forms can close inside the appointment viewer.
        if (e.target === e.currentTarget) onClose();
      }}
      onCancel={(e) => {
        if (saving()) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      {open && (
        <div className="dialogBody">
          <div className="bar">
            <h2 id={id}>{title}</h2>
            <button
              type="button"
              className="iconBtn"
              aria-label="Close"
              onClick={dismiss}
            >
              <XIcon size={19} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Modal({
  label,
  title,
  children,
  primary = false,
  mobile = false,
  action,
  shortLabel,
}: {
  label: string;
  title?: string;
  children: ReactNode;
  primary?: boolean;
  shortLabel?: string;
  mobile?: boolean;
  action?: "view" | "delete" | "edit" | "editPayment" | "deletePayment";
}) {
  const view = action === "view";
  const danger = action === "delete" || action === "deletePayment";
  const compact = action === "editPayment" || action === "deletePayment";
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={action || shortLabel ? label : undefined}
        className={
          (view
            ? "iconBtn viewVisit"
            : mobile
              ? "navtoggle"
              : primary
                ? "primary"
                : compact
                  ? "iconBtn miniAction"
                  : "outlineBtn") + (danger ? " danger" : "")
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {view ? (
          <EyeIcon size={18} weight="bold" aria-hidden />
        ) : mobile ? (
          <ListIcon size={22} />
        ) : action ? (
          <>
            {danger ? (
              <TrashIcon size={16} aria-hidden />
            ) : (
              <PencilSimpleIcon size={16} aria-hidden />
            )}
            {!compact && (
              <span className="actionLabel">{danger ? "Delete" : "Edit"}</span>
            )}
          </>
        ) : shortLabel ? (
          <>
            <span className="fullLabel">{label}</span>
            <span className="shortLabel">{shortLabel}</span>
          </>
        ) : (
          label
        )}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title ?? label}
        className={view ? "visitDialog" : mobile ? "drawer" : ""}
      >
        {children}
      </Dialog>
    </>
  );
}
// Some mobile browsers expose getRandomValues but not randomUUID.
function newRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

// React's pending render may arrive after another submit event. Lock immediately,
// and reuse the same request ID for retries while this form stays open.
export function useSave() {
  const locked = useRef(false);
  const request = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  function begin(form: HTMLFormElement) {
    if (locked.current) return null;
    const data = new FormData(form);
    request.current ??= newRequestId();
    data.set("requestId", request.current);
    locked.current = true;
    setBusy(true);
    return data;
  }
  function finish() {
    locked.current = false;
    setBusy(false);
  }
  return { busy, begin, finish };
}

export function done(form: HTMLFormElement, notice: string) {
  form.closest("dialog")?.close();
  window.dispatchEvent(new CustomEvent("spa-saved", { detail: notice }));
}
export function Toast() {
  const [text, set] = useState("");
  useEffect(() => {
    let timeout: number;
    function show(event: Event) {
      set((event as CustomEvent<string>).detail);
      clearTimeout(timeout);
      timeout = window.setTimeout(() => set(""), 3500);
    }
    window.addEventListener("spa-saved", show);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("spa-saved", show);
    };
  }, []);
  return (
    <div role="status" className={text ? "saved" : ""}>
      {text}
    </div>
  );
}
export function Edit({
  kind,
  id,
  children,
  submit,
  notice,
  back,
  destructive = false,
}: {
  kind: string;
  id?: string;
  children?: ReactNode;
  submit: string;
  notice?: string;
  back?: string;
  destructive?: boolean;
}) {
  const { busy, begin, finish } = useSave();
  const [error, setError] = useState("");
  const router = useRouter();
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
          if (issue) {
            setError(issue);
            return;
          }
          done(form, notice ?? "Changes saved");
          if (back) router.replace(back);
        } catch {
          setError("Connection interrupted. Refresh before trying again.");
        } finally {
          finish();
        }
      }}
    >
      <input type="hidden" name="kind" value={kind} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
      {error && <p role="alert">{error}</p>}
      {destructive ? (
        <>
          <input type="hidden" name="intent" value="delete" />
          <div className="actions decision">
            <button
              type="button"
              className="outlineBtn"
              disabled={busy}
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="primary danger" disabled={busy}>
              {busy ? "Deleting…" : submit}
            </button>
          </div>
        </>
      ) : (
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : submit}
        </button>
      )}
    </form>
  );
}
