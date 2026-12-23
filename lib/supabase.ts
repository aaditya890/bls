import "server-only";
import { createClient } from "@supabase/supabase-js";
// Only for reads and booking RPCs with server-side duplicate protection.
// PostgREST reports network failures as status 0. Leave validation and rate limits alone.
export async function retryBookingConnection<T extends { status: number }>(
  run: (signal: AbortSignal) => PromiseLike<T>,
) {
  const first = await run(AbortSignal.timeout(5500));
  if (![0, 502, 503, 504, 520].includes(first.status)) return first;
  await new Promise((resolve) => setTimeout(resolve, 300));
  return await run(AbortSignal.timeout(5500));
}

export function client(token?: string) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          cache: "no-store",
          signal: init?.signal
            ? AbortSignal.any([init.signal, AbortSignal.timeout(12000)])
            : AbortSignal.timeout(12000),
        }),
    },
  });
}
