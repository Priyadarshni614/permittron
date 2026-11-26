import { describe, expect, it } from 'vitest';
import {
  addBusinessDays,
  buildHolidaySet,
  countBusinessDaysBetween,
  formatDateISO,
  getUsFederalHolidaysForYear,
  isBusinessDay,
  isWeekend,
  parseDateISO,
  subtractBusinessDays,
} from '../server/utils/businessDays.js';

describe('businessDays utilities', () => {
  it('parses valid YYYY-MM-DD dates and rejects invalid format or calendar dates', () => {
    const valid = parseDateISO('2026-06-15');
    expect(formatDateISO(valid)).toBe('2026-06-15');

    expect(() => parseDateISO('06/15/2026')).toThrow(/Invalid date format/);
    expect(() => parseDateISO('2026-02-30')).toThrow(/Invalid calendar date/);
    expect(() => parseDateISO('2026-04-31')).toThrow(/Invalid calendar date/);
  });

  it('excludes weekends accurately between Friday and Monday', () => {
    const friday = parseDateISO('2026-06-05'); // Friday
    const monday = parseDateISO('2026-06-08'); // Monday
    const saturday = parseDateISO('2026-06-06');
    const sunday = parseDateISO('2026-06-07');

    expect(isWeekend(saturday)).toBe(true);
    expect(isWeekend(sunday)).toBe(true);
    expect(isWeekend(friday)).toBe(false);

    const friToMon = countBusinessDaysBetween(friday, monday);
    expect(friToMon).toEqual({
      businessDays: 1,
      calendarDays: 3,
      holidaysExcluded: 0,
    });

    const satToSun = countBusinessDaysBetween(saturday, sunday);
    expect(satToSun).toEqual({
      businessDays: 0,
      calendarDays: 1,
      holidaysExcluded: 0,
    });
  });

  it('computes US federal holidays including observed weekend shifts', () => {
    const holidays2026 = getUsFederalHolidaysForYear(2026);
    // July 4, 2026 is Saturday -> observed Friday July 3, 2026
    expect(holidays2026.has('2026-07-03')).toBe(true);
    // Thanksgiving 2026 is 4th Thursday of Nov -> 2026-11-26
    expect(holidays2026.has('2026-11-26')).toBe(true);
    // Memorial Day 2026 is last Monday of May -> 2026-05-25
    expect(holidays2026.has('2026-05-25')).toBe(true);
    // New Year's Day 2026 -> 2026-01-01
    expect(holidays2026.has('2026-01-01')).toBe(true);
  });

  it('excludes default federal holidays and custom configurable holidays', () => {
    // 2026-11-25 (Wed) -> 2026-11-30 (Mon): Thu 26 is Thanksgiving, Fri 27 normal, Sat/Sun weekend, Mon 30 business day
    const start = parseDateISO('2026-11-25');
    const end = parseDateISO('2026-11-30');

    const withFederal = countBusinessDaysBetween(start, end);
    expect(withFederal).toEqual({
      businessDays: 2, // Fri Nov 27 + Mon Nov 30
      calendarDays: 5,
      holidaysExcluded: 1, // Thanksgiving Nov 26
    });

    // Add custom municipal closure on Friday Nov 27
    const withCustom = countBusinessDaysBetween(start, end, {
      holidays: ['2026-11-27'],
    });
    expect(withCustom).toEqual({
      businessDays: 1, // Only Mon Nov 30
      calendarDays: 5,
      holidaysExcluded: 2,
    });

    // Disable default federal holidays and supply only custom holiday
    const customOnly = countBusinessDaysBetween(start, end, {
      includeDefaultFederalHolidays: false,
      holidays: ['2026-11-27'],
    });
    expect(customOnly).toEqual({
      businessDays: 2, // Thu Nov 26 + Mon Nov 30
      calendarDays: 5,
      holidaysExcluded: 1, // Custom Nov 27
    });
  });

  it('handles cross-year boundaries including New Years Day holiday', () => {
    // 2026-12-29 (Tue) -> 2027-01-04 (Mon): Wed Dec 30 (1), Thu Dec 31 (2), Fri Jan 1 Holiday, Sat/Sun weekend, Mon Jan 4 (3)
    const start = parseDateISO('2026-12-29');
    const end = parseDateISO('2027-01-04');
    const counts = countBusinessDaysBetween(start, end);

    expect(counts).toEqual({
      businessDays: 3,
      calendarDays: 6,
      holidaysExcluded: 1,
    });
  });

  it('returns zero counts when endDate <= startDate', () => {
    const d1 = parseDateISO('2026-08-10');
    const d0 = parseDateISO('2026-08-05');
    expect(countBusinessDaysBetween(d1, d1)).toEqual({
      businessDays: 0,
      calendarDays: 0,
      holidaysExcluded: 0,
    });
    expect(countBusinessDaysBetween(d1, d0)).toEqual({
      businessDays: 0,
      calendarDays: 0,
      holidaysExcluded: 0,
    });
  });

  it('adds and subtracts business days skipping weekends and holidays', () => {
    const wedBeforeThanksgiving = parseDateISO('2026-11-25');
    // +1 business day skips Thanksgiving (Nov 26) -> Friday Nov 27
    expect(formatDateISO(addBusinessDays(wedBeforeThanksgiving, 1))).toBe('2026-11-27');
    // +2 business days -> Monday Nov 30
    expect(formatDateISO(addBusinessDays(wedBeforeThanksgiving, 2))).toBe('2026-11-30');

    // Subtract 1 business day from Friday Nov 27 -> Wednesday Nov 25
    expect(formatDateISO(subtractBusinessDays(parseDateISO('2026-11-27'), 1))).toBe('2026-11-25');
    // Build holiday set check
    const set = buildHolidaySet([2026], { holidays: ['2026-08-14'] });
    expect(isBusinessDay(parseDateISO('2026-08-14'), set)).toBe(false);
    expect(isBusinessDay(parseDateISO('2026-08-13'), set)).toBe(true);
  });
});
