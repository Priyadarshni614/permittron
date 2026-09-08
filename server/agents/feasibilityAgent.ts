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

  // Find all permits with shortfall (TOO_LATE)
  const tooLatePermits = timeline.filter((t) => t.status === 'TOO_LATE');
  const atRiskPermits = timeline.filter((t) => t.status === 'AT_RISK');
  const unconfirmedPermits = timeline.filter((t) => t.status === 'NEEDS_CONFIRMATION');

  // Find prohibited or heavily restricted regulations
  const prohibitedRegs = regulations.filter((r) => r.restriction_level === 'PROHIBITED');
  const restrictedRegs = regulations.filter((r) => r.restriction_level === 'RESTRICTED');

  // Identify Primary Blocker:
  // Sort tooLatePermits by largest shortfall first
  let primaryBlocker: PrimaryBlocker | null = null;
  if (tooLatePermits.length > 0) {
    const worst = [...tooLatePermits].sort((a, b) => b.shortfall_days - a.shortfall_days)[0];
    primaryBlocker = {
      permit_name: worst.permit_name,
      authority: worst.authority,
      estimated_processing_days: worst.processing_days || 0,
      days_available: worst.days_available,
      shortfall_days: worst.shortfall_days,
      reason: `Your shoot date is ${worst.shortfall_days} day(s) earlier than the official estimated permit approval timeline (${worst.processing_days} days required vs ${worst.days_available} days remaining).`,
    };
  } else if (prohibitedRegs.length > 0) {
    const p = prohibitedRegs[0];
    primaryBlocker = {
      permit_name: p.title,
      authority: 'Municipal / Park Authority',
      estimated_processing_days: 0,
      days_available: timeline[0]?.days_available || 0,
      shortfall_days: 0,
      reason: `Location enforces a complete prohibition: ${p.rule}`,
    };
  }

  // Calculate Pillar Risk Scores (0-100 where 100 is best / lowest risk)
  // 1. Timeline Risk:
  let timelineScore = 100;
  if (tooLatePermits.length > 0) {
    const maxShortfall = Math.max(...tooLatePermits.map((t) => t.shortfall_days));
    timelineScore = Math.max(10, Math.round(50 - maxShortfall * 2.5));
  } else if (atRiskPermits.length > 0) {
    timelineScore = Math.max(40, 70 - atRiskPermits.length * 10);
  } else if (unconfirmedPermits.length > 0) {
    timelineScore = 80;
  }

  // 2. Permit Risk:
  let permitScore = 100;
  const totalPermits = permits.length;
  if (totalPermits > 4) permitScore -= 15;
  if (unconfirmedPermits.length > 0) permitScore -= unconfirmedPermits.length * 8;
  if (tooLatePermits.length > 0) permitScore -= tooLatePermits.length * 20;
  permitScore = Math.max(15, Math.min(100, permitScore));

  // 3. Regulation Risk:
  let regScore = 95;
  if (prohibitedRegs.length > 0) regScore -= 50;
  if (restrictedRegs.length > 0) regScore -= restrictedRegs.length * 10;
  regScore = Math.max(15, Math.min(100, regScore));

  // 4. Insurance Risk:
  let insScore = 90;
  if (insurance.length === 0) insScore = 60;
  else if (insurance.some((i) => i.minimum_amount.includes('$5,000,000'))) insScore = 75; // high liability bar

  // Overall Feasibility Score calculation:
  // If there is a primary blocker with shortfall > 0, score is strictly capped at 42% (NOT_FEASIBLE)
  let overallScore = Math.round(
    timelineScore * 0.45 +
    permitScore * 0.25 +
    regScore * 0.20 +
    insScore * 0.10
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
  } else {
    status = 'FEASIBLE';
    riskLevel = 'LOW';
  }

  // Populate Risk Register:
  if (tooLatePermits.length > 0) {
    for (const t of tooLatePermits) {
      risks.push({
        type: 'TIMELINE',
        severity: 'HIGH',
        title: `Timeline Deficit on ${t.permit_name}`,
        description: `Authority estimated processing is ${t.processing_days} days, but shoot date leaves only ${t.days_available} days (${t.shortfall_days} days shortfall).`,
        mitigation: `Shift shoot date back by at least ${t.shortfall_days + 3} days, pay expedited review fees if offered, or switch to a pre-cleared alternative location.`,
      });
    }
  }

  if (atRiskPermits.length > 0) {
    for (const a of atRiskPermits) {
      risks.push({
        type: 'TIMELINE',
        severity: 'MEDIUM',
        title: `Tight Turnaround on ${a.permit_name}`,
        description: `Processing takes ${a.processing_days} days with only ${a.days_available} days remaining. No room for administrative or revisions delay.`,
        mitigation: `Submit complete application with all insurance certificates today by 5:00 PM.`,
      });
    }
  }

  if (prohibitedRegs.length > 0) {
    for (const p of prohibitedRegs) {
      risks.push({
        type: 'REGULATORY',
        severity: 'HIGH',
        title: `Regulatory Prohibition: ${p.title}`,
        description: p.rule,
        mitigation: `Modify scene requirements or relocate outside of this restricted district.`,
      });
    }
  }

  if (restrictedRegs.length > 0) {
    for (const r of restrictedRegs) {
      risks.push({
        type: 'REGULATORY',
        severity: 'MEDIUM',
        title: `Special Restriction: ${r.title}`,
        description: r.rule,
        mitigation: `Ensure compliance coordinator and safety officer are assigned on call sheet.`,
      });
    }
  }

  if (unconfirmedPermits.length > 0) {
    risks.push({
      type: 'PERMIT',
      severity: 'LOW',
      title: 'Unstated Processing Timelines',
      description: `${unconfirmedPermits.length} permit(s) did not state fixed review windows in published documents.`,
      mitigation: 'Call film office coordinator directly to confirm turnaround time.',
    });
  }

  // Summary message
  let summary = '';
  if (status === 'NOT_FEASIBLE') {
    summary = `Critical timeline or regulatory blockers prevent safe production on the requested date. ${
      primaryBlocker ? primaryBlocker.reason : 'Multiple permit deadlines exceed available prep window.'
    }`;
  } else if (status === 'AT_RISK') {
    summary = `Production is theoretically possible but highly vulnerable to approval lag. All filings must occur immediately without omissions.`;
  } else {
    summary = `Permit requirements and lead times align comfortably with your shoot date. Follow standard municipal filing procedures.`;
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
