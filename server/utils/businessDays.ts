export interface BusinessDayOptions {
  /** Custom YYYY-MM-DD holiday dates to exclude in addition to default US federal holidays */
  holidays?: string[];
  /** Disable default US federal holiday calendar when testing custom-only schedules */
  includeDefaultFederalHolidays?: boolean;
}

/**
 * Formats a local calendar Date as YYYY-MM-DD without UTC timezone drift.
 */
export function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a normalized local midnight Date.
 * Throws if invalid calendar date.
 */
export function parseDateISO(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  parsed.setHours(0, 0, 0, 0);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new Error(`Invalid calendar date "${dateStr}".`);
  }
  return parsed;
}

function nthWeekdayOfMonth(year: number, monthIndex: number, weekday: number, nth: number): Date {
  const first = new Date(year, monthIndex, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  const dayOfMonth = 1 + offset + (nth - 1) * 7;
  const d = new Date(year, monthIndex, dayOfMonth);
  d.setHours(0, 0, 0, 0);
  return d;
}

function lastWeekdayOfMonth(year: number, monthIndex: number, weekday: number): Date {
  const last = new Date(year, monthIndex + 1, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  const d = new Date(year, monthIndex, last.getDate() - offset);
  d.setHours(0, 0, 0, 0);
  return d;
}

function observedHoliday(d: Date): Date {
  const day = d.getDay();
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  if (day === 6) {
    // Saturday -> observed Friday
    copy.setDate(copy.getDate() - 1);
  } else if (day === 0) {
    // Sunday -> observed Monday
    copy.setDate(copy.getDate() + 1);
  }
  return copy;
}

/**
 * Generates standard US federal municipal office holidays for a given year.
 * Film offices and municipal permit desks are closed on these dates.
 */
export function getUsFederalHolidaysForYear(year: number): Set<string> {
  const holidays = [
    observedHoliday(new Date(year, 0, 1)), // New Year's Day
    nthWeekdayOfMonth(year, 0, 1, 3), // MLK Jr. Day (3rd Monday Jan)
    nthWeekdayOfMonth(year, 1, 1, 3), // Presidents' Day (3rd Monday Feb)
    lastWeekdayOfMonth(year, 4, 1), // Memorial Day (Last Monday May)
    observedHoliday(new Date(year, 5, 19)), // Juneteenth
    observedHoliday(new Date(year, 6, 4)), // Independence Day
    nthWeekdayOfMonth(year, 8, 1, 1), // Labor Day (1st Monday Sep)
    nthWeekdayOfMonth(year, 9, 1, 2), // Indigenous Peoples' / Columbus Day (2nd Mon Oct)
    observedHoliday(new Date(year, 10, 11)), // Veterans Day
    nthWeekdayOfMonth(year, 10, 4, 4), // Thanksgiving (4th Thursday Nov)
    observedHoliday(new Date(year, 11, 25)), // Christmas Day
  ];

  return new Set(holidays.map(formatDateISO));
}

export function buildHolidaySet(years: number[], options: BusinessDayOptions = {}): Set<string> {
  const set = new Set<string>();
  const includeDefaults = options.includeDefaultFederalHolidays !== false;

  if (includeDefaults) {
    for (const year of years) {
      for (const h of getUsFederalHolidaysForYear(year)) {
        set.add(h);
      }
    }
  }

  if (Array.isArray(options.holidays)) {
    for (const h of options.holidays) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(h.trim())) {
        set.add(h.trim());
      }
    }
  }

  return set;
}

export function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}

export function isBusinessDay(d: Date, holidaySet: Set<string>): boolean {
  if (isWeekend(d)) return false;
  return !holidaySet.has(formatDateISO(d));
}

/**
 * Counts business days strictly after `startDate` up to and including `endDate`.
 * Returns 0 if `endDate <= startDate`.
 */
export function countBusinessDaysBetween(
  startDate: Date,
  endDate: Date,
  options: BusinessDayOptions = {}
): { businessDays: number; calendarDays: number; holidaysExcluded: number } {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  if (end.getTime() <= start.getTime()) {
    return { businessDays: 0, calendarDays: 0, holidaysExcluded: 0 };
  }

  const years: number[] = [];
  for (let y = start.getFullYear(); y <= end.getFullYear(); y += 1) {
    years.push(y);
  }
  const holidaySet = buildHolidaySet(years, options);

  let businessDays = 0;
  let calendarDays = 0;
  let holidaysExcluded = 0;

  const cursor = new Date(start);
  while (cursor.getTime() < end.getTime()) {
    cursor.setDate(cursor.getDate() + 1);
    calendarDays += 1;

    if (!isWeekend(cursor)) {
      if (holidaySet.has(formatDateISO(cursor))) {
        holidaysExcluded += 1;
      } else {
        businessDays += 1;
      }
    }
  }

  return { businessDays, calendarDays, holidaysExcluded };
}

/**
 * Adds `businessDays` forward from `startDate`, skipping weekends and holidays.
 */
export function addBusinessDays(
  startDate: Date,
  businessDays: number,
  options: BusinessDayOptions = {}
): Date {
  const result = new Date(startDate);
  result.setHours(0, 0, 0, 0);

  if (businessDays <= 0) return result;

  const year = result.getFullYear();
  const holidaySet = buildHolidaySet([year - 1, year, year + 1, year + 2], options);

  let remaining = Math.ceil(businessDays);
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (isBusinessDay(result, holidaySet)) {
      remaining -= 1;
    }
  }
  return result;
}

/**
 * Subtracts `businessDays` backward from `endDate`, skipping weekends and holidays.
 */
export function subtractBusinessDays(
  endDate: Date,
  businessDays: number,
  options: BusinessDayOptions = {}
): Date {
  const result = new Date(endDate);
  result.setHours(0, 0, 0, 0);

  if (businessDays <= 0) return result;

  const year = result.getFullYear();
  const holidaySet = buildHolidaySet([year - 2, year - 1, year, year + 1], options);

  let remaining = Math.ceil(businessDays);
  while (remaining > 0) {
    result.setDate(result.getDate() - 1);
    if (isBusinessDay(result, holidaySet)) {
      remaining -= 1;
    }
  }
  return result;
}
