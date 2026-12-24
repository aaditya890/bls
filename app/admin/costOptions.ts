"use server";
import { workspace } from "./owner";
import { size } from "./paging";

export type CostOption = {
  id: string;
  name: string;
  code: number;
  group_id?: string;
  expense_groups?: { name: string; code?: number } | null;
};

export async function costOptions(
  kind: "group" | "expense_name",
  page: number,
) {
  if (
    !["group", "expense_name"].includes(kind) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 1000000
  )
    throw Error("Invalid page");
  const db = await workspace("expenses");
  if (!db) throw Error("Access unavailable");
  const start = (page - 1) * size;
  const result = await db
    .from(kind === "group" ? "expense_groups" : "expense_names")
    .select(
      kind === "group"
        ? "id,name,code"
        : "id,name,code,group_id,expense_groups(name,code)",
    )
    .order("name")
    .order("id")
    .range(start, start + size);
  if (result.error) throw Error("Unable to load expense options");
  return {
    items: result.data.slice(0, size) as unknown as CostOption[],
    page,
    more: result.data.length > size,
  };
}
export type CostPage = Awaited<ReturnType<typeof costOptions>>;
