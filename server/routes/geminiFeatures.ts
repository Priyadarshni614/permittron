import { Router, Request, Response, NextFunction } from 'express';
import {
  FALLBACK_GEMINI_MODEL,
  getGeminiClient,
  PRIMARY_GEMINI_MODEL,
  TRANSCRIBE_GEMINI_MODEL,
} from '../services/gemini.js';
import {
  ExternalServiceError,
  validateBody,
} from '../middleware/errorHandler.js';
import {
  ChatRequestSchema,
  MapsGroundingRequestSchema,
  TranscribeRequestSchema,
} from '../validation/schemas.js';
import { TtlCache, withTimeout } from '../utils/concurrency.js';
import { sanitizeHttpUrl } from '../utils/url.js';
import { logger } from '../utils/logger.js';

export const geminiFeaturesRouter = Router();

interface MapsGroundingPlace {
  uri: string;
  title: string;
  snippet?: string;
}

interface MapsGroundingPayload {
  text: string;
  places: MapsGroundingPlace[];
  groundingChunks: unknown[];
  rateLimited: boolean;
}

export const mapsGroundingCache = new TtlCache<MapsGroundingPayload>(10 * 60 * 1000, 150);

interface GroundingChunkLike {
  maps?: {
    uri?: string;
    title?: string;
    placeAnswerSources?: {
      reviewSnippets?: string[];
    };
  };
}

/**
 * POST /api/maps-grounding
 * Uses gemini-4-hydrogen with googleMaps grounding tool to retrieve verified
 * municipal film offices, permit desks, police/fire film bureaus, and staging areas.
 */
geminiFeaturesRouter.post(
  '/maps-grounding',
  validateBody(MapsGroundingRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    const { query, latitude, longitude } = req.body as {
      query: string;
      latitude?: number;
      longitude?: number;
    };

    const cacheKey = `${query.trim().toLowerCase()}_${latitude ?? ''}_${longitude ?? ''}`;
    const cached = mapsGroundingCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const client = getGeminiClient();

      const config: {
        tools: Array<{ googleMaps: Record<string, never> }>;
        toolConfig?: {
          retrievalConfig: {
            latLng: { latitude: number; longitude: number };
          };
        };
      } = {
        tools: [{ googleMaps: {} }],
      };

      if (typeof latitude === 'number' && typeof longitude === 'number') {
        config.toolConfig = {
          retrievalConfig: {
            latLng: { latitude, longitude },
          },
        };
      }

      const response = await withTimeout(
        client.models.generateContent({
          model: PRIMARY_GEMINI_MODEL,
          contents: query,
          config,
        }),
        20_000,
        'Gemini Maps Grounding'
      );

      const groundingChunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks ||
        []) as GroundingChunkLike[];
      const places: MapsGroundingPlace[] = [];

      for (const chunk of groundingChunks) {
        if (chunk.maps) {
          const safeUri = sanitizeHttpUrl(chunk.maps.uri);
          if (!safeUri) continue;
          places.push({
            uri: safeUri,
            title: chunk.maps.title?.trim() || 'Google Maps Verified Place',
            snippet: chunk.maps.placeAnswerSources?.reviewSnippets?.[0] || '',
          });
        }
      }

      const resultData: MapsGroundingPayload = {
        text: response.text || '',
        places,
        groundingChunks,
        rateLimited: false,
      };

      mapsGroundingCache.set(cacheKey, resultData);
      res.json(resultData);
    } catch (err) {
      logger.warn('Maps Grounding request failed', {
        query: query.slice(0, 80),
        error: err instanceof Error ? err : new Error(String(err)),
      });
      if (err instanceof ExternalServiceError) {
        next(err);
        return;
      }
      next(
        new ExternalServiceError(
          'gemini',
          'Google Maps Grounding is temporarily unavailable. Please try again shortly.',
          502
        )
      );
    }
  }
);

/**
 * POST /api/chat
 * Multi-turn Gemini counsel chatbot supporting gemini-4-hydrogen (default),
 * gemini-3.1-flash-lite (fast), and gemini-3.1-pro-preview (reasoning).
 */
geminiFeaturesRouter.post(
  '/chat',
  validateBody(ChatRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    const { messages, model, systemInstruction, productionContext } = req.body as {
      messages: Array<{ role: 'user' | 'model'; content: string }>;
      model?: string;
      systemInstruction?: string;
      productionContext?: {
        location?: string;
        shootDate?: string;
        shootType?: string;
        crewSize?: number;
        requirements?: {
          nightShoot?: boolean;
          drone?: boolean;
          roadUsage?: boolean;
        };
        input?: {
          location?: string;
          shootDate?: string;
          shootType?: string;
          crewSize?: number;
          requirements?: {
            nightShoot?: boolean;
            drone?: boolean;
            roadUsage?: boolean;
          };
        };
        locationInfo?: { formatted_name?: string };
      } | null;
    };

    let selectedModel = PRIMARY_GEMINI_MODEL;
    if (model === 'gemini-3.1-pro-preview') {
      selectedModel = 'gemini-3.1-pro-preview';
    } else if (model === FALLBACK_GEMINI_MODEL) {
      selectedModel = FALLBACK_GEMINI_MODEL;
    }

    try {
      const client = getGeminiClient();

      let sys = `You are PERMITTRON AI: Senior Film Permitting Counsel & Location Expediter.
Advise filmmakers, producers, location scouts, and production coordinators on commercial filming requirements.
Standards:
- Clarify municipal permit requirements and overlapping jurisdictions (city, county, parks, DOT).
- Explain FAA Part 107 / LAANC drone rules separately from municipal ground takeoff restrictions.
- Explain Certificate of Insurance (COI) Additional Insured wording and liability requirements.
- Distinguish clearly between confirmed public guidelines and general industry estimates. Never fabricate specific municipal ordinance numbers or office phone numbers.
Be concise, practical, and accurate.`;

      if (productionContext) {
        const ctxLocation =
          productionContext.locationInfo?.formatted_name ||
          productionContext.location ||
          productionContext.input?.location ||
          'None';
        const ctxShootDate =
          productionContext.shootDate || productionContext.input?.shootDate || 'None';
        const ctxShootType =
          productionContext.shootType || productionContext.input?.shootType || 'Commercial';
        const ctxCrew = productionContext.crewSize || productionContext.input?.crewSize || 30;
        const ctxReqs = productionContext.requirements || productionContext.input?.requirements;

        sys += `\n\nActive Production Context:
- Target Location: ${ctxLocation}
- Shoot Date: ${ctxShootDate}
- Shoot Type: ${ctxShootType}
- Crew Size: ${ctxCrew}
- Night Shoot: ${ctxReqs?.nightShoot ? 'Yes' : 'No'}
- Drone Operation: ${ctxReqs?.drone ? 'Yes' : 'No'}
- Street/Road Closure: ${ctxReqs?.roadUsage ? 'Yes' : 'No'}`;
      }

      if (systemInstruction) {
        sys += `\n\nUser Custom Focus: ${systemInstruction}`;
      }

      const contents = messages.map((m) => ({
        role: m.role,
        parts: [{ text: m.content }],
      }));

      const response = await withTimeout(
        client.models.generateContent({
          model: selectedModel,
          contents,
          config: {
            systemInstruction: sys,
          },
        }),
        25_000,
        'Gemini Chat'
      );

      res.json({
        reply: response.text || '',
        modelUsed: selectedModel,
      });
    } catch (err) {
      logger.warn('Gemini Chat request failed', {
        model: selectedModel,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      if (err instanceof ExternalServiceError) {
        next(err);
        return;
      }
      next(
        new ExternalServiceError(
          'gemini',
          'AI permitting chat is temporarily unavailable. Please try again shortly.',
          502
        )
      );
    }
  }
);

/**
 * POST /api/transcribe
 * Audio transcription using gemini-3.5-transcribe with strict MIME & payload validation.
 */
geminiFeaturesRouter.post(
  '/transcribe',
  validateBody(TranscribeRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    const { audioData, mimeType } = req.body as {
      audioData: string;
      mimeType: string;
    };

    try {
      const client = getGeminiClient();
      const response = await withTimeout(
        client.models.generateContent({
          model: TRANSCRIBE_GEMINI_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioData,
                },
              },
              {
                text: 'Transcribe this film location voice memo accurately. Output ONLY the clean verbatim transcription text.',
              },
            ],
          },
        }),
        30_000,
        'Gemini Audio Transcription'
      );

      res.json({
        transcript: response.text?.trim() || '',
      });
    } catch (err) {
      logger.warn('Audio transcription failed', {
        mimeType,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      if (err instanceof ExternalServiceError) {
        next(err);
        return;
      }
      next(
        new ExternalServiceError(
          'gemini',
          'Audio transcription service is temporarily unavailable. Please try again.',
          502
        )
      );
    }
  }
);
