import {
  BASE_URL,
  renderSitemapIndexXml,
  xmlResponse,
} from '../../lib/seo/sitemaps';

export const revalidate = 3600;

export async function GET() {
  const nowIso = new Date().toISOString();
  const sitemaps = [
    { loc: `${BASE_URL}/sitemaps/pages.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/topics.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/papers.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/circulars.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/today.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/concepts.xml`, lastmod: nowIso },
    { loc: `${BASE_URL}/sitemaps/news.xml`, lastmod: nowIso },
  ];
  return xmlResponse(renderSitemapIndexXml(sitemaps));
}
