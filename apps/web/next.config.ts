import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    const api = (process.env.API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '');
    return [
      { source: '/api/orders/:path*', destination: `${api}/orders/:path*` },
      { source: '/api/gallery', destination: `${api}/catalog/templates/gallery` },
      { source: '/api/studio-designs', destination: `${api}/studio-designs` },
      { source: '/api/template-production/:id', destination: `${api}/catalog/templates/:id/production` },
      { source: '/api/profiles/:path*', destination: `${api}/profiles/:path*` },
      { source: '/api/profiles', destination: `${api}/profiles` },
    ];
  },
};

export default nextConfig;
