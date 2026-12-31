import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    const api = (process.env.API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '');
    return [
      { source: '/api/catalog/:path*', destination: `${api}/catalog/:path*` },
      { source: '/api/studio-designs/:path*', destination: `${api}/studio-designs/:path*` },
      { source: '/api/user-directory/:path*', destination: `${api}/user-directory/:path*` },
    ];
  },
};

export default nextConfig;
