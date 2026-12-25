export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionOptions {
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface CompletionResult {
  text: string;
  provider: 'groq' | 'gemini';
  model: string;
  latencyMs: number;
}

export interface StreamCallbacks {
  onToken: (delta: string) => void | Promise<void>;
  signal?: AbortSignal;
}

interface ProviderCounters {
  requests: number;
  successes: number;
  failures: number;
  lastErrorAt?: string;
  lastError?: string;
  avgLatencyMs: number;
}

const telemetry: Record<'groq' | 'gemini', ProviderCounters> = {
  groq: { requests: 0, successes: 0, failures: 0, avgLatencyMs: 0 },
  gemini: { requests: 0, successes: 0, failures: 0, avgLatencyMs: 0 },
};

function recordTelemetry(provider: 'groq' | 'gemini', ok: boolean, latencyMs: number, error?: string) {
  const bucket = telemetry[provider];
  bucket.requests += 1;
  if (ok) {
    bucket.successes += 1;
    bucket.avgLatencyMs =
      bucket.successes === 1
        ? latencyMs
        : Math.round((bucket.avgLatencyMs * (bucket.successes - 1) + latencyMs) / bucket.successes);
  } else {
    bucket.failures += 1;
    bucket.lastErrorAt = new Date().toISOString();
    if (error) bucket.lastError = error.slice(0, 200);
  }
}

export function getAiProviderTelemetry() {
  return {
    groq: { ...telemetry.groq, configured: Boolean(process.env.GROQ_API_KEY) },
    gemini: { ...telemetry.gemini, configured: Boolean(process.env.GEMINI_API_KEY) },
  };
}

function getGroqModels(): string[] {
  const raw = process.env.OWL_GROQ_MODELS?.trim();
  if (raw) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
}

function getGeminiModels(): string[] {
  const raw = process.env.OWL_GEMINI_MODELS?.trim();
  if (raw) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
}

function resolveGroqMaxTokens(opts: CompletionOptions): number {
  const requested = opts.maxTokens ?? 1400;
  // Reasoning-capable Groq models consume reasoning tokens before emitting visible content.
  return opts.jsonMode ? Math.max(requested, 1000) : Math.max(requested, 1400);
}

function combineSignals(timeoutMs: number, externalSignal?: AbortSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('LLM request timeout')), timeoutMs);

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

/**
 * Strip thinking tags emitted by reasoning models (e.g. Qwen3 <think>...</think>).
 */
function stripThinkingMarkers(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function toGeminiPayload(messages: LLMMessage[], opts: CompletionOptions) {
  const systemMsg = messages.find((m) => m.role === 'system');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  return {
    contents,
    systemInstruction: systemMsg ? { parts: [{ text: systemMsg.content }] } : undefined,
    generationConfig: {
      temperature: opts.temperature ?? 0.3,
      maxOutputTokens: opts.maxTokens ?? 1100,
      responseMimeType: opts.jsonMode ? 'application/json' : 'text/plain',
    },
  };
}

async function callGroqOnce(model: string, opts: CompletionOptions): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return null;

  const startedAt = Date.now();
  const { signal, cleanup } = combineSignals(opts.timeoutMs ?? 12000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: resolveGroqMaxTokens(opts),
        response_format: opts.jsonMode ? { type: 'json_object' } : undefined,
      }),
      signal,
    });

    if (!res.ok) {
      recordTelemetry('groq', false, Date.now() - startedAt, `${model} HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (!raw) {
      recordTelemetry('groq', false, Date.now() - startedAt, `${model} empty content`);
      return null;
    }

    const cleaned = opts.jsonMode ? raw : stripThinkingMarkers(raw);
    recordTelemetry('groq', true, Date.now() - startedAt);
    return cleaned;
  } catch (err: any) {
    recordTelemetry('groq', false, Date.now() - startedAt, `${model}: ${err?.message || 'error'}`);
    return null;
  } finally {
    cleanup();
  }
}

async function callGeminiOnce(model: string, opts: CompletionOptions): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return null;

  const startedAt = Date.now();
  const { signal, cleanup } = combineSignals(opts.timeoutMs ?? 14000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toGeminiPayload(opts.messages, opts)),
      signal,
    });

    if (!res.ok) {
      recordTelemetry('gemini', false, Date.now() - startedAt, `${model} HTTP ${res.status}`);
      return null;
    }

    const json = await res.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) {
      recordTelemetry('gemini', false, Date.now() - startedAt, `${model} empty content`);
      return null;
    }

    recordTelemetry('gemini', true, Date.now() - startedAt);
    return raw;
  } catch (err: any) {
    recordTelemetry('gemini', false, Date.now() - startedAt, `${model}: ${err?.message || 'error'}`);
    return null;
  } finally {
    cleanup();
  }
}

/**
 * Non-streaming completion with Groq primary -> Gemini fallback and per-model timeouts.
 */
export async function generateMentorCompletion(opts: CompletionOptions): Promise<CompletionResult | null> {
  for (const model of getGroqModels()) {
    const startedAt = Date.now();
    const text = await callGroqOnce(model, opts);
    if (text) {
      return { text, provider: 'groq', model, latencyMs: Date.now() - startedAt };
    }
  }

  for (const model of getGeminiModels()) {
    const startedAt = Date.now();
    const text = await callGeminiOnce(model, opts);
    if (text) {
      return { text, provider: 'gemini', model, latencyMs: Date.now() - startedAt };
    }
  }

  return null;
}

/**
 * Consume an SSE stream line-by-line from Groq or Gemini.
 * Filters `<think>...</think>` blocks if a reasoning model emits them.
 */
async function readSseLines(
  body: ReadableStream<Uint8Array>,
  extractDelta: (jsonPayload: any) => string,
  onToken: (delta: string) => void | Promise<void>
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let insideThink = false;

  const emitFiltered = async (chunk: string) => {
    if (!chunk) return;
    let remaining = chunk;
    while (remaining.length > 0) {
      if (insideThink) {
        const endIdx = remaining.indexOf('</think>');
        if (endIdx === -1) return;
        insideThink = false;
        remaining = remaining.slice(endIdx + '</think>'.length);
      } else {
        const startIdx = remaining.indexOf('<think>');
        if (startIdx === -1) {
          fullText += remaining;
          await onToken(remaining);
          return;
        }
        const before = remaining.slice(0, startIdx);
        if (before) {
          fullText += before;
          await onToken(before);
        }
        insideThink = true;
        remaining = remaining.slice(startIdx + '<think>'.length);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIdx: number;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);
      if (!line.startsWith('data:')) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(dataStr);
        const delta = extractDelta(parsed);
        if (delta) {
          await emitFiltered(delta);
        }
      } catch {
        // Ignore partial/keepalive SSE frames
      }
    }
  }

  return fullText.trim();
}

async function streamGroqOnce(
  model: string,
  opts: CompletionOptions,
  cb: StreamCallbacks
): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return null;

  const startedAt = Date.now();
  const { signal, cleanup } = combineSignals(opts.timeoutMs ?? 20000, cb.signal);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: resolveGroqMaxTokens(opts),
        stream: true,
      }),
      signal,
    });

    if (!res.ok || !res.body) {
      recordTelemetry('groq', false, Date.now() - startedAt, `${model} stream HTTP ${res.status}`);
      return null;
    }

    const full = await readSseLines(
      res.body,
      (payload) => payload?.choices?.[0]?.delta?.content || '',
      cb.onToken
    );

    if (!full) {
      recordTelemetry('groq', false, Date.now() - startedAt, `${model} empty stream`);
      return null;
    }

    recordTelemetry('groq', true, Date.now() - startedAt);
    return full;
  } catch (err: any) {
    if (cb.signal?.aborted) throw err;
    recordTelemetry('groq', false, Date.now() - startedAt, `${model} stream: ${err?.message || 'error'}`);
    return null;
  } finally {
    cleanup();
  }
}

async function streamGeminiOnce(
  model: string,
  opts: CompletionOptions,
  cb: StreamCallbacks
): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return null;

  const startedAt = Date.now();
  const { signal, cleanup } = combineSignals(opts.timeoutMs ?? 22000, cb.signal);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${geminiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toGeminiPayload(opts.messages, opts)),
      signal,
    });

    if (!res.ok || !res.body) {
      recordTelemetry('gemini', false, Date.now() - startedAt, `${model} stream HTTP ${res.status}`);
      return null;
    }

    const full = await readSseLines(
      res.body,
      (payload) => payload?.candidates?.[0]?.content?.parts?.[0]?.text || '',
      cb.onToken
    );

    if (!full) {
      recordTelemetry('gemini', false, Date.now() - startedAt, `${model} empty stream`);
      return null;
    }

    recordTelemetry('gemini', true, Date.now() - startedAt);
    return full;
  } catch (err: any) {
    if (cb.signal?.aborted) throw err;
    recordTelemetry('gemini', false, Date.now() - startedAt, `${model} stream: ${err?.message || 'error'}`);
    return null;
  } finally {
    cleanup();
  }
}

/**
 * Streaming completion with automatic fallback across Groq -> Gemini candidates.
 * Note: Only falls back if no tokens were emitted yet by a failing candidate.
 */
export async function streamMentorCompletion(
  opts: CompletionOptions,
  cb: StreamCallbacks
): Promise<CompletionResult | null> {
  for (const model of getGroqModels()) {
    const startedAt = Date.now();
    let emitted = false;
    const text = await streamGroqOnce(model, opts, {
      signal: cb.signal,
      onToken: async (delta) => {
        emitted = true;
        await cb.onToken(delta);
      },
    });
    if (text) {
      return { text, provider: 'groq', model, latencyMs: Date.now() - startedAt };
    }
    if (emitted) return null;
  }

  for (const model of getGeminiModels()) {
    const startedAt = Date.now();
    let emitted = false;
    const text = await streamGeminiOnce(model, opts, {
      signal: cb.signal,
      onToken: async (delta) => {
        emitted = true;
        await cb.onToken(delta);
      },
    });
    if (text) {
      return { text, provider: 'gemini', model, latencyMs: Date.now() - startedAt };
    }
    if (emitted) return null;
  }

  return null;
}
