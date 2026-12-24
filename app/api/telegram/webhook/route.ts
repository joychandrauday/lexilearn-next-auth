import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { sendTelegramToChat } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

/**
 * POST /api/telegram/webhook
 * Handles `/start <telegramLinkToken>` so learners can link their Telegram
 * chat_id for opt-in study reminders.
 */
export async function POST(req: NextRequest) {
  try {
    const update = await req.json().catch(() => ({}));
    const msg = update?.message;
    const text = String(msg?.text || '').trim();
    const chatId = msg?.chat?.id ? String(msg.chat.id) : '';

    if (chatId && text.startsWith('/start ')) {
      const token = text.slice(7).trim();
      if (token) {
        await connectDb();
        const user = await UserProfile.findOneAndUpdate(
          { 'reminderPreferences.telegramLinkToken': token },
          {
            $set: {
              'reminderPreferences.telegramChatId': chatId,
              'reminderPreferences.channels.telegram': true,
            },
          },
          { new: true }
        ).select('name');

        if (user) {
          await sendTelegramToChat(
            chatId,
            '✅ আপনার OwlPrep অ্যাকাউন্ট টেলিগ্রামের সাথে সংযুক্ত হয়েছে! এখন আপনার নির্ধারিত সময়ে রিমাইন্ডার পাবেন।'
          );
        } else {
          await sendTelegramToChat(chatId, 'দুঃখিত, লিংক টোকেনটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।');
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
