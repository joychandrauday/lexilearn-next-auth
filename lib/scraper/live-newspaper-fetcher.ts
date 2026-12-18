/**
 * Live Newspaper Fetcher for PrepOwl
 * Multi-source scraper for renowned Bangladeshi dailies (Bengali & English)
 * 
 * Sources:
 * 1. প্রথম আলো (Prothom Alo) - RSS Feed (Real-time XML)
 * 2. The Daily Star - Today's News, Business & Editorial
 * 3. The Financial Express - Economy & Banking
 * 4. The Business Standard (TBS News) - Economy & National
 */

export interface RawArticleItem {
  title: string;
  url: string;
  summary?: string;
  source: string;
  language: 'bn' | 'en';
  pubDate?: string;
  rawCategory?: string;
}

const DEFAULT_TIMEOUT_MS = 8000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 1. Fetch Prothom Alo via official RSS feed
 */
export async function fetchProthomAloNews(): Promise<RawArticleItem[]> {
  const articles: RawArticleItem[] = [];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    const res = await fetch('https://www.prothomalo.com/feed', {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return articles;

    const xml = await res.text();
    const itemRegex = /<item>(.*?)<\/item>/gs;
    let match;

    const relevantCategories = [
      'অর্থনীতি',
      'আপনার টাকা',
      'বাংলাদেশ',
      'রাজনীতি',
      'সম্পাদকীয়',
      'কলাম',
      'বিশ্লেষণ',
      'বিশ্ব',
      'বিজ্ঞান',
      'পরিবেশ',
      'উচ্চশিক্ষা',
      'নিয়োগ',
    ];

    while ((match = itemRegex.exec(xml)) !== null) {
      const itemXml = match[1];
      const titleMatch = /<title>(.*?)<\/title>/s.exec(itemXml);
      const linkMatch = /<link>(.*?)<\/link>/s.exec(itemXml);
      const descMatch = /<description>(.*?)<\/description>/s.exec(itemXml);
      const dateMatch = /<pubDate>(.*?)<\/pubDate>/s.exec(itemXml);

      // Collect categories
      const catRegex = /<category>(.*?)<\/category>/gs;
      const cats: string[] = [];
      let catMatch;
      while ((catMatch = catRegex.exec(itemXml)) !== null) {
        cats.push(stripHtml(catMatch[1]));
      }

      const title = stripHtml(titleMatch?.[1] || '');
      const link = (linkMatch?.[1] || '').trim();
      const summary = stripHtml(descMatch?.[1] || '');
      const pubDate = dateMatch?.[1] || '';

      if (title && link.startsWith('http')) {
        const isExamRelevant =
          cats.length === 0 || cats.some((c) => relevantCategories.includes(c));

        if (isExamRelevant) {
          articles.push({
            title,
            url: link,
            summary,
            source: 'প্রথম আলো',
            language: 'bn',
            pubDate,
            rawCategory: cats.join(', '),
          });
        }
      }
    }
  } catch (err: any) {
    console.warn('Prothom Alo RSS fetch warning:', err?.message || err);
  }

  return articles;
}

/**
 * Deterministically classify article content type from source URL and section/category.
 */
export function inferArticleContentType(
  url: string,
  rawCategory?: string
): 'news' | 'opinion' | 'treatise' {
  const u = (url || '').toLowerCase();
  const c = (rawCategory || '').toLowerCase();
  if (u.includes('/treatise') || u.includes('/onnoalo/') || u.includes('/essay') || c.includes('প্রবন্ধ')) {
    return 'treatise';
  }
  if (
    u.includes('/opinion/') ||
    u.includes('/column/') ||
    u.includes('/editorial/') ||
    u.includes('/views/') ||
    c.includes('মতামত') ||
    c.includes('কলাম') ||
    c.includes('সম্পাদকীয়') ||
    c.includes('opinion')
  ) {
    return 'opinion';
  }
  return 'news';
}

/**
 * 2. Fetch The Daily Star via official RSS feeds (business, bangladesh, opinion, world)
 */
export async function fetchDailyStarNews(): Promise<RawArticleItem[]> {
  const articles: RawArticleItem[] = [];
  const seen = new Set<string>();
  const rssFeeds: Array<{ url: string; rawCategory: string }> = [
    { url: 'https://www.thedailystar.net/business/rss.xml', rawCategory: 'economy' },
    { url: 'https://www.thedailystar.net/news/bangladesh/rss.xml', rawCategory: 'national' },
    { url: 'https://www.thedailystar.net/news/world/rss.xml', rawCategory: 'international' },
    { url: 'https://www.thedailystar.net/opinion/rss.xml', rawCategory: 'opinion' },
  ];

  const skipKeywords = [
    'cricket',
    'football',
    'movie',
    'film',
    'youtube',
    'ott',
    'bollywood',
    'entertainment',
  ];

  await Promise.allSettled(
    rssFeeds.map(async (feed) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
        const res = await fetch(feed.url, {
          headers: { 'User-Agent': USER_AGENT },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) return;

        const xml = await res.text();
        const itemRegex = /<item>([\s\S]*?)<\/item>/g;
        let match;
        while ((match = itemRegex.exec(xml)) !== null) {
          const itemXml = match[1];
          const title = stripHtml(/<title>([\s\S]*?)<\/title>/.exec(itemXml)?.[1] || '');
          const link = (/<link>([\s\S]*?)<\/link>/.exec(itemXml)?.[1] || '').trim();
          const summary = stripHtml(/<description>([\s\S]*?)<\/description>/.exec(itemXml)?.[1] || '');
          const pubDate = (/<pubDate>([\s\S]*?)<\/pubDate>/.exec(itemXml)?.[1] || '').trim();

          if (
            title.length > 15 &&
            link.startsWith('http') &&
            !seen.has(link) &&
            !skipKeywords.some((k) => title.toLowerCase().includes(k))
          ) {
            seen.add(link);
            articles.push({
              title,
              url: link,
              summary,
              source: 'The Daily Star',
              language: 'en',
              pubDate,
              rawCategory: feed.rawCategory,
            });
          }
        }
      } catch (err: any) {
        console.warn(`The Daily Star RSS (${feed.url}) warning:`, err?.message || err);
      }
    })
  );

  return articles;
}

/**
 * 3. The Financial Express endpoints currently return 404; disabled until a working RSS/API is available.
 */
export async function fetchFinancialExpressNews(): Promise<RawArticleItem[]> {
  return [];
}

/**
 * Master scraper: Fetch raw articles from all renowned newspapers
 */
export async function fetchMultiNewspaperRawArticles(): Promise<RawArticleItem[]> {
  const [prothomAlo, dailyStar, financialExpress] = await Promise.allSettled([
    fetchProthomAloNews(),
    fetchDailyStarNews(),
    fetchFinancialExpressNews(),
  ]);

  const allArticles: RawArticleItem[] = [];

  if (prothomAlo.status === 'fulfilled') {
    allArticles.push(...prothomAlo.value);
  }
  if (dailyStar.status === 'fulfilled') {
    allArticles.push(...dailyStar.value);
  }
  if (financialExpress.status === 'fulfilled') {
    allArticles.push(...financialExpress.value);
  }

  return allArticles;
}
