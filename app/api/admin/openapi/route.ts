import { NextRequest } from 'next/server';
import { apiOk, requireAdminApi } from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'OwlPrep Admin Data API',
      version: '1.0.0',
      description:
        'Authenticated daily DB update API for OwlPrep (growwithowl.com). Auth via x-owlprep-key header.',
    },
    servers: [{ url: 'https://growwithowl.com' }],
    security: [{ OwlPrepKey: [] }],
    components: {
      securitySchemes: {
        OwlPrepKey: {
          type: 'apiKey',
          in: 'header',
          name: 'x-owlprep-key',
        },
      },
      schemas: {
        Envelope: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            data: { nullable: true },
            error: { nullable: true },
          },
        },
      },
    },
    paths: {
      '/api/admin/health': {
        get: { summary: 'DB ping, last writes per collection, cron status' },
      },
      '/api/admin/daily-data': {
        get: { summary: 'Get by (date, type) or paginated list' },
        post: { summary: 'Upsert by (date, type): today|capsule|pack|circular|post-log|daily10' },
        delete: { summary: 'Soft-delete (or hard=1 with admin scope)' },
      },
      '/api/admin/circulars': {
        get: { summary: 'Paginated circulars list' },
        post: { summary: 'Upsert circular by (org, noticeNo); sourceUrl + lastCheckedAt required' },
        patch: { summary: 'Update status/deadline/examDate/lastCheckedAt' },
        delete: { summary: 'Soft-close (or hard=1 with admin scope)' },
      },
      '/api/admin/news': {
        get: { summary: 'Paginated news archive by date' },
        post: { summary: 'Upsert verified news/opinion/treatise by sourceUrl' },
      },
      '/api/admin/feed': {
        get: { summary: 'Paginated feed posts by status/type' },
        post: { summary: 'Create feed post draft (MCQ requires 4 options + explanation)' },
        patch: { summary: 'Approve/unpublish or fix MCQ/vocab data' },
      },
      '/api/admin/daily-10': {
        get: { summary: 'Get Daily-10 set by date or paginated list' },
        post: { summary: 'Upsert 10-question Daily-10 set' },
        patch: { summary: 'Publish/unpublish Daily-10 set' },
      },
      '/api/admin/live-mocks': {
        get: { summary: 'List scheduled 20Q live mocks or fetch announcement + stats' },
        post: { summary: 'Schedule/publish 20Q live mock (Asia/Dhaka) and sync post-log announcement' },
        patch: { summary: 'Update live mock schedule/status' },
        delete: { summary: 'Cancel live mock (or hard=1 with admin scope)' },
      },
      '/api/admin/editorial-quiz': {
        get: { summary: 'Get 5Q editorial quiz by date or paginated list + FB Page post data' },
        post: { summary: 'Publish 5Q editorial numbers quiz (unlocks next morning 06:00 +06)' },
        patch: { summary: 'Update quiz status or unlockAt' },
      },
      '/api/admin/weekly-written': {
        get: { summary: 'Get weekly focus-writing prompt by weekKey or paginated list' },
        post: { summary: 'Publish weekly focus-writing prompt with model answer & rubric' },
        patch: { summary: 'Update weekly written prompt status or content' },
      },
      '/api/admin/question-bank': {
        get: { summary: 'Published counts by subject/track + optional paginated list' },
        post: { summary: 'Batch import validated questions (dedup by sourceId/hash)' },
      },
      '/api/admin/notes': {
        get: { summary: 'Paginated TopicNotes or mock TestSet metadata' },
        post: { summary: 'Upsert TopicNote by (topicKey, categorySlug)' },
        patch: { summary: 'Transition draft->published or update content' },
      },
      '/api/admin/exam-tricks': {
        get: { summary: 'Paginated math formula/exam-tricks topics' },
        post: { summary: 'Upsert formula topic with balanced-delimiter validation' },
        patch: { summary: 'Update formula topic' },
      },
      '/api/admin/leads': {
        get: { summary: 'Counts and masked recent leads (no PII export for Muse key)' },
      },
      '/api/admin/openapi': {
        get: { summary: 'OpenAPI 3.1 JSON specification (auth required)' },
      },
    },
  };

  return apiOk(spec);
}
