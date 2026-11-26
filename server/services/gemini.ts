import { GoogleGenAI } from '@google/genai';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { withTimeout } from '../utils/concurrency.js';
import { logger } from '../utils/logger.js';

let geminiClient: GoogleGenAI | null = null;

export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';
export const TRANSCRIBE_GEMINI_MODEL = 'gemini-3.5-transcribe';
export const LIVE_GEMINI_MODEL = 'gemini-3.8-live';

export const SUPPORTED_MODELS = [
  PRIMARY_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
] as const;

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ExternalServiceError(
      'gemini',
      'Gemini AI integration is not configured on the server.',
      503
    );
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  return geminiClient;
}

export interface GenerateWithRetryConfig {
  responseMimeType?: string;
  systemInstruction?: string;
  timeoutMs?: number;
  models?: readonly string[];
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('timed out') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('unavailable') ||
    msg.includes('econnreset')
  );
}

/**
 * Robust generator with strict timeouts, exponential backoff, and model failover
 * across supported active Gemini models.
 */
export async function generateContentWithRetry(
  prompt: string,
  config: GenerateWithRetryConfig = {}
): Promise<string> {
  const client = getGeminiClient();
  const models = config.models && config.models.length > 0 ? config.models : SUPPORTED_MODELS;
  const timeoutMs = config.timeoutMs ?? 25_000;

  let lastError: unknown = null;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
    const model = models[modelIndex];
    const maxAttempts = isRetryableGeminiError(lastError) ? 1 : 2;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const res = await withTimeout(
          client.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: config.responseMimeType || 'application/json',
              ...(config.systemInstruction ? { systemInstruction: config.systemInstruction } : {}),
            },
          }),
          timeoutMs,
          `Gemini generateContent (${model})`
        );

        const text = res.text?.trim();
        if (text) {
          return text;
        }
        throw new Error(`Model ${model} returned an empty response.`);
      } catch (err) {
        lastError = err;
        logger.warn('Gemini model attempt failed', {
          model,
          attempt: attempt + 1,
          error: err instanceof Error ? err : new Error(String(err)),
        });

        if (attempt + 1 < maxAttempts && isRetryableGeminiError(err)) {
          const backoffMs = 250 * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
        break;
      }
    }

    if (modelIndex + 1 < models.length) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  if (lastError instanceof ExternalServiceError) {
    throw lastError;
  }

  throw new ExternalServiceError(
    'gemini',
    'AI research service is temporarily unavailable. Please try again shortly.',
    502
  );
}
