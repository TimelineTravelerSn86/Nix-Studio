import type { NextConfig } from 'next';

const backend = process.env.BACKEND_URL;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compress: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  experimental: {
    proxyTimeout: 120_000,
    // Next 15 name. In Next 16 this becomes proxyClientMaxBodySize.
    middlewareClientMaxBodySize: '70mb',
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async rewrites() {
    if (!backend) return [];
    const trimmed = backend.replace(/\/+$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${trimmed}/api/:path*`,
      },
    ];
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, { dev }) => {
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
