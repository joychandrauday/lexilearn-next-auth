/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // Legacy typo URL seen in the wild and in old sitemaps.
      { source: '/bangla/bagdhhara', destination: '/bangla/baghdhara', permanent: true },
      // Duplicate overview alias consolidated into /bank-ad-60 (Phase 5 IA).
      { source: '/bank-ad-60/dashboard', destination: '/bank-ad-60', permanent: true },
    ];
  },
  experimental: {
    // Tree-shake the big icon/component libraries (Lighthouse: unused JS / bootup time).
    optimizePackageImports: ['antd', '@ant-design/icons', 'lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Credentials', value: 'true' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET,OPTIONS,PATCH,DELETE,POST,PUT' },
          { key: 'Access-Control-Allow-Headers', value: 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization' },
        ],
      },
    ];
  },
};

export default nextConfig;
