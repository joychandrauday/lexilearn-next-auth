import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { ZodError } from 'zod';
import { connectDb } from '@/lib/db';
import AdminAuditLog from '@/lib/models/AdminAuditLog';
import { auth } from '@/lib/auth';
import { isAdminIdentity } from '@/lib/config/admin';

export type AdminScope = 'read' | 'daily-write' | 'content-write' | 'admin';

export interface AdminAuthContext {
  actor: string;
  scopes: AdminScope[];
  keyType: 'admin' | 'muse' | 'read';
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 120;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function safeCompare(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function apiOk<T>(data: T, status = 200, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: true, data, error: null, ...(extra || {}) }, { status });
}

export function apiError(
  error: string | { message: string; fields?: Record<string, string[]> },
  status = 400
) {
  return NextResponse.json({ ok: false, data: null, error }, { status });
}

export function zodErrorResponse(err: ZodError, status = 400) {
  const flat = err.flatten();
  const fields: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(flat.fieldErrors)) {
    if (Array.isArray(v) && v.length > 0) fields[k] = v;
  }
  if (flat.formErrors.length > 0) {
    fields._form = flat.formErrors;
  }
  const firstMsg =
    flat.formErrors[0] ||
    Object.entries(fields)[0]?.[1]?.[0] ||
    'Validation failed';
  return apiError({ message: firstMsg, fields }, status);
}

/**
 * Resolve key & scopes via constant-time compare.
 * - OWL_PREP_ADMIN_KEY: full scopes ['read', 'daily-write', 'content-write', 'admin']
 * - OWL_PREP_MUSE_KEY (optional): ['read', 'daily-write', 'content-write']
 * - OWL_PREP_READ_KEY (optional): ['read']
 */
export function resolveKeyAuth(req: NextRequest): AdminAuthContext | null {
  const provided = req.headers.get('x-owlprep-key');
  if (!provided) return null;

  const adminKey = process.env.OWL_PREP_ADMIN_KEY;
  const museKey = process.env.OWL_PREP_MUSE_KEY;
  const readKey = process.env.OWL_PREP_READ_KEY;

  if (adminKey && safeCompare(provided, adminKey)) {
    return {
      actor: req.headers.get('x-owlprep-actor') || 'admin',
      scopes: ['read', 'daily-write', 'content-write', 'admin'],
      keyType: 'admin',
    };
  }
  if (museKey && safeCompare(provided, museKey)) {
    return {
      actor: req.headers.get('x-owlprep-actor') || 'muse',
      scopes: ['read', 'daily-write', 'content-write'],
      keyType: 'muse',
    };
  }
  if (readKey && safeCompare(provided, readKey)) {
    return {
      actor: req.headers.get('x-owlprep-actor') || 'reader',
      scopes: ['read'],
      keyType: 'read',
    };
  }
  return null;
}

export function checkRateLimit(actor: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(actor);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(actor, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function requireAdminApi(
  req: NextRequest,
  requiredScope: AdminScope
): { ctx: AdminAuthContext } | { response: NextResponse } {
  const ctx = resolveKeyAuth(req);
  if (!ctx) {
    return { response: apiError('Unauthorized', 401) };
  }
  if (!ctx.scopes.includes(requiredScope)) {
    return { response: apiError(`Forbidden: missing scope "${requiredScope}"`, 403) };
  }
  if (!checkRateLimit(ctx.actor)) {
    return { response: apiError('Rate limit exceeded', 429) };
  }
  return { ctx };
}

/**
 * Admin API auth that accepts either an scoped x-owlprep-key or a signed-in
 * admin session (allowlisted email / role ADMIN). Use this for routes that
 * both the admin UI and Muse call.
 */
export async function authorizeAdmin(
  req: NextRequest,
  requiredScope: AdminScope
): Promise<{ ctx: AdminAuthContext; isKeyAuth: boolean } | { response: NextResponse }> {
  if (req.headers.has('x-owlprep-key')) {
    const keyRes = requireAdminApi(req, requiredScope);
    if ('response' in keyRes) return keyRes;
    return { ctx: keyRes.ctx, isKeyAuth: true };
  }

  const session = await auth().catch(() => null);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return { response: apiError('Unauthorized', 401) };
  if (!isAdminIdentity(email, session?.user?.role)) {
    return { response: apiError('Forbidden: admin only', 403) };
  }
  if (!checkRateLimit(`session:${email}`)) {
    return { response: apiError('Rate limit exceeded', 429) };
  }
  return {
    ctx: {
      actor: email,
      scopes: ['read', 'daily-write', 'content-write', 'admin'],
      keyType: 'admin',
    },
    isKeyAuth: false,
  };
}

export function isDryRun(req: NextRequest): boolean {
  const val = new URL(req.url).searchParams.get('dryRun');
  return val === '1' || val === 'true';
}

export function parsePagination(req: NextRequest, defaultLimit = 25, maxLimit = 200) {
  const sp = new URL(req.url).searchParams;
  const pageRaw = Number.parseInt(sp.get('page') || '1', 10);
  const limitRaw = Number.parseInt(sp.get('limit') || String(defaultLimit), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, maxLimit) : defaultLimit;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export async function parseJsonWithLimit(
  req: NextRequest,
  maxBytes = 512 * 1024
): Promise<{ body: unknown; rawText: string; payloadHash: string } | { response: NextResponse }> {
  const contentLength = Number.parseInt(req.headers.get('content-length') || '0', 10);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { response: apiError(`Payload exceeds ${maxBytes} bytes limit`, 413) };
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return { response: apiError('Failed to read request body', 400) };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return { response: apiError(`Payload exceeds ${maxBytes} bytes limit`, 413) };
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return { response: apiError('Invalid JSON body', 400) };
  }

  const payloadHash = createHash('sha256').update(rawText).digest('hex');
  return { body, rawText, payloadHash };
}

const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > 50) return false;
  if (value === null) return true;

  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return true;
  if (kind === 'number') return Number.isFinite(value as number);
  if (Array.isArray(value)) return value.every((item) => isSafeJson(item, depth + 1));

  if (kind === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.') || BLOCKED_KEYS.has(key)) {
        return false;
      }
      if (!isSafeJson(item, depth + 1)) return false;
    }
    return true;
  }

  return false;
}

export async function checkIdempotency(
  req: NextRequest,
  endpoint: string,
  payloadHash: string
): Promise<{ replayedResponse?: NextResponse; idempotencyKey?: string }> {
  const idempotencyKey = (req.headers.get('idempotency-key') || '').trim();
  if (!idempotencyKey) return {};

  await connectDb();
  const existing = await AdminAuditLog.findOne({
    idempotencyKey,
    endpoint,
    ok: true,
    dryRun: false,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!existing) return { idempotencyKey };

  if (existing.payloadHash && existing.payloadHash !== payloadHash) {
    return {
      idempotencyKey,
      replayedResponse: apiError('Idempotency-Key reused with different payload', 409),
    };
  }

  return {
    idempotencyKey,
    replayedResponse: NextResponse.json(
      {
        ok: true,
        data: existing.responseSnapshot,
        replayed: true,
        error: null,
      },
      { status: existing.statusCode || 200 }
    ),
  };
}

export async function recordAuditLog(params: {
  ctx: AdminAuthContext;
  method: string;
  endpoint: string;
  idempotencyKey?: string;
  payloadHash?: string;
  dryRun: boolean;
  statusCode: number;
  ok: boolean;
  recordId?: string;
  responseSnapshot?: unknown;
  error?: string;
  startedAt: number;
}) {
  try {
    await connectDb();
    await AdminAuditLog.create({
      actor: params.ctx.actor,
      scopes: params.ctx.scopes,
      method: params.method,
      endpoint: params.endpoint,
      idempotencyKey: params.idempotencyKey || undefined,
      payloadHash: params.payloadHash || undefined,
      dryRun: params.dryRun,
      statusCode: params.statusCode,
      ok: params.ok,
      recordId: params.recordId || '',
      responseSnapshot: params.responseSnapshot ?? null,
      error: params.error || '',
      durationMs: Date.now() - params.startedAt,
    });
  } catch (err) {
    console.warn('AdminAuditLog write warning:', err);
  }
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
