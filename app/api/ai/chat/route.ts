import { NextRequest, NextResponse } from 'next/server';
import { buildLocalSmartFallback } from '../../../../lib/ai';
import { buildOwlRuntimeContext } from '../../../../lib/ai/context-builder';
import { buildOwlSystemPrompt } from '../../../../lib/ai/owl-prompt';
import { generateContextMiniQuiz } from '../../../../lib/ai/owl-quiz';
import {
  generateMentorCompletion,
  streamMentorCompletion,
} from '../../../../lib/ai/provider';
import { owlChatRequestSchema, type OwlQuizCard } from '../../../../lib/ai/types';
import { connectDb } from '../../../../lib/db';
import AIChatSession from '../../../../lib/models/AIChatSession';
import SubscriberLead from '../../../../lib/models/SubscriberLead';
import UserProfile from '../../../../lib/models/UserProfile';
import { checkRateLimit } from '../../../../lib/rate-limit';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '';
  return fwd.split(',')[0]?.trim() || 'unknown';
}

function nowTimeLabel(): string {
  try {
    return new Date().toLocaleTimeString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Dhaka',
    });
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

async function persistSessionTurn(params: {
  authEmail: string;
  sessionId?: string;
  examFocus?: string;
  surface?: string;
  userText: string;
  assistantText: string;
  citations: Array<{ type: string; title: string; href: string; badge: string }>;
  quizCard?: OwlQuizCard | null;
}): Promise<string | null> {
  if (!params.authEmail) return null;
  try {
    await connectDb();
    const ts = nowTimeLabel();
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user' as const,
      content: params.userText,
      timestamp: ts,
    };
    const botMsg = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant' as const,
      content: params.assistantText,
      timestamp: ts,
      citations: params.citations.map((c) => ({
        type: c.type,
        title: c.title,
        href: c.href,
        badge: c.badge,
      })),
      quizCard: params.quizCard || null,
    };

    if (params.sessionId) {
      const existing = await AIChatSession.findOne({
        _id: params.sessionId,
        userEmail: params.authEmail,
      });
      if (existing) {
        existing.messages.push(userMsg, botMsg);
        if (existing.messages.length > 60) {
          existing.messages = existing.messages.slice(-60);
        }
        if (params.examFocus) existing.examFocus = params.examFocus;
        if (params.surface) existing.surface = params.surface;
        existing.lastMessageAt = new Date();
        await existing.save();
        return String(existing._id);
      }
    }

    const cleanTitle = params.userText.replace(/\s+/g, ' ').trim().slice(0, 60) || 'নতুন আলোচনা';
    const created = await AIChatSession.create({
      userEmail: params.authEmail,
      title: cleanTitle,
      examFocus: params.examFocus || 'বিসিএস প্রিলি',
      surface: params.surface || 'general',
      messages: [userMsg, botMsg],
      lastMessageAt: new Date(),
    });
    return String(created._id);
  } catch (err) {
    console.warn('Failed to persist AIChatSession:', err);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = owlChatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: 'মেসেজ তালিকা সঠিকভাবে প্রদান করা আবশ্যক',
        },
        { status: 400 }
      );
    }

    const {
      messages,
      examFocus,
      pageContext,
      sessionId,
      includeUserContext = true,
      mode = 'chat',
      stream = false,
    } = parsed.data;

    // Server-side identity resolution (never trust body userEmail)
    const authEmail = await getRequestUserEmail(req);
    const ip = clientIp(req);

    // Rate limiting: higher allowance for signed-in learners, stricter for guests
    const limitResult = authEmail
      ? checkRateLimit(`owl:user:${authEmail}`, 30, 10 * 60 * 1000)
      : checkRateLimit(`owl:ip:${ip}`, 8, 10 * 60 * 1000);

    if (!limitResult.ok) {
      return NextResponse.json(
        {
          success: false,
          rateLimited: true,
          message: authEmail
            ? 'কিছুক্ষণ পর আবার চেষ্টা করুন — সাময়িক রেট লিমিট পূর্ণ হয়েছে।'
            : 'গেস্ট হিসেবে সীমিত সংখ্যক প্রশ্ন করা যায়। আরও প্রশ্ন ও চ্যাট হিস্ট্রি সেভ করতে লগইন করুন।',
        },
        { status: 429 }
      );
    }

    const lastUserMessage =
      [...messages].reverse().find((m) => m.role === 'user')?.content || '';

    // Lead capture from explicit email/phone in chat text
    const emailMatch = lastUserMessage.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i);
    const phoneMatch = lastUserMessage.match(/(?:\+?880|0)1[3-9]\d{8}/);
    let capturedContact: { email?: string; phone?: string } | null = null;

    if (emailMatch || phoneMatch) {
      try {
        await connectDb();
        const detectedEmail = emailMatch ? emailMatch[0].toLowerCase() : authEmail;
        const detectedPhone = phoneMatch ? phoneMatch[0] : undefined;
        if (detectedEmail) {
          await SubscriberLead.findOneAndUpdate(
            { email: detectedEmail },
            {
              $set: {
                ...(detectedPhone ? { phone: detectedPhone } : {}),
                source: 'ai_chatbot',
                updatedAt: new Date(),
              },
              $setOnInsert: {
                email: detectedEmail,
                targetExam: 'bcs',
                createdAt: new Date(),
              },
            },
            { upsert: true }
          );
          if (detectedPhone && authEmail && detectedEmail === authEmail) {
            await UserProfile.findOneAndUpdate(
              { email: authEmail },
              { $set: { phone: detectedPhone } }
            );
          }
          capturedContact = { email: detectedEmail, phone: detectedPhone };
        } else if (detectedPhone) {
          capturedContact = { phone: detectedPhone };
        }
      } catch (leadErr) {
        console.warn('Error capturing chatbot contact lead:', leadErr);
      }
    }

    // Build user + page + RAG grounded context
    const ctx = await buildOwlRuntimeContext({
      userEmail: authEmail || null,
      query: lastUserMessage,
      pageContext: pageContext || null,
      includeUserContext,
    });

    const contextSummary = {
      personalized: Boolean(ctx.userSnapshot),
      surface: ctx.pageContext?.surface || 'general',
      topicLabelBn:
        ctx.pageContext?.topicLabelBn || ctx.userSnapshot?.weakTopics?.[0]?.labelBn || null,
      weakTopicCount: ctx.userSnapshot?.weakTopics?.length || 0,
      dueMistakeCount: ctx.userSnapshot?.dueMistakeCount || 0,
      groundedCount: ctx.citations.length,
    };

    // Quiz mode (returns interactive MCQ card)
    if (mode === 'quiz') {
      const quizCard = await generateContextMiniQuiz({
        examFocus,
        pageContext: ctx.pageContext,
        userSnapshot: ctx.userSnapshot,
        lastUserMessage,
      });
      const replyText = `### ${quizCard.topicLabelBn || 'প্রস্তুতি'} কুইজ চ্যালেঞ্জ\nনিচের প্রশ্নটির সঠিক উত্তর নির্বাচন করুন — সাথে সাথে ব্যাখ্যা পাবেন।`;

      const persistedSessionId = await persistSessionTurn({
        authEmail,
        sessionId,
        examFocus,
        surface: ctx.pageContext?.surface,
        userText: lastUserMessage,
        assistantText: replyText,
        citations: ctx.citations,
        quizCard,
      });

      if (stream) {
        const encoder = new TextEncoder();
        const sseBody = new ReadableStream({
          start(controller) {
            const send = (event: string, data: any) => {
              controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
            };
            send('meta', {
              citations: ctx.citations,
              contextSummary,
              sessionId: persistedSessionId,
              capturedContact,
            });
            send('token', { delta: replyText });
            send('quiz', { quizCard });
            send('done', {
              sessionId: persistedSessionId,
              provider: 'quiz',
              citations: ctx.citations,
            });
            controller.close();
          },
        });
        return new Response(sseBody, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          },
        });
      }

      return NextResponse.json({
        success: true,
        reply: replyText,
        quizCard,
        citations: ctx.citations,
        contextSummary,
        sessionId: persistedSessionId,
        capturedContact,
      });
    }

    const systemPrompt = buildOwlSystemPrompt({
      examFocus,
      pageContext: ctx.pageContext,
      userSnapshot: ctx.userSnapshot,
      groundedFacts: ctx.groundedFacts,
    });

    const llmMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...messages
        .filter((m) => m.role !== 'system')
        .slice(-12)
        .map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
    ];

    // Streaming SSE response
    if (stream) {
      const encoder = new TextEncoder();
      const abortController = new AbortController();
      req.signal?.addEventListener('abort', () => abortController.abort(), { once: true });

      const readable = new ReadableStream({
        async start(controller) {
          const send = (event: string, data: any) => {
            try {
              controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
            } catch {
              // stream already closed
            }
          };

          try {
            send('meta', {
              citations: ctx.citations,
              contextSummary,
              sessionId: sessionId || null,
              capturedContact,
            });

            let streamedText = '';
            const result = await streamMentorCompletion(
              {
                messages: llmMessages,
                temperature: 0.3,
                maxTokens: 1500,
                timeoutMs: 22000,
              },
              {
                signal: abortController.signal,
                onToken: (delta) => {
                  streamedText += delta;
                  send('token', { delta });
                },
              }
            );

            let finalText = result?.text || streamedText;
            const providerName = result?.provider || 'fallback';
            const modelName = result?.model || 'local-smart-fallback';

            if (!finalText) {
              finalText = buildLocalSmartFallback(
                lastUserMessage,
                ctx.citations,
                ctx.groundedFacts
              );
              send('token', { delta: finalText });
            }

            const persistedSessionId = await persistSessionTurn({
              authEmail,
              sessionId,
              examFocus,
              surface: ctx.pageContext?.surface,
              userText: lastUserMessage,
              assistantText: finalText,
              citations: ctx.citations,
            });

            send('done', {
              sessionId: persistedSessionId,
              provider: providerName,
              model: modelName,
              latencyMs: result?.latencyMs || 0,
              citations: ctx.citations,
            });
          } catch (err: any) {
            if (!abortController.signal.aborted) {
              const fallback = buildLocalSmartFallback(
                lastUserMessage,
                ctx.citations,
                ctx.groundedFacts
              );
              send('token', { delta: fallback });
              send('done', {
                sessionId: sessionId || null,
                provider: 'fallback',
                citations: ctx.citations,
                error: err?.message,
              });
            }
          } finally {
            try {
              controller.close();
            } catch {
              // already closed
            }
          }
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    // Standard JSON response (used by SampleStudyDesk or non-streaming callers)
    const completion = await generateMentorCompletion({
      messages: llmMessages,
      temperature: 0.3,
      maxTokens: 1500,
      timeoutMs: 14000,
    });

    const reply =
      completion?.text ||
      buildLocalSmartFallback(lastUserMessage, ctx.citations, ctx.groundedFacts);
    const persistedSessionId = await persistSessionTurn({
      authEmail,
      sessionId,
      examFocus,
      surface: ctx.pageContext?.surface,
      userText: lastUserMessage,
      assistantText: reply,
      citations: ctx.citations,
    });

    return NextResponse.json({
      success: true,
      reply,
      citations: ctx.citations,
      contextSummary,
      sessionId: persistedSessionId,
      capturedContact,
    });
  } catch (error: any) {
    console.error('POST /api/ai/chat error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error.message || 'AI মেন্টরের সাথে যোগাযোগে ত্রুটি হয়েছে',
      },
      { status: 500 }
    );
  }
}
