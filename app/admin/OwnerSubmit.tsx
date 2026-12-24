"use client";
import { SignOutIcon } from "@phosphor-icons/react/dist/csr/SignOut";
import { useFormStatus } from "react-dom";

import { useRef, useEffect, type ReactNode, type RefObject } from "react";

function ResetLock({ lock }: { lock: RefObject<boolean> }) {
  const { pending } = useFormStatus();
  useEffect(() => {
    if (!pending) lock.current = false;
  }, [lock, pending]);
  return null;
}
export function OwnerForm({
  children,
  className,
  action,
}: {
  children: ReactNode;
  className?: string;
  action: (form: FormData) => Promise<void>;
}) {
  const lock = useRef(false);
  return (
    <form
      className={className}
      action={action}
      onSubmit={(e) => {
        if (lock.current) {
          e.preventDefault();
          return;
        }
        lock.current = true;
      }}
    >
      <ResetLock lock={lock} />
      {children}
    </form>
  );
}
export function OwnerSubmit({
  children,
  busy,
  className,
  icon = false,
}: {
  children: string;
  busy: string;
  className: string;
  icon?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={icon ? children : undefined}
      title={icon ? children : undefined}
      aria-busy={pending}
      className={className + " disabled:cursor-wait disabled:opacity-70"}
    >
      {icon ? <SignOutIcon size={21} /> : pending ? busy : children}
    </button>
  );
}
