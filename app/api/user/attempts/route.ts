import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import { recordAttempts } from '../../../../lib/attempts';
import { getRequestUserEmail } from '../../../../lib/request-user';

/**
 * POST /api/user/attempts
 * body: { source: 'mock'|'quiz'|..., items: [{ questionSourceId?, subject?, topic?, isCorrect }] }
 * Batch attempt recording for client-scored surfaces (mock test, quiz).
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'User login required' }, { status: 401 });
    }

    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
    const allowed = ['today', 'daily10', 'quiz', 'mock', 'pack', 'question-bank', 'capsule', 'battle'];
    const source = allowed.includes(body.source) ? body.source : 'mock';

    const saved = await recordAttempts(
      email,
      source,
      items.map((i: any) => ({
        questionSourceId: String(i.questionSourceId || ''),
        subject: String(i.subject || ''),
        topic: String(i.topic || ''),
        isCorrect: Boolean(i.isCorrect),
      }))
    );

    return NextResponse.json({ success: true, saved });
  } catch (error: any) {
    console.error('POST /api/user/attempts error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
