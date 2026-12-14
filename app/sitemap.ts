import { base, live, catalogue, pages } from "../lib/site";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return live
    ? [
        ...Object.keys(pages),
        ...(await catalogue()).map((s) => "services/" + s.slug),
      ].map((path) => ({ url: base + "/" + path }))
    : [];
}
