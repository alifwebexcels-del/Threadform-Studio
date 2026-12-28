import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    return [{ source: '/api/orders/:path*', destination: `${(process.env.API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '')}/orders/:path*` }];
  },
};

export default nextConfig;
