import { describe, expect, it } from 'vitest';
import { runTimelineAgent } from '../server/agents/timelineAgent.js';
import { PermitItem } from '../server/types.js';
import { parseDateISO } from '../server/utils/businessDays.js';

function makePermit(overrides: Partial<PermitItem> = {}): PermitItem {
  return {
    id: 'permit-1',
    name: 'Commercial Filming Permit',
    authority: 'City Film Office',
    required: true,
    processing_days: 5,
    required_documents: ['Certificate of Insurance'],
    application_url: 'https://film.lacity.gov',
    source_url: 'https://film.lacity.gov/permits',
    is_official_source: true,
    verification_status: 'VERIFIED_SOURCE',
    evidence: 'Standard 5 business day review.',
    ...overrides,
  };
}

describe('timelineAgent', () => {
  it('classifies ON_TIME, AT_RISK, TOO_LATE, and NEEDS_CONFIRMATION statuses using business days', () => {
    // Base date: Mon 2026-06-01; Shoot date: Tue 2026-06-16
    // Business days strictly after Jun 1 up to Jun 16 = 11 business days (Jun 2..5 = 4, Jun 8..12 = 5, Jun 15..16 = 2)
    // Juneteenth is Jun 19 so 0 federal holidays in window.
    const baseDate = parseDateISO('2026-06-01');
    const shootDateStr = '2026-06-16';

    const permits: PermitItem[] = [
      makePermit({ id: 'p-ontime', name: 'Fast Permit', processing_days: 5 }), // 11 >= 5 + 5 -> ON_TIME
      makePermit({ id: 'p-risk', name: 'Tight Permit', processing_days: 9 }), // 9 <= 11 < 14 -> AT_RISK
      makePermit({ id: 'p-late', name: 'Park Permit', processing_days: 15 }), // 11 < 15 -> TOO_LATE (shortfall 4)
      makePermit({ id: 'p-unknown', name: 'Unstated Permit', processing_days: null }), // NEEDS_CONFIRMATION
    ];

    const { timeline, updatedPermits } = runTimelineAgent(permits, shootDateStr, baseDate);

    expect(timeline).toHaveLength(4);
    expect(timeline[0]).toMatchObject({
      permit_id: 'p-ontime',
      days_available: 11,
      calendar_days_available: 15,
      business_days_used: true,
      holidays_excluded: 0,
      status: 'ON_TIME',
      shortfall_days: 0,
    });

    expect(timeline[1]).toMatchObject({
      permit_id: 'p-risk',
      status: 'AT_RISK',
      shortfall_days: 0,
    });

    expect(timeline[2]).toMatchObject({
      permit_id: 'p-late',
      status: 'TOO_LATE',
      shortfall_days: 4,
    });

    expect(timeline[3]).toMatchObject({
      permit_id: 'p-unknown',
      processing_days: null,
      status: 'NEEDS_CONFIRMATION',
      shortfall_days: 0,
      recommended_submission_date: 'Immediate inquiry recommended',
      expected_completion_date: 'Subject to authority review',
    });

    expect(updatedPermits[2].status).toBe('TOO_LATE');
    expect(updatedPermits[2].days_shortfall).toBe(4);
    expect(updatedPermits[3].status).toBe('NEEDS_CONFIRMATION');
  });

  it('accounts for federal and custom holidays in business day availability and recommended submission dates', () => {
    // Base date: Mon 2026-06-29; Shoot date: Mon 2026-07-06
    // Calendar days = 7 (Tue 30, Wed Jul 1, Thu Jul 2, Fri Jul 3 [Observed Jul 4], Sat/Sun weekend, Mon Jul 6)
    // Business days without custom holidays = 4 (Jun 30, Jul 1, Jul 2, Jul 6), holidays_excluded = 1
    const baseDate = parseDateISO('2026-06-29');
    const shootDateStr = '2026-07-06';

    const permits = [makePermit({ id: 'p-1', processing_days: 4 })];

    const defaultRun = runTimelineAgent(permits, shootDateStr, baseDate);
    expect(defaultRun.timeline[0].days_available).toBe(4);
    expect(defaultRun.timeline[0].holidays_excluded).toBe(1);
    expect(defaultRun.timeline[0].status).toBe('AT_RISK');

    // Add custom municipal furlough day on 2026-07-02 -> now only 3 business days available -> TOO_LATE
    const customHolidayRun = runTimelineAgent(permits, shootDateStr, baseDate, {
      holidays: ['2026-07-02'],
    });
    expect(customHolidayRun.timeline[0].days_available).toBe(3);
    expect(customHolidayRun.timeline[0].holidays_excluded).toBe(2);
    expect(customHolidayRun.timeline[0].status).toBe('TOO_LATE');
    expect(customHolidayRun.timeline[0].shortfall_days).toBe(1);
  });
});
