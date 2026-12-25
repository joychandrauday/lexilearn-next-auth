import { NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import NewsArchive from '../../../lib/models/NewsArchive';
import RapidBullet from '../../../lib/models/RapidBullet';
import { EconomicStat } from '../../../lib/models/EconomicStat';
import Circular from '../../../lib/models/Circular';
import Word from '../../../lib/models/Word';
import { bnDate, daysLeftFrom } from '../../../lib/circulars';
import { toBnDigits } from '../../../lib/bn-digits';

import { TickerItem, FALLBACK_TICKER_ITEMS } from '../../../lib/types/ticker';
export type { TickerItem };
export { FALLBACK_TICKER_ITEMS };

// In-memory cache for ultra-fast response (<5ms)
let cachedTickerPool: TickerItem[] | null = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 8 * 60 * 1000; // 8 minutes

export async function GET() {
  const now = Date.now();

  // Return memory cache if still valid
  if (cachedTickerPool && now - lastCacheTime < CACHE_TTL_MS) {
    return NextResponse.json(
      {
        success: true,
        cached: true,
        count: cachedTickerPool.length,
        items: cachedTickerPool,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  }

  try {
    await connectDb();
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

    const [circulars, recentNews, stats, words, bullets] = await Promise.all([
      Circular.find({ status: { $in: ['open', 'exam'] } })
        .sort({ deadline: 1 })
        .limit(2)
        .lean()
        .catch((e) => {
          console.warn('Ticker: Circular fetch warning', e);
          return [] as any[];
        }),
      NewsArchive.find({
        $or: [{ date: todayStr }, { date: { $lte: todayStr } }],
      })
        .sort({ date: -1, createdAt: -1 })
        .limit(3)
        .lean()
        .catch((e) => {
          console.warn('Ticker: News fetch warning', e);
          return [] as any[];
        }),
      EconomicStat.find({
        examRelevance: 'CRITICAL_HIGH',
        timeframe: { $exists: true, $ne: '', $not: /2020|2021|2022|2023|২৩-২৪/ },
      })
        .limit(2)
        .lean()
        .catch((e) => {
          console.warn('Ticker: Stat fetch warning', e);
          return [] as any[];
        }),
      Word.aggregate([
        { $match: { word: { $exists: true, $ne: '' } } },
        { $sample: { size: 1 } },
        { $project: { word: 1, partOfSpeech: 1, bangla: 1, meaning: 1 } },
      ]).catch((e) => {
        console.warn('Ticker: Vocab fetch warning', e);
        return [] as any[];
      }),
      RapidBullet.aggregate([
        { $sample: { size: 1 } },
        { $project: { categoryBn: 1, fact: 1, examTags: 1 } },
      ]).catch((e) => {
        console.warn('Ticker: Rapid bullet fetch warning', e);
        return [] as any[];
      }),
    ]);

    const tickerItems: TickerItem[] = [];

    // 1. Active Exam & Job Circulars FIRST
    for (const c of circulars as any[]) {
      const left = daysLeftFrom(c.deadline);
      const deadlineText = c.deadline
        ? `শেষ তারিখ: ${bnDate(c.deadline)}${left !== null ? ` (${left === 0 ? 'আজ শেষ দিন' : `${toBnDigits(left)} দিন বাকি`})` : ''}`
        : `যাচাই: ${bnDate(c.lastCheckedAt)}`;
      tickerItems.push({
        id: `circular-${c._id}`,
        type: 'news',
        badge: 'নিয়োগ সার্কুলার',
        badgeColor: 'rose',
        title: `${c.organisation}: ${c.titleBn}`,
        detail: deadlineText,
        redirectUrl: '/circulars',
        secondaryInfo: deadlineText,
      });
    }

    // 2. Fetch Today's / Recent News Takeaways (always dated)
    for (const item of recentNews as any[]) {
      tickerItems.push({
        id: `news-${item._id}`,
        type: 'news',
        badge: 'আজকের পত্রিকা',
        badgeColor: 'blue',
        title: item.title,
        detail: item.examTakeaway || item.summary,
        redirectUrl: '/news-archive',
        secondaryInfo: `${item.source || 'প্রথম আলো'} · ${toBnDigits(item.date)}`,
      });
    }

    // 3. Fetch Benchmark Economic Stats
    for (const s of stats as any[]) {
      tickerItems.push({
        id: `stat-${s._id}`,
        type: 'stat',
        badge: 'ফোকাস রাইটিং ডাটা',
        badgeColor: 'amber',
        title: `${s.titleBn} (${toBnDigits(s.timeframe)})`,
        detail: `${s.benchmarkDataBn} — ${s.examTipBn || s.source}`,
        redirectUrl: '/focus-writing/stat-vault',
        secondaryInfo: `${toBnDigits(s.timeframe)} · ${s.source || 'অর্থনীতি তথ্য'}`,
      });
    }

    // 4. Max 1 High-Yield Vocab Word
    for (const w of words as any[]) {
      const cleanBangla = (w.bangla || '')
        .split('\n')
        .filter((line: string) => !line.includes('উচ্চারণ') && !line.includes('আধ্বব') && !line.includes('ইংরেজি'))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 100);

      tickerItems.push({
        id: `vocab-${w._id}`,
        type: 'vocab',
        badge: 'রিভিশন শব্দ',
        badgeColor: 'emerald',
        title: `${w.word} (${w.partOfSpeech || 'word'})`,
        detail: cleanBangla || w.meaning?.slice(0, 120) || 'গুরুত্বপূর্ণ ভোকাবুলারি',
        redirectUrl: '/high-frequency-333',
        secondaryInfo: 'Barron 333 · চিরসবুজ',
      });
    }

    // 5. Max 1 Evergreen Rapid Bullet
    for (const b of bullets as any[]) {
      tickerItems.push({
        id: `bullet-${b._id}`,
        type: 'bullet',
        badge: b.categoryBn || 'সংবিধান পয়েন্ট',
        badgeColor: 'emerald',
        title: b.categoryBn ? `${b.categoryBn} ফ্যাক্ট` : 'পরীক্ষার পয়েন্ট',
        detail: b.fact,
        redirectUrl: '/daily-capsule',
        secondaryInfo: `${b.examTags?.[0] || 'বিসিএস ও ব্যাংক'} · চিরসবুজ`,
      });
    }

    // Combine or use fallback if needed — keep priority order (circulars & news first)
    const finalPool = tickerItems.length >= 3 ? tickerItems : FALLBACK_TICKER_ITEMS;

    cachedTickerPool = finalPool;
    lastCacheTime = now;

    return NextResponse.json(
      {
        success: true,
        cached: false,
        count: finalPool.length,
        items: finalPool,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error: any) {
    console.error('GET /api/ticker error:', error);
    return NextResponse.json({
      success: true,
      fallback: true,
      count: FALLBACK_TICKER_ITEMS.length,
      items: FALLBACK_TICKER_ITEMS,
    });
  }
}
