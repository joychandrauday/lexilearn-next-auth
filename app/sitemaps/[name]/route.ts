import {
  getCircularsSitemapEntries,
  getConceptsSitemapEntries,
  getNewsSitemapEntries,
  getPagesSitemapEntries,
  getPapersSitemapEntries,
  getTodaySitemapEntries,
  getTopicsSitemapEntries,
  renderUrlSetXml,
  xmlResponse,
} from '../../../lib/seo/sitemaps';

export const revalidate = 3600;

const SITEMAP_LOADERS: Record<string, () => Promise<import('../../../lib/seo/sitemaps').SitemapUrlEntry[]>> = {
  'pages.xml': getPagesSitemapEntries,
  'topics.xml': getTopicsSitemapEntries,
  'papers.xml': getPapersSitemapEntries,
  'circulars.xml': getCircularsSitemapEntries,
  'today.xml': getTodaySitemapEntries,
  'concepts.xml': getConceptsSitemapEntries,
  'news.xml': getNewsSitemapEntries,
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  const loader = SITEMAP_LOADERS[name];
  if (!loader) {
    return new Response('Not Found', { status: 404 });
  }
  const entries = await loader();
  return xmlResponse(renderUrlSetXml(entries));
}
