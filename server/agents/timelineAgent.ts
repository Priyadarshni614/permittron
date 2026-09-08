import { PermitItem, TimelineEntry, PermitStatus } from '../types.js';

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

function addDays(d: Date, days: number): Date {
  const res = new Date(d);
  res.setDate(res.getDate() + days);
  return res;
}

export function runTimelineAgent(
  permits: PermitItem[],
  shootDateStr: string,
  baseDate?: Date
): { timeline: TimelineEntry[]; updatedPermits: PermitItem[] } {
  // Current date (defaults to today or the provided baseDate)
  const currentDate = baseDate ? new Date(baseDate) : new Date();
  currentDate.setHours(0, 0, 0, 0);

  const [year, month, day] = shootDateStr.split('-').map(Number);
  const shootDate = new Date(year, month - 1, day);
  shootDate.setHours(0, 0, 0, 0);

  const diffMs = shootDate.getTime() - currentDate.getTime();
  const daysAvailable = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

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
      // Date if submitted today:
      const expectedCompletion = addDays(currentDate, procDays);
      expectedCompletionStr = formatDate(expectedCompletion);

      // Recommended submission date (procDays + 3 day safety buffer before shoot date)
      const recommendedSubmission = addDays(shootDate, -(procDays + 3));
      recommendedSubmissionStr = formatDate(recommendedSubmission);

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
      current_date: formatDate(currentDate),
      shoot_date: shootDateStr,
      days_available: daysAvailable,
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
