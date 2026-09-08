import {
  ProductionInput,
  PermitItem,
  InsuranceItem,
  PermitDocumentPackage,
  GeneratedDocument,
  DocumentChecklistItem,
} from '../types.js';

export function runDocumentGenerationAgent(
  input: ProductionInput,
  permits: PermitItem[],
  insuranceReqs: InsuranceItem[]
): PermitDocumentPackage {
  const currentDateStr = new Date().toISOString().split('T')[0];
  const primaryAuthority = permits[0]?.authority || 'Municipal Film Commission';
  const primaryInsEntity = insuranceReqs[0]?.additional_insured_entity || 'The City, its elected officials, officers, employees, and authorized agents';
  const minLiability = insuranceReqs[0]?.minimum_amount || '$1,000,000 to $2,000,000 Commercial General Liability';

  // 1. Form 1: Official Municipal Film Application & Production Rider
  const docApplication: GeneratedDocument = {
    id: 'doc-film-application',
    title: 'Official Municipal Commercial Film Permit Application',
    documentType: 'APPLICATION',
    summary: `Complete permit rider package ready for submission to ${primaryAuthority}.`,
    generatedDate: currentDateStr,
    sections: [
      {
        heading: '1. Production Company & Entity Credentials',
        content: `Application Entity: Production Company LLC\nProject Title: Untitled Production [${input.shootType}]\nProduction Type: ${input.shootType}\nLocation Manager / Contact: Production Coordinator (Permitting Desk)\nAuthorized Filing Authority: ${primaryAuthority}`,
      },
      {
        heading: '2. Filming Schedule & Operational Windows',
        content: `Target Filming Date: ${input.shootDate}\nTotal Duration: ${input.shootDurationDays || 1} Day(s)\nHours of Operation: ${input.requirements.nightShoot ? '06:00 AM to 02:00 AM (Extended/Night filming requested)' : '07:00 AM to 19:00 PM (Standard daylight window)'}\nTotal Crew & Cast on Location: ${input.crewSize} personnel`,
      },
      {
        heading: '3. Location Specifics & Property Perimeter',
        content: `Filming Location: ${input.location}\nPublic Property Domain: ${input.requirements.publicSpace ? 'YES - Municipal / Park domain reservation requested' : 'NO - Private property with public sidewalk impact'}\nStreet / Road Closures: ${input.requirements.roadUsage ? 'YES - Intermittent Traffic Control (ITC) requested' : 'NO - Standard pedestrian right-of-way maintained'}`,
      },
      {
        heading: '4. Equipment, Rigging & Hazardous Elements Rider',
        content: `Heavy Production Vehicles: ${input.requirements.largeEquipment ? '2-4 Grip/Electric trucks + generator van requiring curb meter bagging' : 'Standard production vans (<5 tons)'}\nUnmanned Aircraft (Drone): ${input.requirements.drone ? 'YES - Commercial FAA Part 107 flight envelope requested (Flight pilot waiver attached)' : 'NO drone usage'}\nPyrotechnics / Special Effects: ${input.requirements.specialEffects ? 'YES - Fire Marshal safety review required' : 'None'}\nStunts / High Impact: ${input.requirements.stunts ? 'YES - Stunt coordinator safety plan required' : 'None'}`,
      },
      {
        heading: '5. Production Synopsis & Filming Activities',
        content: input.requirements.notes
          ? `Detailed Description: ${input.requirements.notes}`
          : 'Standard dramatic filming scenes, camera setups on tripods/dollies, and directional lighting setups.',
      },
    ],
    rawText: `OFFICIAL MUNICIPAL PERMIT FILING RIDER
Jurisdiction: ${primaryAuthority}
Location: ${input.location}
Shoot Date: ${input.shootDate} (${input.shootDurationDays || 1} days)
Crew: ${input.crewSize} | Type: ${input.shootType}
Drone: ${input.requirements.drone ? 'YES' : 'NO'} | Road Closure: ${input.requirements.roadUsage ? 'YES' : 'NO'}
Equipment: ${input.requirements.largeEquipment ? 'Heavy Grip Trucks' : 'Standard'}`,
  };

  // 2. Form 2: Certificate of Insurance (COI) Specification & Endorsement Checklist
  const docCOI: GeneratedDocument = {
    id: 'doc-coi-spec',
    title: 'Certificate of Insurance (COI) & Endorsement Specification',
    documentType: 'COI_SPEC',
    summary: 'Exact wording, policy limits, and ISO endorsement clauses required by municipal risk management.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: 'Certificate Holder Details',
        content: `Certificate Holder:\n${primaryAuthority}\nRisk Management Division / Film Permitting Office\nAttention: Film Safety & Compliance Administrator`,
      },
      {
        heading: 'Mandatory Policy Limits & Coverage Tiers',
        content: `• Commercial General Liability (CGL): Minimum ${minLiability} per occurrence / $2,000,000 aggregate.\n• Comprehensive Automobile Liability: Minimum $1,000,000 combined single limit covering all owned, hired, and non-owned vehicles.\n• Statutory Workers Compensation: Statutory limits plus $1,000,000 Employers Liability.\n${input.requirements.drone ? '• Aviation / UAS Drone Liability: Minimum $2,000,000 naming the drone operator and production as co-insured.' : ''}`,
      },
      {
        heading: 'Strict Endorsement & "Additional Insured" Wording',
        content: `The following exact endorsement wording must be typed verbatim into the Certificate of Insurance "Description of Operations" box:\n\n"“${primaryInsEntity} are named as Additional Insureds with respect to commercial filming activities taking place on or about ${input.shootDate} at ${input.location}. Coverage provided under this policy shall be primary and non-contributory with any insurance maintained by the City. A Waiver of Subrogation in favor of the City applies across all policies.”"`,
      },
      {
        heading: 'Cancellation Notice & Underwriter Verification',
        content: 'Insurer must provide thirty (30) days advance written notice of cancellation or material change in coverage. All issuing insurance carriers must maintain an A.M. Best rating of A- VII or higher.',
      },
    ],
    rawText: `COI SPECIFICATION
Certificate Holder: ${primaryAuthority}
Minimum Limits: ${minLiability}
Endorsement Clause: ${primaryInsEntity} named as Additional Insureds. Primary & Non-Contributory.`,
  };

  // 3. Form 3: Location Safety, Medical Evacuation & Tailgate Briefing Plan
  const docSafety: GeneratedDocument = {
    id: 'doc-safety-plan',
    title: 'Location Safety & Emergency Action Protocol (EAP)',
    documentType: 'SAFETY_PLAN',
    summary: 'Mandatory on-set health & safety protocol required for municipal permit clearance.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: '1. On-Site Emergency Medical Chain of Command',
        content: `Designated Set Medic / First Aid Lead: On-duty certified EMT / First Responder\nSafety Tailgate Meeting: Scheduled 15 minutes prior to Call Time on Day 1\nEmergency Evacuation Assembly Point: Primary Basecamp Zone`,
      },
      {
        heading: '2. Hazard Mitigation & Operational Safety Measures',
        content: `• Tripping Hazards: All feeder cables and stingers across pedestrian paths must be yellow-jacket ramped.\n• Night Filming Lighting Spill: Maximum 10:00 PM curfew for non-shielded high-wattage HMI/LED cranes facing residential windows.\n${input.requirements.roadUsage ? '• Traffic Control Protocol: All crew on street roadway must wear ANSI Class 3 high-visibility safety vests. Only assigned police officers may initiate traffic holds.' : ''}\n${input.requirements.drone ? '• Airspace Safety Zone: Remote pilot in command (PIC) establishes a 50-foot sterile perimeter during takeoff and landing. Spotter maintains 100% visual contact.' : ''}`,
      },
      {
        heading: '3. Fire & Environmental Protection Directives',
        content: 'No open flames or smoking permitted within 100 feet of public parkland or brush areas. Multi-purpose ABC fire extinguishers (minimum 10lb) stationed at generator, camera truck, and basecamp catering.',
      },
    ],
    rawText: `LOCATION SAFETY & EMERGENCY ACTION PROTOCOL
Location: ${input.location}
Shoot Date: ${input.shootDate}
Set Safety Coordinator: Assigned Location Manager / Set Medic
Pedestrian ramps, high-vis vests, fire safety compliant.`,
  };

  // 4. Form 4: Mandatory Neighborhood Notification Letter
  const docCommunity: GeneratedDocument = {
    id: 'doc-community-notice',
    title: 'Mandatory Neighborhood & Business Notification Notice',
    documentType: 'COMMUNITY_NOTICE',
    summary: 'Official public notification letter required for hand-delivery or posting 48-72 hours prior to filming.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: 'Notice to Neighbors & Community Members',
        content: `Dear Resident or Business Owner,\n\nPlease be advised that Production Company LLC has applied for a standard municipal film permit to conduct commercial filming in your neighborhood at:\n\n${input.location}`,
      },
      {
        heading: 'Filming Dates, Hours & Parking Regulations',
        content: `Filming Date(s): ${input.shootDate} (Duration: ${input.shootDurationDays || 1} day(s))\nActive Production Hours: ${input.requirements.nightShoot ? 'Day and Evening (approx. 07:00 to 23:00)' : 'Daylight Hours (07:00 to 19:00)'}\n\nParking Impact: We have reserved temporary curbside staging for production vehicles. "No Parking" signs posted by municipal authorities will clearly indicate effective times. Normal residential driveway access will not be blocked.`,
      },
      {
        heading: 'Production Inquiries & On-Site Assistance',
        content: `Our production is dedicated to minimizing community disruption. If you have special access needs, deliveries, or concerns during our shoot, please contact:\n\n• On-Site Location Manager: (555) 019-4820\n• Production Coordinator Desk: (555) 019-4821\n• Official Municipal Film Office: ${primaryAuthority}`,
      },
    ],
    rawText: `NOTICE OF FILMING IN YOUR NEIGHBORHOOD
Location: ${input.location}
Dates: ${input.shootDate}
Contact: Location Manager (555) 019-4820
Authority: ${primaryAuthority}`,
  };

  // 5. Checklist Items with Timelines
  const checklistItems: DocumentChecklistItem[] = [
    {
      id: 'chk-1',
      task: 'Submit Master Permit Application Form & Filing Fees',
      agency: primaryAuthority,
      dueDaysBeforeShoot: permits[0]?.processing_days ? Math.max(permits[0].processing_days + 2, 5) : 7,
      completed: false,
      mandatory: true,
    },
    {
      id: 'chk-2',
      task: 'Bind and deliver Certificate of Insurance (COI) with exact Additional Insured wording',
      agency: 'City Risk Management Division',
      dueDaysBeforeShoot: 5,
      completed: false,
      mandatory: true,
    },
    {
      id: 'chk-3',
      task: 'Deliver 48-hour Neighborhood Notification Letters to adjacent properties',
      agency: 'Community Affairs / Local Residents',
      dueDaysBeforeShoot: 2,
      completed: false,
      mandatory: input.requirements.roadUsage || input.requirements.nightShoot || input.requirements.publicSpace,
    },
  ];

  if (input.requirements.roadUsage) {
    checklistItems.push({
      id: 'chk-4',
      task: 'Book assigned police traffic control officers and submit Traffic Safety Plan',
      agency: 'Municipal Police Department Film Unit',
      dueDaysBeforeShoot: 7,
      completed: false,
      mandatory: true,
    });
  }

  if (input.requirements.drone) {
    checklistItems.push({
      id: 'chk-5',
      task: 'File FAA Part 107 Pilot Certificate, aircraft registration & drone flight map rider',
      agency: 'Aviation Liaison / Film Desk',
      dueDaysBeforeShoot: 10,
      completed: false,
      mandatory: true,
    });
  }

  return {
    documents: [docApplication, docCOI, docSafety, docCommunity],
    checklistItems,
  };
}
