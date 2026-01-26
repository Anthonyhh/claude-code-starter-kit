import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Turbopack is enabled via the --turbopack flag in dev script
  // Enable typed routes for better type safety
  typedRoutes: true,

  // Enable strict mode for React
  reactStrictMode: true,

  // Security and performance headers
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Enable DNS prefetching for faster navigation
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
        ],
      },
      // Cache static assets aggressively
      {
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },

  // Redirect HTTP to HTTPS in production
  async redirects() {
    // Only apply in production
    if (process.env.NODE_ENV !== 'production') {
      return [];
    }

    return [
      // Redirect HTTP to HTTPS (for non-Vercel deployments)
      {
        source: '/:path*',
        has: [
          {
            type: 'header',
            key: 'x-forwarded-proto',
            value: 'http',
          },
        ],
        destination: 'https://:host/:path*',
        permanent: true,
      },
    ];
  },

  // Webpack configuration for edge compatibility
  webpack: (config) => {
    // Required for some crypto operations
    config.resolve.fallback = {
      ...config.resolve.fallback,
      crypto: false, // Use native crypto in Node.js, not polyfill
    };
    return config;
  },

  // Disable x-powered-by header (security through obscurity)
  poweredByHeader: false,

  // Image configuration for security
  images: {
    // Only allow images from trusted domains
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.in',
      },
    ],
  },
};

export default nextConfig;
