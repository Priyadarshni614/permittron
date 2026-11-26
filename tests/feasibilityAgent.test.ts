import { describe, expect, it } from 'vitest';
import { runFeasibilityAgent } from '../server/agents/feasibilityAgent.js';
import {
  InsuranceItem,
  PermitItem,
  RegulationItem,
  TimelineEntry,
} from '../server/types.js';

function makeTimeline(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    permit_id: 'p-1',
    permit_name: 'City Film Permit',
    authority: 'Film Office',
    current_date: '2026-06-01',
    shoot_date: '2026-06-25',
    days_available: 18,
    calendar_days_available: 24,
    business_days_used: true,
    holidays_excluded: 1,
    processing_days: 5,
    recommended_submission_date: '2026-06-15',
    expected_completion_date: '2026-06-08',
    status: 'ON_TIME',
    shortfall_days: 0,
    ...overrides,
  };
}

function makePermit(overrides: Partial<PermitItem> = {}): PermitItem {
  return {
    id: 'p-1',
    name: 'City Film Permit',
    authority: 'Film Office',
    required: true,
    processing_days: 5,
    required_documents: ['COI'],
    application_url: 'https://film.gov',
    source_url: 'https://film.gov',
    is_official_source: true,
    verification_status: 'VERIFIED_SOURCE',
    evidence: 'Official rule',
    ...overrides,
  };
}

function makeInsurance(): InsuranceItem[] {
  return [
    {
      coverage_type: 'Commercial General Liability',
      minimum_amount: '$1,000,000',
      additional_insured_entity: 'City of Los Angeles',
      notes: 'Required',
      source_url: 'https://film.gov/ins',
      is_official_source: true,
      verification_status: 'VERIFIED_SOURCE',
    },
  ];
}

describe('feasibilityAgent', () => {
  it('returns FEASIBLE with high score when all permits are ON_TIME and no restrictions block shoot', () => {
    const permits = [makePermit()];
    const timeline = [makeTimeline()];
    const regs: RegulationItem[] = [
      {
        category: 'public_space',
        title: 'Standard Filming Hours',
        rule: 'Allowed 7am-10pm with permit.',
        restriction_level: 'PERMITTED',
        evidence: 'City guideline',
        source_url: 'https://film.gov',
        is_official_source: true,
        verification_status: 'VERIFIED_SOURCE',
      },
    ];

    const { feasibility, risks } = runFeasibilityAgent(permits, timeline, regs, makeInsurance());

    expect(feasibility.status).toBe('FEASIBLE');
    expect(feasibility.risk_level).toBe('LOW');
    expect(feasibility.feasibility_score).toBeGreaterThanOrEqual(85);
    expect(feasibility.primary_blocker).toBeNull();
    expect(risks).toHaveLength(0);
  });

  it('caps score <= 42 and marks NOT_FEASIBLE when a permit is TOO_LATE with primary blocker', () => {
    const permits = [makePermit({ name: 'National Park Special Use Permit', processing_days: 30, status: 'TOO_LATE' })];
    const timeline = [
      makeTimeline({
        permit_name: 'National Park Special Use Permit',
        authority: 'National Park Service',
        processing_days: 30,
        days_available: 10,
        status: 'TOO_LATE',
        shortfall_days: 20,
      }),
    ];

    const { feasibility, risks } = runFeasibilityAgent(permits, timeline, [], makeInsurance());

    expect(feasibility.status).toBe('NOT_FEASIBLE');
    expect(feasibility.risk_level).toBe('HIGH');
    expect(feasibility.feasibility_score).toBeLessThanOrEqual(42);
    expect(feasibility.primary_blocker).toMatchObject({
      permit_name: 'National Park Special Use Permit',
      shortfall_days: 20,
      estimated_processing_days: 30,
      days_available: 10,
    });
    expect(risks.some((r) => r.type === 'TIMELINE' && r.severity === 'HIGH')).toBe(true);
  });

  it('marks NOT_FEASIBLE when a PROHIBITED regulation exists even if timelines are ON_TIME', () => {
    const permits = [makePermit()];
    const timeline = [makeTimeline({ status: 'ON_TIME' })];
    const regs: RegulationItem[] = [
      {
        category: 'drone',
        title: 'Federal Park UAS Ban',
        rule: 'All unmanned aircraft launches prohibited within park boundary.',
        restriction_level: 'PROHIBITED',
        evidence: '36 CFR 1.5',
        source_url: 'https://nps.gov/drones',
        is_official_source: true,
        verification_status: 'VERIFIED_SOURCE',
      },
    ];

    const { feasibility, risks } = runFeasibilityAgent(permits, timeline, regs, makeInsurance());

    expect(feasibility.status).toBe('NOT_FEASIBLE');
    expect(feasibility.risk_level).toBe('HIGH');
    expect(feasibility.feasibility_score).toBeLessThanOrEqual(42);
    expect(feasibility.primary_blocker?.permit_name).toBe('Federal Park UAS Ban');
    expect(risks.some((r) => r.type === 'REGULATORY' && r.severity === 'HIGH')).toBe(true);
  });

  it('marks AT_RISK when permits have tight buffer and warns on unconfirmed/empty permits', () => {
    const permits = [
      makePermit({ id: 'p-risk', processing_days: 12 }),
      makePermit({ id: 'p-unconf', processing_days: null }),
    ];
    const timeline = [
      makeTimeline({ permit_id: 'p-risk', status: 'AT_RISK', processing_days: 12, days_available: 14 }),
      makeTimeline({ permit_id: 'p-unconf', status: 'NEEDS_CONFIRMATION', processing_days: null }),
    ];

    const { feasibility, risks } = runFeasibilityAgent(permits, timeline, [], []);
    expect(feasibility.status).toBe('AT_RISK');
    expect(feasibility.risk_level).toBe('MEDIUM');
    expect(feasibility.feasibility_score).toBeGreaterThanOrEqual(48);
    expect(feasibility.feasibility_score).toBeLessThanOrEqual(72);
    expect(risks.some((r) => r.type === 'TIMELINE' && r.severity === 'MEDIUM')).toBe(true);
    expect(risks.some((r) => r.type === 'PERMIT' && r.severity === 'LOW')).toBe(true);

    // Empty permits check
    const emptyRes = runFeasibilityAgent([], [], [], []);
    expect(emptyRes.risks.some((r) => r.title.includes('No Verified Permit Schedule Found'))).toBe(true);
  });
});
