import {
  ProductionInput,
  PermitItem,
  FeeEstimate,
  FeeItem,
} from '../types.js';
import { generateContentWithRetry } from '../services/gemini.js';
import { FeeRefinementResponseSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { logger } from '../utils/logger.js';

/**
 * Deterministic baseline calculation for estimated municipal filming fees
 * based on production parameters. Always labeled as an ESTIMATE.
 */
export function calculateBaselineFees(
  input: ProductionInput,
  permits: PermitItem[]
): FeeEstimate {
  const items: FeeItem[] = [];
  const days = Math.max(1, input.shootDurationDays || 1);
  const crew = input.crewSize || 25;
  const req = input.requirements;

  const isLargeCrew = crew >= 60;
  const isMediumCrew = crew >= 25 && crew < 60;
  const baseAppFee = isLargeCrew ? 1250 : isMediumCrew ? 750 : 350;

  items.push({
    id: 'fee-app-base',
    category: 'APPLICATION',
    name: 'Municipal Film Office Application & Permit Processing',
    description: `Estimated administrative intake tier for a ${crew}-person production.`,
    amount: baseAppFee,
    rateType: 'FLAT',
    required: true,
    authority: permits[0]?.authority || 'City Film Commission',
  });

  if (req.publicSpace) {
    const parkDailyRate = isLargeCrew ? 1500 : isMediumCrew ? 950 : 500;
    items.push({
      id: 'fee-loc-public',
      category: 'LOCATION_USAGE',
      name: 'Public Domain / Park Impact & Location Use Fee',
      description: `Estimated municipal daily use fee ($${parkDailyRate}/day x ${days} days).`,
      amount: parkDailyRate * days,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority:
        permits.find((p) => p.name.toLowerCase().includes('park'))?.authority ||
        'Parks & Recreation Dept',
    });
  }

  if (req.roadUsage) {
    const officersCount = isLargeCrew ? 3 : 2;
    const hourlyRate = 95;
    const hoursPerDay = 8;
    const policeTotal = officersCount * hourlyRate * hoursPerDay * days;

    items.push({
      id: 'fee-pers-police',
      category: 'PERSONNEL',
      name: `Assigned Police Traffic Control Detail (${officersCount} Officers)`,
      description: `Estimated traffic officer detail ($${hourlyRate}/hr x ${hoursPerDay} hrs x ${officersCount} officers x ${days} days).`,
      amount: policeTotal,
      rateType: 'PER_HOUR',
      quantity: hoursPerDay * days,
      required: true,
      authority: 'Municipal Police Department / Film Unit',
    });

    const laneClosureFee = 450 * days;
    items.push({
      id: 'fee-close-dot',
      category: 'PARKING_CLOSURE',
      name: 'Department of Transportation Street/Lane Closure Permit',
      description: `Estimated Intermittent Traffic Control (ITC) & lane reservation fee ($450/day x ${days} days).`,
      amount: laneClosureFee,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority: 'Department of Transportation (DOT)',
    });
  }

  if (req.nightShoot) {
    const monitorHours = 6;
    const monitorRate = 75;
    const nightTotal = monitorHours * monitorRate * days;

    items.push({
      id: 'fee-pers-night',
      category: 'PERSONNEL',
      name: 'After-Hours Safety & Location Monitor Detail',
      description: `Estimated municipal monitor for extended/night filming ($${monitorRate}/hr x ${monitorHours} hrs x ${days} days).`,
      amount: nightTotal,
      rateType: 'PER_HOUR',
      quantity: monitorHours * days,
      required: true,
      authority: 'City Film Office / Parks Dept',
    });
  }

  if (req.drone) {
    items.push({
      id: 'fee-spec-drone',
      category: 'SPECIAL_USE',
      name: 'Commercial UAS / Drone Airspace Filming Rider',
      description: 'Estimated administrative airspace coordination and drone permit review fee.',
      amount: 400,
      rateType: 'FLAT',
      required: true,
      authority: 'Aviation Film Liaison / Municipal Desk',
    });
  }

  if (req.largeEquipment) {
    const truckCount = isLargeCrew ? 4 : 2;
    const meterBagRate = 65;
    const meterCost = truckCount * 2 * meterBagRate * days;

    items.push({
      id: 'fee-park-trucks',
      category: 'PARKING_CLOSURE',
      name: `Production Vehicle Parking Meter Reservation (${truckCount} Heavy Rigs)`,
      description: `Estimated curbside meter bagging for grip/electric/generator trucks ($${meterBagRate}/space/day).`,
      amount: meterCost,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority: 'Municipal Parking Authority',
    });
  }

  const depositAmount = isLargeCrew ? 5000 : isMediumCrew ? 3000 : 1500;
  items.push({
    id: 'fee-dep-security',
    category: 'SECURITY_DEPOSIT',
    name: 'Refundable Site Restoration & Damage Security Deposit',
    description: 'Estimated escrow deposit returned post-wrap inspection if no property damage occurs.',
    amount: depositAmount,
    rateType: 'REFUNDABLE',
    required: true,
    authority: 'Municipal Treasury & Parks Authority',
  });

  const subtotalFees = items
    .filter((i) => i.rateType !== 'REFUNDABLE')
    .reduce((sum, i) => sum + i.amount, 0);

  const refundableDeposits = items
    .filter((i) => i.rateType === 'REFUNDABLE')
    .reduce((sum, i) => sum + i.amount, 0);

  const estimatedMin = Math.round(subtotalFees * 0.9);
  const estimatedMax = Math.round(subtotalFees * 1.25);

  const costSavingRecommendations: string[] = [
    req.roadUsage
      ? 'Consolidate street closures to off-peak hours (9:00 AM - 3:00 PM) to minimize police hourly overtime.'
      : 'Keep equipment footprint on private lots where possible to reduce curbside meter reservations.',
    crew >= 60
      ? 'Consider splitting units or trimming active on-site crew under 45 to qualify for lower municipal impact tiers.'
      : 'Schedule prep and strike with a minimal crew to avoid full shoot-day location surcharges.',
    req.nightShoot
      ? 'Wrap outdoor generator-powered lighting before local curfew to avoid after-hours monitor surcharges.'
      : 'Submit permit filings early to avoid municipal rush or late-filing surcharges.',
  ];

  return {
    currency: 'USD',
    items,
    subtotal_fees: subtotalFees,
    refundable_deposits: refundableDeposits,
    estimated_total_min: estimatedMin,
    estimated_total_max: estimatedMax,
    notes:
      'Estimated budget modeled from typical municipal tariff brackets. Confirm exact rate schedules directly with the issuing film office.',
    cost_saving_recommendations: costSavingRecommendations,
    verification_status: 'ESTIMATE',
  };
}

/**
 * Computes deterministic baseline fees and optionally refines context/tips via Gemini.
 * Failures in AI refinement are isolated and never fail the overall analysis.
 */
export async function runFeeEstimationAgent(
  input: ProductionInput,
  permits: PermitItem[],
  onWarning?: (message: string) => void
): Promise<FeeEstimate> {
  const baseline = calculateBaselineFees(input, permits);

  try {
    const prompt = `You are a Line Producer advising on municipal filming permit budgets.
Location: "${input.location}"
Shoot Duration: ${input.shootDurationDays} days
Crew Size: ${input.crewSize}
Shoot Type: ${input.shootType}
Conditions: Day=${input.requirements.dayShoot}, Night=${input.requirements.nightShoot}, Drone=${input.requirements.drone}, Road=${input.requirements.roadUsage}, Public=${input.requirements.publicSpace}, HeavyEquipment=${input.requirements.largeEquipment}

Baseline estimated non-refundable fees: $${baseline.subtotal_fees} (+ $${baseline.refundable_deposits} refundable deposit).
Provide 2-3 practical cost-saving recommendations tailored to "${input.location}" without fabricating exact statutory fee tariffs.
Return ONLY valid JSON:
{
  "currency": "USD",
  "notes": "Brief advisory note on verifying local municipal fee schedules",
  "cost_saving_recommendations": ["string", "string"]
}`;

    const jsonStr = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
    });

    const parsed = parseAndValidateAiJson(jsonStr, FeeRefinementResponseSchema);
    if (parsed.cost_saving_recommendations && parsed.cost_saving_recommendations.length > 0) {
      baseline.cost_saving_recommendations = parsed.cost_saving_recommendations;
    }
    if (parsed.notes) {
      baseline.notes = parsed.notes;
    }
  } catch (err) {
    logger.warn('Fee estimation AI refinement unavailable; retaining deterministic baseline', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    onWarning?.('AI fee context refinement was unavailable; budget figures reflect standard modeled estimates.');
  }

  return baseline;
}
