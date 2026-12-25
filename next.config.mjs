/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // www -> apex (301) is handled in proxy.ts: config redirects run before
      // proxy and `permanent: true` there emits 308, not the required 301.
      // Legacy typo URL seen in the wild and in old sitemaps.
      { source: '/bangla/bagdhhara', destination: '/bangla/baghdhara', permanent: true },
      // Duplicate overview alias consolidated into /bank-ad-60 (Phase 5 IA).
      { source: '/bank-ad-60/dashboard', destination: '/bank-ad-60', permanent: true },
      // Legacy 404 / soft-404 aliases redirected to nearest live pages.
      { source: '/exam-tricks', destination: '/concept-lab', permanent: true },
      { source: '/exam-tricks/:slug', destination: '/concept-lab', permanent: true },
      { source: '/circular', destination: '/circulars', permanent: true },
      { source: '/news', destination: '/news-archive', permanent: true },
      { source: '/news/:date', destination: '/news-archive/:date', permanent: true },
      { source: '/syllabus', destination: '/prepare', permanent: true },
      { source: '/syllabi', destination: '/prepare', permanent: true },
      { source: '/prepare/bank', destination: '/prepare/combined-bank', permanent: true },
      { source: '/bcs', destination: '/prepare/bcs', permanent: true },
      { source: '/bank', destination: '/prepare/combined-bank', permanent: true },
      { source: '/ntrca', destination: '/prepare/ntrca', permanent: true },
      { source: '/primary', destination: '/prepare/primary', permanent: true },
      { source: '/vocab', destination: '/words', permanent: true },
      { source: '/vocabulary', destination: '/words', permanent: true },
      { source: '/writing', destination: '/focus-writing', permanent: true },
      { source: '/notes', destination: '/notebook', permanent: true },
      // Notes IA: /<track>/<subject>/notes (bank math moved 22 Dec 2026).
      { source: '/math/notes', destination: '/bank/math/notes', permanent: true },
      { source: '/math/notes/:topic', destination: '/bank/math/notes/:topic', permanent: true },
      { source: '/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/terms-of-service', destination: '/terms', permanent: true },
      { source: '/contact', destination: '/about', permanent: true },
      { source: '/bn/contact', destination: '/about', permanent: true },
    ];
  },
  experimental: {
    // Tree-shake the big icon/component libraries (Lighthouse: unused JS / bootup time).
    optimizePackageImports: ['antd', '@ant-design/icons', 'lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/:asset(icon-192\\.png|icon-512\\.png|iconflat\\.png|og-image\\.png)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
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
