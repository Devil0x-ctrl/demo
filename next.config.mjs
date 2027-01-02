const securityHeaders = [
  // Nobody can place this app inside another site to trick people into clicking.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Private links stay out of search engines, shared caches and other sites' logs.
        source: "/:kind(i|p|home)/:token",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/dashboard", destination: "/dashboard/hr", permanent: false },
      { source: "/dashboard/invoice", destination: "/dashboard/hr/invoices", permanent: false },
      // Sample pages that came with the design template. They are not part of this product.
      { source: "/dashboard/:sample((?!hr$|hr/).*)", destination: "/dashboard/hr", permanent: false },
      { source: "/:sample(mail|chat)", destination: "/dashboard/hr", permanent: false },
      { source: "/auth/v1/:page", destination: "/auth/v2/:page", permanent: false },
    ];
  },
};

export default nextConfig;
