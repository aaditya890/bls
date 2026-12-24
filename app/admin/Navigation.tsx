"use client";
import Link, { useLinkStatus } from "next/link";
import { useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { href } from "./model";

export function ExpenseGroupSelect({
  groups,
  selected,
  page,
}: {
  groups: { id: string; name: string }[];
  selected: string;
  page: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      className="groupSelect"
      aria-label="Filter by expense group"
      disabled={pending}
      aria-busy={pending}
      key={selected}
      defaultValue={selected}
      onChange={(e) => {
        const url = href("expenses", {
          group: e.currentTarget.value,
          groups: String(page),
        });
        start(() => router.push(url, { scroll: false }));
      }}
    >
      <option value="">All expenses</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
    </select>
  );
}

function Progress() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span className="routeProgress" role="status" aria-label="Loading" />
  ) : null;
}
export function PanelLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      prefetch={false}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey)
          event.currentTarget
            .closest<HTMLDialogElement>("dialog.drawer")
            ?.close();
      }}
    >
      {children}
      <Progress />
    </Link>
  );
}
