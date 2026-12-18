import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import DailyData from '@/lib/models/DailyData';
import NewsArchive from '@/lib/models/NewsArchive';
import Circular from '@/lib/models/Circular';
import FeedPost from '@/lib/models/FeedPost';
import QuestionBankItem from '@/lib/models/QuestionBank';
import TopicNote from '@/lib/models/TopicNote';
import MathFormulaVault from '@/lib/models/MathFormulaVault';
import AdminAuditLog from '@/lib/models/AdminAuditLog';
import AdminSetting from '@/lib/models/AdminSetting';
import { apiError, apiOk, requireAdminApi } from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

async function getLatestTimestamp(model: mongoose.Model<any>, field = 'updatedAt') {
  const doc = await model
    .findOne({})
    .sort({ [field]: -1 })
    .select(field)
    .lean();
  return doc ? (doc as any)[field] : null;
}

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const t0 = Date.now();
  try {
    await connectDb();
    await mongoose.connection.db?.admin().ping();
    const dbPingMs = Date.now() - t0;

    const [
      lastDailyData,
      lastNews,
      lastCircular,
      lastFeed,
      lastQuestion,
      lastNote,
      lastTrick,
      lastAudit,
      cronLock,
      latestNewsDateDoc,
    ] = await Promise.all([
      getLatestTimestamp(DailyData),
      getLatestTimestamp(NewsArchive, 'createdAt'),
      getLatestTimestamp(Circular),
      getLatestTimestamp(FeedPost),
      getLatestTimestamp(QuestionBankItem),
      getLatestTimestamp(TopicNote),
      getLatestTimestamp(MathFormulaVault),
      getLatestTimestamp(AdminAuditLog, 'createdAt'),
      AdminSetting.findOne({ key: 'newspaper_scraping_lock' }).select('value updatedAt').lean(),
      NewsArchive.findOne({}).sort({ date: -1, createdAt: -1 }).select('date createdAt').lean(),
    ]);

    return apiOk({
      status: 'healthy',
      actor: auth.ctx.actor,
      scopes: auth.ctx.scopes,
      dbPingMs,
      serverTimeUtc: new Date().toISOString(),
      lastWrites: {
        dailyData: lastDailyData,
        news: lastNews,
        circulars: lastCircular,
        feed: lastFeed,
        questionBank: lastQuestion,
        notes: lastNote,
        examTricks: lastTrick,
        auditLog: lastAudit,
      },
      newsCron: {
        latestArchiveDate: (latestNewsDateDoc as any)?.date || null,
        latestArchiveCreatedAt: (latestNewsDateDoc as any)?.createdAt || null,
        lockState: (cronLock as any)?.value || 'idle',
        lockUpdatedAt: (cronLock as any)?.updatedAt || null,
      },
    });
  } catch (error: any) {
    return apiError(`Health check failed: ${error.message || 'DB error'}`, 500);
  }
}
