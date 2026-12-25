import { NextRequest, NextResponse } from 'next/server';
import { getRequestUserEmail } from '@/lib/request-user';
import { isValidDateStr, todayDhaka } from '@/lib/date-dhaka';
import {
  computeWeakTopicsFromSessionItems,
  getOrGenerateUserPlan,
  resolvePrepareCategoryForExam,
  togglePlanTask,
} from '@/lib/personal-plan';

export const dynamic = 'force-dynamic';

/**
 * GET /api/me/plan
 * Returns today's 3-task personal plan, weak-topic cards (1 note link + 10Q practice + mistake count),
 * and tomorrow's generated plan. Guests receive a gentle login prompt.
 */
export async function GET(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({
        success: true,
        guest: true,
        message: 'ব্যক্তিগত পরিকল্পনা ও অগ্রগতি সংরক্ষণ করতে লগইন করুন।',
      });
    }

    const sp = new URL(req.url).searchParams;
    const dateParam = sp.get('date');
    const dateStr = dateParam && isValidDateStr(dateParam) ? dateParam : todayDhaka();

    const plan = await getOrGenerateUserPlan(email, dateStr);
    return NextResponse.json({
      success: true,
      guest: false,
      plan,
    });
  } catch (err: any) {
    console.error('GET /api/me/plan error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/me/plan
 * Persist checkbox completion for a task in today's plan.
 */
export async function PATCH(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'পরিকল্পনা সংরক্ষণ করতে লগইন করুন' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const taskId = String(body.taskId || '').trim();
    const completed = Boolean(body.completed);
    const dateStr =
      body.date && isValidDateStr(String(body.date)) ? String(body.date) : todayDhaka();

    if (!taskId) {
      return NextResponse.json({ success: false, error: 'taskId required' }, { status: 400 });
    }

    const updated = await togglePlanTask(email, dateStr, taskId, completed);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'কাজটি পাওয়া যায়নি' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      tasks: updated.tasks,
      tomorrowTasks: updated.tomorrowTasks,
    });
  } catch (err: any) {
    console.error('PATCH /api/me/plan error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/me/plan
 * Compute weak-topic cards immediately from a completed Daily10/Mock/Paper session
 * (works for guests too; logged-in users get live MistakeVault counts).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const items = Array.isArray(body.items) ? body.items : [];
    const exam = body.exam ? String(body.exam) : '';
    const email = await getRequestUserEmail(req);
    const categorySlug = resolvePrepareCategoryForExam(exam);

    const cards = await computeWeakTopicsFromSessionItems(items, {
      userEmail: email,
      categorySlug,
      limit: 3,
    });

    return NextResponse.json({
      success: true,
      guest: !email,
      cards,
    });
  } catch (err: any) {
    console.error('POST /api/me/plan error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
