import { PermitItem, TimelineEntry, PermitStatus } from '../types.js';
import {
  addBusinessDays,
  BusinessDayOptions,
  countBusinessDaysBetween,
  formatDateISO,
  parseDateISO,
  subtractBusinessDays,
} from '../utils/businessDays.js';

export function runTimelineAgent(
  permits: PermitItem[],
  shootDateStr: string,
  baseDate?: Date,
  businessDayOptions: BusinessDayOptions = {}
): { timeline: TimelineEntry[]; updatedPermits: PermitItem[] } {
  const currentDate = baseDate ? new Date(baseDate) : new Date();
  currentDate.setHours(0, 0, 0, 0);

  const shootDate = parseDateISO(shootDateStr);
  const {
    businessDays: daysAvailable,
    calendarDays: calendarDaysAvailable,
    holidaysExcluded,
  } = countBusinessDaysBetween(currentDate, shootDate, businessDayOptions);

  const currentDateStr = formatDateISO(currentDate);
  const timeline: TimelineEntry[] = [];
  const updatedPermits: PermitItem[] = [];

  for (const permit of permits) {
    const procDays = permit.processing_days;
    let status: PermitStatus = 'NEEDS_CONFIRMATION';
    let shortfallDays = 0;
    let expectedCompletionStr = '';
    let recommendedSubmissionStr = '';

    if (procDays === null || procDays === undefined) {
      status = 'NEEDS_CONFIRMATION';
      expectedCompletionStr = 'Subject to authority review';
      recommendedSubmissionStr = 'Immediate inquiry recommended';
    } else {
      const expectedCompletion = addBusinessDays(currentDate, procDays, businessDayOptions);
      expectedCompletionStr = formatDateISO(expectedCompletion);

      // Recommended submission date (processing_days + 3 business-day safety buffer prior to shoot date)
      const recommendedSubmission = subtractBusinessDays(shootDate, procDays + 3, businessDayOptions);
      recommendedSubmissionStr = formatDateISO(recommendedSubmission);

      if (daysAvailable < procDays) {
        status = 'TOO_LATE';
        shortfallDays = procDays - daysAvailable;
      } else if (daysAvailable < procDays + 5) {
        status = 'AT_RISK';
        shortfallDays = 0;
      } else {
        status = 'ON_TIME';
        shortfallDays = 0;
      }
    }

    const entry: TimelineEntry = {
      permit_id: permit.id,
      permit_name: permit.name,
      authority: permit.authority,
      current_date: currentDateStr,
      shoot_date: shootDateStr,
      days_available: daysAvailable,
      calendar_days_available: calendarDaysAvailable,
      business_days_used: true,
      holidays_excluded: holidaysExcluded,
      processing_days: procDays,
      recommended_submission_date: recommendedSubmissionStr,
      expected_completion_date: expectedCompletionStr,
      status,
      shortfall_days: shortfallDays,
    };

    timeline.push(entry);

    updatedPermits.push({
      ...permit,
      status,
      recommended_submission_date: recommendedSubmissionStr,
      expected_completion_date: expectedCompletionStr,
      days_shortfall: shortfallDays,
    });
  }

  return { timeline, updatedPermits };
}
