import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Only /api/ is disallowed. Auth/private pages are deliberately NOT
      // disallowed here: crawlers must fetch them to see their
      // noindex,nofollow metadata / X-Robots-Tag header.
      disallow: ['/api/'],
    },
    sitemap: [
      'https://growwithowl.com/sitemap.xml',
      'https://growwithowl.com/sitemaps/pages.xml',
      'https://growwithowl.com/sitemaps/topics.xml',
      'https://growwithowl.com/sitemaps/papers.xml',
      'https://growwithowl.com/sitemaps/circulars.xml',
      'https://growwithowl.com/sitemaps/today.xml',
      'https://growwithowl.com/sitemaps/concepts.xml',
      'https://growwithowl.com/sitemaps/news.xml',
    ],
  };
}
