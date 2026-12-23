export default {
  poweredByHeader: false,
  images: {
    deviceSizes: [480, 640, 750, 828, 960, 1080, 1200, 1440, 1920, 2048, 3840],
    imageSizes: [32, 48, 64, 96, 128, 160, 256, 384],
  },
  devIndicators: false,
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
        source: "/admin/:path*",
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
