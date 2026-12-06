import { GoogleGenAI, Type } from '@google/genai';
import {
  ALL_CATEGORIES,
  type AccountRow,
  type BudgetRow,
  type TransactionRow,
  type TransactionType,
} from '@/schemas/finance';

const PRIMARY_MODEL =
  process.env.EXPO_PUBLIC_GEMINI_MODEL?.trim() || 'gemini-flash-latest';
const FALLBACK_MODEL = 'gemini-2.5-flash';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Missing EXPO_PUBLIC_GEMINI_API_KEY in .env.');
  }
  return new GoogleGenAI({ apiKey });
}

type GenerateContentParams = Omit<
  Parameters<GoogleGenAI['models']['generateContent']>[0],
  'model'
>;

async function generateWithLatestFlash(
  ai: GoogleGenAI,
  params: GenerateContentParams
) {
  try {
    return await ai.models.generateContent({
      model: PRIMARY_MODEL,
      ...params,
    });
  } catch (err) {
    const msg = (err as Error)?.message ?? '';
    if (
      PRIMARY_MODEL !== FALLBACK_MODEL &&
      /(404|not found|unsupported|is not supported)/i.test(msg)
    ) {
      return await ai.models.generateContent({
        model: FALLBACK_MODEL,
        ...params,
      });
    }
    throw err;
  }
}

function extractResponseText(response: {
  text?: string;
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}): string {
  if (typeof response.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const joined = parts
    .map((p) => p.text ?? '')
    .join('')
    .trim();
  return joined;
}

export interface ParsedTransactionPayload {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
}

const transactionExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      enum: ['INCOME', 'EXPENSE'],
      description: 'Whether this entry is INCOME or EXPENSE.',
    },
    amount: {
      type: Type.NUMBER,
      description: 'Positive numeric total amount.',
    },
    category: {
      type: Type.STRING,
      description: `Best matching category from: ${ALL_CATEGORIES.join(', ')}`,
    },
    description: {
      type: Type.STRING,
      description: 'Short merchant or transaction description.',
    },
    date: {
      type: Type.STRING,
      description: 'ISO 8601 date string YYYY-MM-DD (default to today if missing).',
    },
  },
  required: ['type', 'amount', 'category', 'description', 'date'],
};

function sanitizeParsedTransaction(
  raw: Partial<ParsedTransactionPayload>
): ParsedTransactionPayload {
  const today = new Date().toISOString().slice(0, 10);
  const amount = Number(raw.amount);
  return {
    type: raw.type === 'INCOME' ? 'INCOME' : 'EXPENSE',
    amount:
      Number.isFinite(amount) && amount > 0
        ? Math.round(amount * 100) / 100
        : 0,
    category:
      raw.category && raw.category.trim().length > 0
        ? raw.category.trim()
        : 'Other',
    description: raw.description?.trim() || '',
    date:
      raw.date && /^\d{4}-\d{2}-\d{2}/.test(raw.date)
        ? raw.date.slice(0, 10)
        : today,
  };
}

/**
 * Extracts structured transaction fields from a receipt image using Gemini 2.5 Flash.
 */
export async function extractReceiptTransaction(
  base64Image: string,
  mimeType = 'image/jpeg'
): Promise<ParsedTransactionPayload> {
  const ai = getGeminiClient();
  const today = new Date().toISOString().slice(0, 10);

  const response = await generateWithLatestFlash(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: base64Image,
              mimeType,
            },
          },
          {
            text: `Extract the transaction details from this receipt image. Today's date is ${today}. Return the total amount, most fitting category from [${ALL_CATEGORIES.join(', ')}], merchant/short description, type (EXPENSE unless clearly a refund/credit), and date in YYYY-MM-DD format.`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: transactionExtractionSchema,
    },
  });

  const text = extractResponseText(response);
  if (!text) {
    throw new Error('Gemini did not return receipt details.');
  }
  return sanitizeParsedTransaction(
    JSON.parse(text) as Partial<ParsedTransactionPayload>
  );
}

export interface ParsedVoiceAudioPayload extends ParsedTransactionPayload {
  transcript: string;
}

const voiceAudioExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Verbatim transcription of what the user said in the audio.',
    },
    ...transactionExtractionSchema.properties,
  },
  required: ['transcript', ...transactionExtractionSchema.required],
};

/**
 * Transcribes and parses a spoken audio clip directly using Gemini multimodal audio.
 */
export async function parseVoiceAudio(
  base64Audio: string,
  mimeType = 'audio/mp4'
): Promise<ParsedVoiceAudioPayload> {
  const ai = getGeminiClient();
  const today = new Date().toISOString().slice(0, 10);

  const response = await generateWithLatestFlash(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: base64Audio,
              mimeType,
            },
          },
          {
            text: `Listen to this spoken finance entry. First transcribe exactly what was spoken into "transcript", then extract a structured transaction. Today's date is ${today}. Resolve relative dates like "yesterday" or "last Friday" relative to ${today}. Pick the best category from [${ALL_CATEGORIES.join(', ')}].`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: voiceAudioExtractionSchema,
    },
  });

  const text = extractResponseText(response);
  if (!text) {
    throw new Error('Gemini did not return parsed audio details.');
  }
  const parsed = JSON.parse(text) as Partial<ParsedVoiceAudioPayload>;
  return {
    ...sanitizeParsedTransaction(parsed),
    transcript: parsed.transcript?.trim() || '',
  };
}

/**
 * Parses a spoken natural-language transcript into structured transaction fields.
 */
export async function parseVoiceTransaction(
  transcript: string
): Promise<ParsedTransactionPayload> {
  const ai = getGeminiClient();
  const today = new Date().toISOString().slice(0, 10);

  const response = await generateWithLatestFlash(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Parse this spoken finance entry into a structured transaction. Today's date is ${today}. Resolve relative dates like "yesterday" or "last Friday" relative to ${today}. Pick the best category from [${ALL_CATEGORIES.join(', ')}].\nSpoken entry: "${transcript}"`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: transactionExtractionSchema,
    },
  });

  const text = extractResponseText(response);
  if (!text) {
    throw new Error('Gemini did not return parsed voice transaction details.');
  }
  return sanitizeParsedTransaction(
    JSON.parse(text) as Partial<ParsedTransactionPayload>
  );
}

export interface SpendingAssistantContext {
  currency: string;
  accounts: AccountRow[];
  budget: BudgetRow | null;
  transactions: TransactionRow[];
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

/**
 * Answers natural-language personal finance questions grounded in live user Supabase data.
 */
export async function askSpendingAssistant(
  question: string,
  context: SpendingAssistantContext
): Promise<string> {
  const ai = getGeminiClient();

  const totalBalance = context.accounts.reduce(
    (acc, a) => acc + Number(a.balance),
    0
  );
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );

  let monthlyIncome = 0;
  let monthlySpent = 0;
  const expenseByCategory: Record<string, number> = {};

  for (const t of context.transactions) {
    const amount = Number(t.amount);
    if (new Date(t.date) >= monthStart) {
      if (t.type === 'INCOME') {
        monthlyIncome += amount;
      } else {
        monthlySpent += amount;
        expenseByCategory[t.category] =
          (expenseByCategory[t.category] ?? 0) + amount;
      }
    }
  }

  const topCategories = Object.entries(expenseByCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([category, total]) => ({
      category,
      total: Math.round(total * 100) / 100,
    }));

  const budgetLimit = context.budget ? Number(context.budget.amount) : null;
  const budgetRemaining =
    budgetLimit !== null ? budgetLimit - monthlySpent : null;
  const budgetPct =
    budgetLimit !== null && budgetLimit > 0
      ? (monthlySpent / budgetLimit) * 100
      : null;

  const accountNameMap = new Map(context.accounts.map((a) => [a.id, a.name]));

  const recentTxs = context.transactions.slice(0, 80).map((t) => ({
    type: t.type,
    amount: Number(t.amount),
    category: t.category,
    account: accountNameMap.get(t.account_id) ?? 'Account',
    description: t.description,
    date: t.date.slice(0, 10),
    input_method: t.input_method,
  }));

  const accountSummary = context.accounts.map((a) => ({
    name: a.name,
    type: a.type,
    balance: Number(a.balance),
    is_default: a.is_default,
  }));

  const systemContext = `You are CashFlow_AI, an intelligent, concise personal finance assistant.
Today's Date: ${now.toISOString().slice(0, 10)}
User Currency: ${context.currency}
Total Net Balance: ${totalBalance.toFixed(2)} ${context.currency}
Month-to-Date Income: ${monthlyIncome.toFixed(2)} ${context.currency}
Month-to-Date Expense: ${monthlySpent.toFixed(2)} ${context.currency}
Monthly Budget Limit: ${budgetLimit !== null ? `${budgetLimit.toFixed(2)} ${context.currency}` : 'Not set'}
Monthly Budget Remaining: ${budgetRemaining !== null ? `${budgetRemaining.toFixed(2)} ${context.currency}` : 'N/A'}
Monthly Budget Usage: ${budgetPct !== null ? `${budgetPct.toFixed(1)}%` : 'N/A'}
Month-to-Date Expense by Category (sorted): ${JSON.stringify(topCategories)}
Accounts: ${JSON.stringify(accountSummary)}
Recent Transactions (up to 80): ${JSON.stringify(recentTxs)}

Rules:
- Ground every number in the user's real data above. Do not fabricate transactions or balances.
- If there are 0 transactions or 0 accounts, state that clearly and suggest adding one.
- Format monetary figures cleanly using ${context.currency}.
- Keep responses practical, clear, and concise (use bullet points when helpful).`;

  // Normalize prior history so Gemini always receives valid alternating user/model turns
  const normalizedHistory: Array<{
    role: 'user' | 'model';
    parts: Array<{ text: string }>;
  }> = [];

  for (const msg of (context.history ?? []).slice(-8)) {
    const text = msg.text.trim();
    if (!text) continue;
    const role = msg.role === 'assistant' ? 'model' : 'user';
    if (normalizedHistory.length === 0 && role === 'model') {
      continue;
    }
    const prev = normalizedHistory[normalizedHistory.length - 1];
    if (prev && prev.role === role) {
      prev.parts.push({ text });
    } else {
      normalizedHistory.push({ role, parts: [{ text }] });
    }
  }

  // Ensure the final appended user question doesn't sit next to another 'user' turn
  if (
    normalizedHistory.length > 0 &&
    normalizedHistory[normalizedHistory.length - 1].role === 'user'
  ) {
    normalizedHistory.pop();
  }

  const response = await generateWithLatestFlash(ai, {
    contents: [
      ...normalizedHistory,
      {
        role: 'user',
        parts: [{ text: question }],
      },
    ],
    config: {
      systemInstruction: systemContext,
    },
  });

  const reply = extractResponseText(response);
  return (
    reply ||
    'I could not generate a response right now. Please try rephrasing your question.'
  );
}
