import { describe, expect, it } from 'vitest';
import {
  parseAndValidateAiJson,
  UnifiedResearchResponseSchema,
} from '../server/validation/schemas.js';
import {
  buildSourcePromptContext,
  normalizePermits,
  resolveProvenance,
} from '../server/agents/provenance.js';
import { isOfficialSourceUrl, sanitizeHttpUrl } from '../server/utils/url.js';
import { ParallelSearchResultItem } from '../server/types.js';

describe('permit extraction, provenance, and URL sanitization', () => {
  it('sanitizes URLs and blocks javascript/data/invalid schemes', () => {
    expect(sanitizeHttpUrl('https://film.lacity.gov/apply')).toBe('https://film.lacity.gov/apply');
    expect(sanitizeHttpUrl('http://nyc.gov/film')).toBe('http://nyc.gov/film');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeHttpUrl('not a url')).toBe('');
    expect(sanitizeHttpUrl(null)).toBe('');
  });

  it('distinguishes official .gov/municipal film office domains from commercial blogs', () => {
    expect(isOfficialSourceUrl('https://planning.lacity.gov/film')).toBe(true);
    expect(isOfficialSourceUrl('https://www.nyc.gov/site/mome/index.page')).toBe(true);
    expect(isOfficialSourceUrl('https://film.ca.gov/permits')).toBe(true);
    expect(isOfficialSourceUrl('https://www.filmla.com/for-filmmakers/permits/')).toBe(true);
    expect(isOfficialSourceUrl('https://random-film-blog.example.com/tips')).toBe(false);
  });

  it('parses clean JSON and markdown-fenced JSON via parseAndValidateAiJson and rejects malformed outputs', () => {
    const fenced = '```json\n{"permits":[{"name":"City Film Permit","processing_days":5}]}\n```';
    const parsed = parseAndValidateAiJson(fenced, UnifiedResearchResponseSchema);
    expect(parsed.permits).toHaveLength(1);
    expect(parsed.permits[0].name).toBe('City Film Permit');
    expect(parsed.permits[0].processing_days).toBe(5);

    expect(() => parseAndValidateAiJson('{bad json', UnifiedResearchResponseSchema)).toThrow();
    expect(() =>
      parseAndValidateAiJson(
        JSON.stringify({ permits: [{ processing_days: 5 }] }), // missing required name
        UnifiedResearchResponseSchema
      )
    ).toThrow();
  });

  it('tags permits as VERIFIED_SOURCE, AI_SYNTHESIS, or UNCONFIRMED accurately based on evidence and processing_days', () => {
    const retrievedSources: ParallelSearchResultItem[] = [
      {
        query: 'los angeles film permit',
        title: 'FilmLA Official Permit Rules',
        url: 'https://www.nyc.gov/site/mome/permits/permits.page',
        snippet: 'Applications require 4 business days.',
        source: 'www.nyc.gov',
        published_date: '2026-03-10',
        is_official_source: true,
      },
    ];

    const permits = normalizePermits(
      [
        {
          id: 'p-verified',
          name: 'NYC Filming Permit',
          authority: 'MOME',
          processing_days: 4,
          source_url: 'https://www.nyc.gov/site/mome/permits/permits.page',
          application_url: 'javascript:alert(1)', // should be stripped!
          evidence: 'Stated 4 business days',
        },
        {
          id: 'p-unconfirmed',
          name: 'Custom Drone Waiver',
          authority: 'Local Aviation Desk',
          processing_days: null,
          source_url: '',
          evidence: 'Needs direct office confirmation',
        },
      ],
      retrievedSources
    );

    expect(permits[0]).toMatchObject({
      verification_status: 'VERIFIED_SOURCE',
      is_official_source: true,
      source_date: '2026-03-10',
      application_url: '',
    });

    expect(permits[1]).toMatchObject({
      processing_days: null,
      verification_status: 'UNCONFIRMED',
    });

    // When no search sources exist and processing_days is provided, mark AI_SYNTHESIS (never VERIFIED_SOURCE)
    const aiSynth = resolveProvenance('https://some-guide.example.org/info', []);
    expect(aiSynth.verification_status).toBe('AI_SYNTHESIS');
    expect(aiSynth.is_official_source).toBe(false);
  });

  it('builds explicit prompt context with or without retrieved sources', () => {
    expect(buildSourcePromptContext([])).toContain('No live web search results were retrieved');
    const context = buildSourcePromptContext([
      {
        query: 'q',
        title: 'Official Rules',
        url: 'https://city.gov/film',
        snippet: 'Rule snippet',
        source: 'city.gov',
        published_date: '2026-01-15',
        is_official_source: true,
      },
    ]);
    expect(context).toContain('[Source #1 - OFFICIAL]');
    expect(context).toContain('Published: 2026-01-15');
  });
});
