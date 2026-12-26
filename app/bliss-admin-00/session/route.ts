import { cookies } from "next/headers";
import { ownerClient, key, cookieOptions } from "../../admin/owner";

export async function GET() {
  const db = await ownerClient();
  const result = db ? await db.rpc("panel_access") : null;
  const offline =
    result?.error &&
    (result.status === 0 || result.status === 429 || result.status >= 500);
  const active = !!result?.data?.role;
  if (db && !offline && !active)
    (await cookies()).set(key, "", { ...cookieOptions, maxAge: 0 });
  return new Response(null, {
    status: active ? 204 : offline ? 503 : 401,
    headers: { "Cache-Control": "private, no-store" },
  });
}
