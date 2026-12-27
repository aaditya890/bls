export default {
  poweredByHeader: false,
  // Written into the build. The sitemap dates its pages from this, because a
  // server that restarts would otherwise give every page a new date.
  env: { BUILD_DATE: new Date().toISOString() },
  images: {
    deviceSizes: [480, 640, 750, 828, 960, 1080, 1200, 1440, 1920, 2048, 3840],
    imageSizes: [32, 48, 64, 96, 128, 160, 256, 384],
  },
  devIndicators: false,
  // Left on, every page under app/(public)/[section] carries the names of the
  // folders beside it, and one of them is the workspace's address.
  experimental: { optimisticRouting: false },
  async redirects() {
    const aliases = [
      "blisssparaipur.in",
      "www.blisssparaipur.in",
      "www.blisssparaipur.com",
    ];
    const domains = aliases.map((domain) => ({
      source: "/:path*",
      has: [{ type: "host", value: domain.replaceAll(".", "\\.") }],
      destination: "https://blisssparaipur.com/:path*",
      permanent: true,
    }));
    const maintenance =
      process.env.MAINTENANCE_MODE !== "true"
        ? []
        : ["/about", "/services/:path*", "/gallery", "/contact"].map(
            (source) => ({ source, destination: "/", permanent: false }),
          );
    return [...domains, ...maintenance];
  },
  async headers() {
    return [
      {
        // Spa photography, film and audio keep their names across releases, so
        // a returning visitor re-downloads nothing for a month. Rename a file
        // when a replacement has to reach everyone at once.
        source: "/bliss/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=31536000",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/bliss-admin-00/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
