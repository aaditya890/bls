import { base, live } from "../config/site";
import { pages } from "../config/content";
import { catalogue } from "../lib/site";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return live
    ? [
        ...Object.keys(pages),
        ...(await catalogue()).map((s) => "services/" + s.slug),
      ].map((path) => ({ url: base + "/" + path }))
    : [];
}
