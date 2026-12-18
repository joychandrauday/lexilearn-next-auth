import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin/'],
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
