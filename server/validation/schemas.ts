import { z } from 'zod';

export const ShootTypeSchema = z.enum([
  'Film',
  'Commercial',
  'Music Video',
  'Documentary',
  'Short Film',
  'Still Photography',
]);

export const ProductionRequirementsSchema = z.object({
  dayShoot: z.boolean().default(true),
  nightShoot: z.boolean().default(false),
  drone: z.boolean().default(false),
  roadUsage: z.boolean().default(false),
  publicSpace: z.boolean().default(false),
  largeEquipment: z.boolean().default(false),
  specialEffects: z.boolean().default(false),
  stunts: z.boolean().default(false),
  notes: z.string().trim().max(2000, 'Production notes must be 2000 characters or fewer.').optional().default(''),
});

export const ProductionInputSchema = z.object({
  location: z
    .string()
    .trim()
    .min(2, 'Location must be at least 2 characters.')
    .max(200, 'Location must be 200 characters or fewer.'),
  shootDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'shootDate must be formatted as YYYY-MM-DD.'),
  shootDurationDays: z.coerce
    .number()
    .int()
    .min(1, 'Shoot duration must be at least 1 day.')
    .max(90, 'Shoot duration cannot exceed 90 days.')
    .default(1),
  crewSize: z.coerce
    .number()
    .int()
    .min(1, 'Crew size must be at least 1.')
    .max(1000, 'Crew size cannot exceed 1000.')
    .default(15),
  shootType: ShootTypeSchema.default('Commercial'),
  requirements: ProductionRequirementsSchema.default({
    dayShoot: true,
    nightShoot: false,
    drone: false,
    roadUsage: false,
    publicSpace: false,
    largeEquipment: false,
    specialEffects: false,
    stunts: false,
    notes: '',
  }),
  holidays: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Holiday dates must be YYYY-MM-DD.'))
    .max(50)
    .optional(),
});

export const MapsGroundingRequestSchema = z.object({
  query: z.string().trim().min(2, 'Query is required.').max(500, 'Query is too long.'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const ChatMessageInputSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string().trim().min(1, 'Message content cannot be empty.').max(8000, 'Message is too long.'),
});

export const ChatRequestSchema = z.object({
  messages: z.array(ChatMessageInputSchema).min(1, 'At least one message is required.').max(50),
  model: z
    .enum([
      'gemini-4-hydrogen',
      'gemini-3.5-flash',
      'gemini-3.1-flash-lite',
      'gemini-3.1-pro-preview',
    ])
    .optional(),
  systemInstruction: z.string().trim().max(2000).optional(),
  productionContext: z
    .object({
      location: z.string().max(250).optional(),
      shootDate: z.string().max(30).optional(),
      shootType: z.string().max(60).optional(),
      crewSize: z.number().int().min(1).max(1000).optional(),
      requirements: ProductionRequirementsSchema.partial().optional(),
      input: z
        .object({
          location: z.string().max(250).optional(),
          shootDate: z.string().max(30).optional(),
          shootType: z.string().max(60).optional(),
          crewSize: z.number().int().min(1).max(1000).optional(),
          requirements: ProductionRequirementsSchema.partial().optional(),
        })
        .optional(),
      locationInfo: z.object({ formatted_name: z.string().max(250).optional() }).optional(),
    })
    .passthrough()
    .optional()
    .nullable(),
});

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/ogg;codecs=opus',
] as const;

export const MAX_AUDIO_BASE64_LENGTH = 9_500_000; // ~7MB binary audio

export const TranscribeRequestSchema = z.object({
  audioData: z
    .string()
    .trim()
    .min(16, 'Audio payload is empty or too short.')
    .max(MAX_AUDIO_BASE64_LENGTH, 'Audio upload exceeds maximum allowed size.')
    .regex(/^[A-Za-z0-9+/=\s]+$/, 'audioData must be valid base64.'),
  mimeType: z
    .string()
    .trim()
    .refine(
      (val) => {
        const normalized = val.toLowerCase().split(';')[0].trim();
        return ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg'].includes(
          normalized
        );
      },
      { message: 'Unsupported audio MIME type.' }
    )
    .default('audio/webm'),
});

// =============================================================================
// AI Output Validation Schemas
// =============================================================================

export const AiLocationSchema = z.object({
  raw_input: z.string().optional(),
  formatted_name: z.string().min(1).default('Unknown Location'),
  country: z.string().default('United States'),
  state_province: z.string().default(''),
  city: z.string().default(''),
  local_authority: z.string().default('Municipal Film Office'),
  jurisdictions: z.array(z.string()).default([]),
  special_areas: z.array(z.string()).default([]),
  protected_areas: z.array(z.string()).default([]),
});

export const AiJurisdictionSchema = z.object({
  name: z.string().min(1),
  level: z
    .enum(['City', 'County', 'State', 'Federal', 'Special District', 'Park District'])
    .catch('City'),
  authority: z.string().min(1).default('Local Authority'),
  website: z.string().optional().default(''),
});

export const AiPermitSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  authority: z.string().min(1).default('Municipal Film Office'),
  required: z.boolean().default(true),
  processing_days: z.number().int().min(0).max(365).nullable().catch(null),
  required_documents: z.array(z.string()).default([]),
  application_url: z.string().optional().default(''),
  source_url: z.string().optional().default(''),
  evidence: z.string().default('Verify directly with issuing municipal authority.'),
});

export const AiRegulationSchema = z.object({
  category: z
    .enum([
      'night_shooting',
      'drone',
      'road_closure',
      'noise',
      'public_space',
      'special_effects',
      'environmental',
    ])
    .catch('public_space'),
  title: z.string().min(1),
  rule: z.string().min(1),
  restriction_level: z
    .enum(['PERMITTED', 'RESTRICTED', 'PROHIBITED', 'REQUIRES_PERMIT'])
    .catch('RESTRICTED'),
  evidence: z.string().default('Municipal filming guidance.'),
  source_url: z.string().optional().default(''),
});

export const AiInsuranceSchema = z.object({
  coverage_type: z.string().min(1),
  minimum_amount: z.string().min(1).default('$1,000,000'),
  additional_insured_entity: z.string().min(1).default('Local Municipal Authority'),
  notes: z.string().default('Certificate of Insurance with Additional Insured endorsement required.'),
  source_url: z.string().optional().default(''),
});

export const AiAlternativeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  distance: z.string().default('Nearby region'),
  feasibility_score: z.number().min(0).max(100).catch(85),
  risk_level: z.enum(['LOW', 'MEDIUM', 'HIGH']).catch('LOW'),
  processing_days: z.number().int().min(0).max(180).catch(5),
  permit_count: z.number().int().min(0).max(20).catch(1),
  why_better: z.string().default('Faster municipal processing window.'),
  key_differences: z.array(z.string()).default([]),
  restrictions: z.array(z.string()).default([]),
  source_url: z.string().optional().default(''),
  is_recommended: z.boolean().optional(),
});

export const UnifiedResearchResponseSchema = z.object({
  location: AiLocationSchema.optional(),
  jurisdictions: z.array(AiJurisdictionSchema).default([]),
  permits: z.array(AiPermitSchema).default([]),
  regulations: z.array(AiRegulationSchema).default([]),
  insurance_requirements: z.array(AiInsuranceSchema).default([]),
  alternatives: z.array(AiAlternativeSchema).default([]),
});

export const FeeRefinementResponseSchema = z.object({
  currency: z.string().default('USD'),
  notes: z.string().optional(),
  cost_saving_recommendations: z.array(z.string()).optional(),
});

export const MappingResponseSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  formattedAddress: z.string().optional(),
  jurisdictionZoneName: z.string().optional(),
  airspace: z
    .object({
      classification: z.string().optional(),
      status: z.enum(['CLEAR', 'ADVISORY', 'RESTRICTED', 'PROHIBITED']).catch('ADVISORY'),
      ceilingFeet: z.number().min(0).max(18000).catch(400),
      bufferRadiusMeters: z.number().min(50).max(50000).catch(1000),
      description: z.string().optional(),
      notices: z.array(z.string()).optional(),
      faaWaiverRequired: z.boolean().optional(),
    })
    .optional(),
  nearestHospital: z
    .object({
      name: z.string().min(1),
      distanceMiles: z.number().min(0).max(500).catch(3.0),
      driveTimeMinutes: z.number().min(1).max(300).catch(10),
      traumaLevel: z.string().default('Emergency / Trauma Center'),
      emergencyPhone: z.string().default('911'),
      address: z.string().default('Nearest emergency medical facility'),
    })
    .optional(),
});

export const DiscoveredSourceSchema = z.object({
  query: z.string().optional(),
  title: z.string().min(1),
  url: z.string().min(1),
  snippet: z.string().default(''),
  source: z.string().optional(),
});

/**
 * Strips markdown code fences if present, parses JSON safely, and validates against a Zod schema.
 */
export function parseAndValidateAiJson<T>(rawText: string, schema: z.ZodType<T>): T {
  let cleaned = rawText.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(cleaned);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  const parsed: unknown = JSON.parse(cleaned);
  return schema.parse(parsed);
}
