import { BillReadError, BillSchema, PROMPT, ReadBill } from './billReader';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const FALLBACK_MODEL = 'gemini-2.5-flash';

/** The bill fields in the OpenAPI-style schema Gemini's structured output accepts. */
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    customer_name: { type: 'STRING', description: 'Customer name written on the bill, or empty string' },
    phone: { type: 'STRING', description: 'Phone / mobile number exactly as written (digits only), or empty string' },
    address: { type: 'STRING', description: 'Customer address as written, or empty string' },
    bill_amount: { type: 'NUMBER', nullable: true, description: 'Total bill amount, or null if not written' },
    advance: { type: 'NUMBER', nullable: true, description: 'Advance paid, or null if not written' },
    remaining: { type: 'NUMBER', nullable: true, description: 'Remaining / balance amount, or null if not written' },
    event_date: { type: 'STRING', description: 'Booking date as YYYY-MM-DD only if written on the bill, else empty string' },
    unclear: { type: 'STRING', description: 'Anything hard to read the user should double-check; empty if none' },
  },
  required: ['customer_name', 'phone', 'address', 'bill_amount', 'advance', 'remaining', 'event_date', 'unclear'],
  propertyOrdering: ['customer_name', 'phone', 'address', 'bill_amount', 'advance', 'remaining', 'event_date', 'unclear'],
};

type GeminiError = { error?: { code?: number; message?: string; status?: string } };

async function call(path: string, apiKey: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE}/${path}`, {
      ...init,
      headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    throw new BillReadError('No internet connection. You can still type the bill details yourself.');
  }
}

async function failure(res: Response): Promise<BillReadError> {
  let body: GeminiError = {};
  try {
    body = await res.json();
  } catch {}
  const msg = body.error?.message ?? res.statusText;
  if (res.status === 429) {
    return new BillReadError('The free Gemini limit has been reached for now. Wait a minute (or until tomorrow) and try again, or type the details yourself.');
  }
  if (res.status === 400 && /api key/i.test(msg)) return new BillReadError('The Gemini API key was rejected. Check it in Settings.');
  if (res.status === 401 || res.status === 403) return new BillReadError('The Gemini API key was rejected. Check it in Settings.');
  return new BillReadError(`Gemini error (${res.status}): ${msg}`);
}

/**
 * Google retires Gemini model names regularly, so ask which models this key can use
 * and take the newest standard "Flash" model (fast, good with photos, on the free tier).
 */
let cachedModel: string | null = null;
export async function pickModel(apiKey: string): Promise<string> {
  if (cachedModel) return cachedModel;
  const res = await call('models?pageSize=1000', apiKey);
  if (!res.ok) throw await failure(res);
  const body = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const flash = (body.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => {
      const match = /^models\/(gemini-(\d+(?:\.\d+)?)-flash)$/.exec(m.name);
      return match ? { id: match[1], version: parseFloat(match[2]) } : null;
    })
    .filter((m): m is { id: string; version: number } => m !== null)
    .sort((a, b) => b.version - a.version);
  cachedModel = flash[0]?.id ?? FALLBACK_MODEL;
  return cachedModel;
}

export async function readBillGemini(apiKey: string, base64Jpeg: string): Promise<ReadBill> {
  const model = await pickModel(apiKey);
  const res = await call(`models/${model}:generateContent`, apiKey, {
    method: 'POST',
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }, { text: PROMPT }],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });
  if (!res.ok) throw await failure(res);

  const body = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (body.promptFeedback?.blockReason) {
    throw new BillReadError('Gemini would not read this photo. Please type the details yourself.');
  }
  const candidate = body.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') throw new BillReadError('The reader returned an incomplete answer. Please try again.');
  const text = (candidate?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!text) throw new BillReadError('Gemini returned no answer. Please try again, or type the details yourself.');

  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new BillReadError('Gemini returned an unreadable answer. Please try again.');
  }
  const parsed = BillSchema.safeParse(json);
  if (!parsed.success) throw new BillReadError('Gemini returned an incomplete answer. Please try again.');
  return parsed.data;
}
