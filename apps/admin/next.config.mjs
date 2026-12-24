/** @type {import('next').NextConfig} */
const apiInternal = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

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
          { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
