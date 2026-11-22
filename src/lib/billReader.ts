import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

import { EXPENSE_CATEGORIES } from './types';

const BillSchema = z.object({
  vendor: z.string().describe('Shop / supplier name written on the bill, or empty string if unreadable'),
  bill_number: z.string().describe('Bill / invoice number, or empty string'),
  date: z.string().describe('Bill date as YYYY-MM-DD, or empty string if not written'),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      amount: z.number().nullable().describe('Line total for this item'),
    }),
  ),
  total: z.number().describe('Grand total payable. If not written, the sum of item amounts.'),
  category: z.enum(EXPENSE_CATEGORIES as [string, ...string[]]),
  notes: z.string().describe('Anything unclear or hard to read that the user should double-check; empty if none'),
});

export type ReadBill = z.infer<typeof BillSchema>;

const PROMPT = `This is a photo of a bill or receipt, usually handwritten, for a small business that takes bookings (e.g. a hall, venue or guest house).
Read it carefully and extract the details.
- Handwriting may be messy: use the context (item names, quantities, totals) to resolve unclear digits.
- Amounts are plain numbers without currency symbols or thousands separators.
- If the written total disagrees with the sum of items, keep the written total and mention the difference in notes.
- Pick the expense category that fits best.`;

export class BillReadError extends Error {}

export async function readBill(apiKey: string, base64Jpeg: string): Promise<ReadBill> {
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
