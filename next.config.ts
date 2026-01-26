import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Turbopack is enabled via the --turbopack flag in dev script
  // Additional configuration can be added here
  // Enable typed routes for better type safety
  typedRoutes: true,
};

export default nextConfig;
