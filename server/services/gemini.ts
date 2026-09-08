import { GoogleGenAI } from '@google/genai';

let geminiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY environment variable is missing or unconfigured.');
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

// Priority models that are active and supported per Gemini API guidelines
export const SUPPORTED_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.1-pro-preview',
];

export const PRIMARY_GEMINI_MODEL = SUPPORTED_MODELS[0];
export const GEMINI_MODEL = PRIMARY_GEMINI_MODEL;

/**
 * Robust generator with automatic model failover across supported active models
 * to handle rate-limits (429) or transient spikes (503) seamlessly.
 */
export async function generateContentWithRetry(
  prompt: string,
  config: { responseMimeType?: string; temperature?: number } = {}
): Promise<string> {
  const client = getGeminiClient();
  let lastError: any = null;

  for (const model of SUPPORTED_MODELS) {
    try {
      const res = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: config.responseMimeType || 'application/json',
          temperature: config.temperature ?? 0.1,
        },
      });

      const text = res.text?.trim();
      if (text) {
        return text;
      }
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || err);
      console.warn(`Model ${model} encountered error: ${msg}. Attempting next available model...`);
      // Brief pause before trying the next model
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  throw lastError;
}
