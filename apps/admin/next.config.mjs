/** @type {import('next').NextConfig} */
const apiInternal = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

/** Same rules as the shop: own scripts/styles/API only (antd and Next need inline), media previews from any HTTPS host. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  // videos are uploaded straight to the API host (lib/siteUpload.ts: admin.mermok.de -> api.mermok.de), not via /api/v1
  "connect-src 'self' https://api.mermok.de",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');

const nextConfig = {
  // Standalone output is used in Docker (Linux); Windows needs symlink rights for it.
  output: process.env.NEXT_STANDALONE === 'true' ? 'standalone' : undefined,
  poweredByHeader: false,
  transpilePackages: ['@refinedev/antd'],
  // Staff cookies stay first-party: the dashboard talks to the API through its own origin.
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiInternal}/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ];
  },
};

export default nextConfig;
