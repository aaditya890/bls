export default {
  poweredByHeader: false,
  async redirects() {
    return process.env.MAINTENANCE_MODE === "false"
      ? []
      : ["/about", "/services/:path*", "/gallery", "/contact"].map(
          (source) => ({ source, destination: "/", permanent: false }),
        );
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
