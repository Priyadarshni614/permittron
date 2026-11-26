import {
  PermitItem,
  TimelineEntry,
  RegulationItem,
  InsuranceItem,
  FeasibilityResult,
  PrimaryBlocker,
  RiskItem,
  FeasibilityStatus,
  RiskLevel,
} from '../types.js';

export function runFeasibilityAgent(
  permits: PermitItem[],
  timeline: TimelineEntry[],
  regulations: RegulationItem[],
  insurance: InsuranceItem[]
): { feasibility: FeasibilityResult; risks: RiskItem[] } {
  const risks: RiskItem[] = [];

  const tooLatePermits = timeline.filter((t) => t.status === 'TOO_LATE');
  const atRiskPermits = timeline.filter((t) => t.status === 'AT_RISK');
  const unconfirmedPermits = timeline.filter((t) => t.status === 'NEEDS_CONFIRMATION');

  const prohibitedRegs = regulations.filter((r) => r.restriction_level === 'PROHIBITED');
  const restrictedRegs = regulations.filter((r) => r.restriction_level === 'RESTRICTED');

  let primaryBlocker: PrimaryBlocker | null = null;
  if (tooLatePermits.length > 0) {
    const worst = [...tooLatePermits].sort((a, b) => b.shortfall_days - a.shortfall_days)[0];
    primaryBlocker = {
      permit_name: worst.permit_name,
      authority: worst.authority,
      estimated_processing_days: worst.processing_days ?? 0,
      days_available: worst.days_available,
      shortfall_days: worst.shortfall_days,
      reason: `Your shoot date is ${worst.shortfall_days} business day(s) earlier than the official estimated permit approval timeline (${worst.processing_days} business days required vs ${worst.days_available} business days remaining).`,
    };
  } else if (prohibitedRegs.length > 0) {
    const p = prohibitedRegs[0];
    primaryBlocker = {
      permit_name: p.title,
      authority: 'Municipal / Park Authority',
      estimated_processing_days: 0,
      days_available: timeline[0]?.days_available ?? 0,
      shortfall_days: 0,
      reason: `Location enforces a complete prohibition: ${p.rule}`,
    };
  }

  // 1. Timeline Risk (0-100 where 100 is safest)
  let timelineScore = 100;
  if (tooLatePermits.length > 0) {
    const maxShortfall = Math.max(...tooLatePermits.map((t) => t.shortfall_days));
    timelineScore = Math.max(10, Math.round(50 - maxShortfall * 2.5));
  } else if (atRiskPermits.length > 0) {
    timelineScore = Math.max(40, 70 - atRiskPermits.length * 10);
  } else if (unconfirmedPermits.length > 0) {
    timelineScore = 80;
  }

  // 2. Permit Risk
  let permitScore = 100;
  const totalPermits = permits.length;
  if (totalPermits === 0) permitScore = 65;
  if (totalPermits > 4) permitScore -= 15;
  if (unconfirmedPermits.length > 0) permitScore -= unconfirmedPermits.length * 8;
  if (tooLatePermits.length > 0) permitScore -= tooLatePermits.length * 20;
  permitScore = Math.max(15, Math.min(100, permitScore));

  // 3. Regulation Risk
  let regScore = 95;
  if (prohibitedRegs.length > 0) regScore -= 50;
  if (restrictedRegs.length > 0) regScore -= restrictedRegs.length * 10;
  regScore = Math.max(15, Math.min(100, regScore));

  // 4. Insurance Risk
  let insScore = 90;
  if (insurance.length === 0) {
    insScore = 60;
  } else if (insurance.some((i) => i.minimum_amount.includes('$5,000,000'))) {
    insScore = 75;
  }

  let overallScore = Math.round(
    timelineScore * 0.45 +
    permitScore * 0.25 +
    regScore * 0.2 +
    insScore * 0.1
  );

  if (tooLatePermits.length > 0 || prohibitedRegs.length > 0) {
    overallScore = Math.min(42, Math.max(12, overallScore));
  } else if (atRiskPermits.length > 0) {
    overallScore = Math.min(72, Math.max(48, overallScore));
  }

  let status: FeasibilityStatus = 'FEASIBLE';
  let riskLevel: RiskLevel = 'LOW';

  if (overallScore < 45 || tooLatePermits.length > 0 || prohibitedRegs.length > 0) {
    status = 'NOT_FEASIBLE';
    riskLevel = 'HIGH';
  } else if (overallScore < 75 || atRiskPermits.length > 0) {
    status = 'AT_RISK';
    riskLevel = 'MEDIUM';
  }

  for (const t of tooLatePermits) {
    risks.push({
      type: 'TIMELINE',
      severity: 'HIGH',
      title: `Timeline Deficit on ${t.permit_name}`,
      description: `Authority estimated processing is ${t.processing_days} business days, but shoot date leaves only ${t.days_available} business days (${t.shortfall_days} business days shortfall).`,
      mitigation: `Shift shoot date back by at least ${t.shortfall_days + 3} business days, request expedited review if offered, or switch to a faster alternative location.`,
    });
  }

  for (const a of atRiskPermits) {
    risks.push({
      type: 'TIMELINE',
      severity: 'MEDIUM',
      title: `Tight Turnaround on ${a.permit_name}`,
      description: `Processing takes ${a.processing_days} business days with only ${a.days_available} business days remaining. Little buffer for administrative revisions.`,
      mitigation: 'Submit complete application with all insurance certificates immediately.',
    });
  }

  for (const p of prohibitedRegs) {
    risks.push({
      type: 'REGULATORY',
      severity: 'HIGH',
      title: `Regulatory Prohibition: ${p.title}`,
      description: p.rule,
      mitigation: 'Modify scene requirements or relocate outside this restricted district.',
    });
  }

  for (const r of restrictedRegs) {
    risks.push({
      type: 'REGULATORY',
      severity: 'MEDIUM',
      title: `Special Restriction: ${r.title}`,
      description: r.rule,
      mitigation: 'Ensure compliance coordinator and safety officer are assigned on the call sheet.',
    });
  }

  if (unconfirmedPermits.length > 0) {
    risks.push({
      type: 'PERMIT',
      severity: 'LOW',
      title: 'Unstated Processing Timelines',
      description: `${unconfirmedPermits.length} permit(s) did not state fixed review windows in published sources.`,
      mitigation: 'Contact the issuing film office directly to confirm turnaround times.',
    });
  }

  if (permits.length === 0) {
    risks.push({
      type: 'PERMIT',
      severity: 'MEDIUM',
      title: 'No Verified Permit Schedule Found',
      description: 'No structured permit schedule could be verified from official sources for this location.',
      mitigation: 'Verify municipal permitting office requirements before locking production dates.',
    });
  }

  let summary = '';
  if (status === 'NOT_FEASIBLE') {
    summary = `Critical timeline or regulatory blockers prevent safe production on the requested date. ${
      primaryBlocker ? primaryBlocker.reason : 'Multiple permit deadlines exceed available prep window.'
    }`;
  } else if (status === 'AT_RISK') {
    summary =
      'Production is feasible only with immediate, error-free filing; processing windows leave minimal buffer.';
  } else {
    summary =
      'Permit requirements and business-day lead times align with your shoot date under standard municipal procedures.';
  }

  const feasibility: FeasibilityResult = {
    feasibility_score: overallScore,
    risk_level: riskLevel,
    status,
    permit_risk_score: permitScore,
    timeline_risk_score: timelineScore,
    regulation_risk_score: regScore,
    insurance_risk_score: insScore,
    summary,
    primary_blocker: primaryBlocker,
  };

  return { feasibility, risks };
}
