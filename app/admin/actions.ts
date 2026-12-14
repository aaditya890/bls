"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { client } from "../../lib/supabase";
const secure = process.env.NODE_ENV === "production";
const key = secure ? "__Host-bls" : "bls-dev";
export async function sessions() {
  const token = (await cookies()).get(key)?.value;
  const db = token && client(token);
  if (!db) return [];
  const { data, error } = await db.rpc("owner_sessions");
  return error
    ? []
    : (data as { sid: string; started: string; current_device: boolean }[]);
}
export async function login(form: FormData) {
  const db = client();
  const fail = () => redirect("/admin?error=login");
  if (!db) return fail();
  const email = String(form.get("email")).trim(),
    password = String(form.get("password")),
    code = String(form.get("code"));
  if (!/^\d{6}$/.test(code) || password.length > 512) return fail();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  const factor = data.user?.factors?.find(
    (f) => f.status === "verified" && f.factor_type === "totp",
  );
  if (error || !factor) return fail();
  const result = await db.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code,
  });
  const token = result.data?.access_token;
  if (!token || result.error) return fail();
  const check = await client(token)!.rpc("active_owner");
  if (check.error || check.data !== true) return fail();
  (await cookies()).set(key, token, {
    secure,
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 900,
  });
  redirect("/admin");
}
export async function revoke(form: FormData) {
  const jar = await cookies();
  const token = jar.get(key)?.value;
  const target = String(form.get("sid"));
  const device = (await sessions()).find((s) => s.sid === target);
  if (!token || !device) redirect("/admin?error=session");
  const result = await client(token)!.rpc("end_session", { target });
  if (result?.data !== true) redirect("/admin?error=session");
  if (device.current_device) jar.delete(key);
  redirect("/admin");
}
