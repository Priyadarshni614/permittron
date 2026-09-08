import {
  ProductionInput,
  PermitItem,
  FeeEstimate,
  FeeItem,
  FeeCategory,
} from '../types.js';
import { generateContentWithRetry } from '../services/gemini.js';

/**
 * Deterministic baseline calculation for municipal fees based on production parameters
 */
export function calculateBaselineFees(
  input: ProductionInput,
  permits: PermitItem[]
): FeeEstimate {
  const items: FeeItem[] = [];
  const days = Math.max(1, input.shootDurationDays || 1);
  const crew = input.crewSize || 25;
  const req = input.requirements;

  // 1. Base Application & Processing Fees
  const isLargeCrew = crew >= 60;
  const isMediumCrew = crew >= 25 && crew < 60;
  const baseAppFee = isLargeCrew ? 1250 : isMediumCrew ? 750 : 350;

  items.push({
    id: 'fee-app-base',
    category: 'APPLICATION',
    name: 'Municipal Film Office Application & Permit Processing',
    description: `Standard administrative review and permit intake for ${crew}-person production tier.`,
    amount: baseAppFee,
    rateType: 'FLAT',
    required: true,
    authority: permits[0]?.authority || 'City Film Commission',
  });

  // 2. Public Space / Park Daily Use Fee
  if (req.publicSpace) {
    const parkDailyRate = isLargeCrew ? 1500 : isMediumCrew ? 950 : 500;
    items.push({
      id: 'fee-loc-public',
      category: 'LOCATION_USAGE',
      name: 'Public Domain / Park Impact & Location Use Fee',
      description: `Municipal department daily use authorization ($${parkDailyRate}/day x ${days} days).`,
      amount: parkDailyRate * days,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority: permits.find((p) => p.name.toLowerCase().includes('park'))?.authority || 'Parks & Recreation Dept',
    });
  }

  // 3. Traffic Control & Police Detail (if road closure or night shoot on public street)
  if (req.roadUsage) {
    // 2 officers at standard film unit rate ~$95/hr for minimum 8-hour shift per shoot day
    const officersCount = isLargeCrew ? 3 : 2;
    const hourlyRate = 95;
    const hoursPerDay = 8;
    const policeTotal = officersCount * hourlyRate * hoursPerDay * days;

    items.push({
      id: 'fee-pers-police',
      category: 'PERSONNEL',
      name: `Assigned Police Traffic Control Detail (${officersCount} Officers)`,
      description: `Mandatory municipal law enforcement traffic officers ($${hourlyRate}/hr x ${hoursPerDay} hrs x ${officersCount} officers x ${days} days).`,
      amount: policeTotal,
      rateType: 'PER_HOUR',
      quantity: hoursPerDay * days,
      required: true,
      authority: 'Municipal Police Department / Film Unit',
    });

    // Street / Lane Closure DOT Permit
    const laneClosureFee = 450 * days;
    items.push({
      id: 'fee-close-dot',
      category: 'PARKING_CLOSURE',
      name: 'Department of Transportation Street/Lane Closure Permit',
      description: `Intermittent Traffic Control (ITC) and lane reservation permitting ($450/day x ${days} days).`,
      amount: laneClosureFee,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority: 'Department of Transportation (DOT)',
    });
  }

  // 4. Night Shoot / Extended Hours Monitor
  if (req.nightShoot) {
    const monitorHours = 6;
    const monitorRate = 75;
    const nightTotal = monitorHours * monitorRate * days;

    items.push({
      id: 'fee-pers-night',
      category: 'PERSONNEL',
      name: 'After-Hours Safety & Location Monitor Detail',
      description: `Designated city monitor required for filming after 10:00 PM ($${monitorRate}/hr x ${monitorHours} hrs x ${days} days).`,
      amount: nightTotal,
      rateType: 'PER_HOUR',
      quantity: monitorHours * days,
      required: true,
      authority: 'City Film Office / Parks Dept',
    });
  }

  // 5. Commercial Drone Flight Surcharge
  if (req.drone) {
    items.push({
      id: 'fee-spec-drone',
      category: 'SPECIAL_USE',
      name: 'Commercial UAS / Drone Airspace Filming Rider',
      description: 'Administrative airspace review, safety coordinator filing, and municipal drone flight authorization.',
      amount: 400,
      rateType: 'FLAT',
      required: true,
      authority: 'Federal & Municipal Aviation Film Liaison',
    });
  }

  // 6. Large Equipment & Parking Meter Bagging
  if (req.largeEquipment) {
    const truckCount = isLargeCrew ? 4 : 2;
    const meterBagRate = 65; // per meter space per day
    const meterCost = truckCount * 2 * meterBagRate * days;

    items.push({
      id: 'fee-park-trucks',
      category: 'PARKING_CLOSURE',
      name: `Production Vehicle Parking Meter Reservation (${truckCount} Heavy Rigs)`,
      description: `Dedicated curbside parking spaces and meter bagging for grip/electric/generator vehicles ($${meterBagRate}/space/day).`,
      amount: meterCost,
      rateType: 'PER_DAY',
      quantity: days,
      required: true,
      authority: 'Municipal Parking Authority',
    });
  }

  // 7. Refundable Public Property & Clean-up Security Deposit
  const depositAmount = isLargeCrew ? 5000 : isMediumCrew ? 3000 : 1500;
  items.push({
    id: 'fee-dep-security',
    category: 'SECURITY_DEPOSIT',
    name: 'Refundable Site Restoration & Damage Security Deposit',
    description: 'Escrow deposit returned within 14 business days post-wrap inspection provided no property damage occurs.',
    amount: depositAmount,
    rateType: 'REFUNDABLE',
    required: true,
    authority: 'Municipal Treasury & Parks Authority',
  });

  // Calculate totals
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
      ? 'Consolidate street closures to off-peak hours (e.g., 9:00 AM - 3:00 PM) to reduce police hourly overtime surcharges.'
      : 'Maintain equipment footprint strictly on private curbs to avoid meter reservation fees.',
    crew >= 60
      ? 'Reducing active on-site crew tier to under 45 members drops municipal application and park impact tiers by up to 30%.'
      : 'Schedule prep and strike days with skeletal crew (<10 people) to avoid full daily location usage surcharges.',
    req.nightShoot
      ? 'Wrap outdoor generator-powered illumination prior to 10:00 PM to eliminate late-night noise monitor fees.'
      : 'Submit permit package at least 10 business days in advance to avoid expedited review surcharges ($250-$500).',
  ];

  return {
    currency: 'USD',
    items,
    subtotal_fees: subtotalFees,
    refundable_deposits: refundableDeposits,
    estimated_total_min: estimatedMin,
    estimated_total_max: estimatedMax,
    notes: 'Estimates reflect standard municipal rate sheets, film commission tariff guidelines, and law enforcement detail schedules.',
    cost_saving_recommendations: costSavingRecommendations,
  };
}

/**
 * Uses Gemini to refine fee estimates with specific local municipal rates
 */
export async function runFeeEstimationAgent(
  input: ProductionInput,
  permits: PermitItem[]
): Promise<FeeEstimate> {
  const baseline = calculateBaselineFees(input, permits);

  try {
    const prompt = `You are a Hollywood Line Producer and Municipal Film Permitting Budget Expert.
Analyze the following film production request and provide realistic government fee updates:
Location: "${input.location}"
Shoot Duration: ${input.shootDurationDays} days
Crew Size: ${input.crewSize}
Shoot Type: ${input.shootType}
Special conditions: Day=${input.requirements.dayShoot}, Night=${input.requirements.nightShoot}, Drone=${input.requirements.drone}, Road=${input.requirements.roadUsage}, Public=${input.requirements.publicSpace}, HeavyEquipment=${input.requirements.largeEquipment}

Baseline subtotal estimated: $${baseline.subtotal_fees} (plus $${baseline.refundable_deposits} refundable deposit).

Refine with 2-3 specific cost-saving recommendations tailored to "${input.location}".
Return ONLY a valid JSON object matching this schema:
{
  "currency": "USD",
  "notes": "string detailing municipal fee context",
  "cost_saving_recommendations": ["string", "string", "string"]
}`;

    const jsonStr = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
      temperature: 0.2,
    });

    const parsed = JSON.parse(jsonStr);
    if (parsed.cost_saving_recommendations && Array.isArray(parsed.cost_saving_recommendations)) {
      baseline.cost_saving_recommendations = parsed.cost_saving_recommendations;
    }
    if (parsed.notes && typeof parsed.notes === 'string') {
      baseline.notes = parsed.notes;
    }
  } catch (err) {
    console.warn('Fee estimation Gemini refinement fallback:', err);
  }

  return baseline;
}
