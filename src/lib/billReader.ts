import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

const BillSchema = z.object({
  customer_name: z.string().describe('Customer name written on the bill, or empty string'),
  phone: z.string().describe('Phone / mobile number exactly as written (digits only, no spaces), or empty string'),
  address: z.string().describe('Customer address as written, or empty string'),
  bill_amount: z.number().nullable().describe('Total bill amount, or null if not written'),
  advance: z.number().nullable().describe('Advance paid, or null if not written'),
  remaining: z.number().nullable().describe('Remaining / balance amount, or null if not written'),
  event_date: z.string().describe('Booking / function date as YYYY-MM-DD only if a date is written on the bill, else empty string'),
  unclear: z.string().describe('Anything hard to read that the user should double-check; empty if none'),
});

export type ReadBill = z.infer<typeof BillSchema>;
export { BillSchema };

export const PROMPT = `This is a photo of a handwritten booking bill from a wedding / event booking business.
The bill normally has: customer name, address, phone number, bill amount, advance payment and remaining payment.
Read it carefully and extract those details.
- Handwriting may be messy. Use the other numbers to resolve unclear digits: normally bill amount = advance + remaining.
- Amounts are plain numbers without currency symbols or commas.
- Do not guess anything that is not written; leave it empty or null.
- If something is hard to read, or the amounts do not add up, say so in "unclear".
- Indian dates are usually written day/month/year.`;

export class BillReadError extends Error {}

export type ReaderKind = 'gemini' | 'claude';

/** Gemini keys from Google AI Studio start with "AIza"; Claude keys start with "sk-ant-". */
export function readerFor(apiKey: string): ReaderKind | null {
  const k = apiKey.trim();
  if (k.startsWith('AIza')) return 'gemini';
  if (k.startsWith('sk-ant-')) return 'claude';
  return null;
}

export async function readBill(apiKey: string, base64Jpeg: string): Promise<ReadBill> {
  const kind = readerFor(apiKey);
  if (kind === 'gemini') {
    const { readBillGemini } = await import('./geminiReader');
    return readBillGemini(apiKey.trim(), base64Jpeg);
  }
  if (kind === 'claude') return readBillClaude(apiKey.trim(), base64Jpeg);
  throw new BillReadError('This API key is not recognised. Paste a Gemini key (starts with AIza) or a Claude key (starts with sk-ant-) in Settings.');
}

async function readBillClaude(apiKey: string, base64Jpeg: string): Promise<ReadBill> {
  const client = new Anthropic({
    apiKey,
    // The key belongs to the app's own user and stays on their device.
    dangerouslyAllowBrowser: true,
  });

  try {
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium', format: zodOutputFormat(BillSchema) },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64Jpeg } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    });

    if (response.stop_reason === 'refusal') {
      throw new BillReadError('The bill could not be read. Please enter it manually.');
    }
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
      throw new BillReadError('The reader returned an incomplete answer. Please try again.');
    }
    return response.parsed_output;
  } catch (error) {
    if (error instanceof BillReadError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new BillReadError('The API key was rejected. Check it in Settings.');
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new BillReadError('Too many requests right now. Wait a minute and try again.');
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new BillReadError('No internet connection. You can still enter the bill manually.');
    }
    if (error instanceof Anthropic.APIError) {
      throw new BillReadError(`Bill reader error (${error.status}): ${error.message}`);
    }
    throw error;
  }
}
