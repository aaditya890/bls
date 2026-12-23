import { unstable_cache } from "next/cache";
import { client } from "../../../lib/supabase";
import { readServices } from "../../../lib/site";

// Reuse only public choices. Every submission rechecks publication in Supabase.
// The admin's menu action invalidates this tag when a treatment changes.
const choices = unstable_cache(
  async () => {
    const db = client();
    if (!db)
      return (await readServices()).map(({ slug, title }) => ({ slug, title }));
    const { data, error } = await db
      .from("services")
      .select("slug,title")
      .eq("published", true)
      .order("display_order")
      .order("title")
      .order("slug")
      .abortSignal(AbortSignal.timeout(5000));
    if (error) throw Error("Service choices unavailable");
    return data;
  },
  ["booking-choices-v1", process.env.SUPABASE_URL ?? "offline"],
  { revalidate: 15, tags: ["spa-services"] },
);
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function GET() {
  try {
    return Response.json(await choices(), { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
