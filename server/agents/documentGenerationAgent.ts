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
  const primaryAuthority = permits[0]?.authority || 'Municipal Film Commission (Confirm Local Office)';
  const primaryInsEntity =
    insuranceReqs[0]?.additional_insured_entity ||
    'The Municipality, its elected officials, officers, employees, and authorized agents (Verify Exact Wording)';
  const minLiability =
    insuranceReqs[0]?.minimum_amount || '$1,000,000 - $2,000,000 Commercial General Liability';

  const docApplication: GeneratedDocument = {
    id: 'doc-film-application',
    title: 'Draft Municipal Commercial Film Permit Application Rider',
    documentType: 'APPLICATION',
    summary: `Draft permit rider template prepared for submission to ${primaryAuthority}. Verify official municipal form fields before filing.`,
    generatedDate: currentDateStr,
    sections: [
      {
        heading: '1. Production Company & Entity Credentials',
        content: `Application Entity: [Production Company Legal Name]\nProject Title: [Project Title] (${input.shootType})\nProduction Type: ${input.shootType}\nLocation Manager / Contact: [Location Manager Name & Mobile]\nTarget Filing Authority: ${primaryAuthority}`,
      },
      {
        heading: '2. Filming Schedule & Operational Windows',
        content: `Target Filming Date: ${input.shootDate}\nTotal Duration: ${input.shootDurationDays || 1} Day(s)\nHours of Operation: ${
          input.requirements.nightShoot
            ? 'Extended / Night Hours Requested (Verify local noise curfew variance)'
            : 'Standard Daylight Production Window (07:00 - 19:00)'
        }\nTotal Crew & Cast on Location: ${input.crewSize} personnel`,
      },
      {
        heading: '3. Location Specifics & Property Perimeter',
        content: `Filming Location: ${input.location}\nPublic Property Domain: ${
          input.requirements.publicSpace
            ? 'YES - Municipal / Park property reservation requested'
            : 'NO - Private property with public right-of-way coordination as needed'
        }\nStreet / Road Closures: ${
          input.requirements.roadUsage
            ? 'YES - Traffic Control / Rolling Hold requested'
            : 'NO - Pedestrian right-of-way maintained clear'
        }`,
      },
      {
        heading: '4. Equipment, Rigging & Hazardous Elements Rider',
        content: `Heavy Production Vehicles: ${
          input.requirements.largeEquipment
            ? 'Heavy grip/electric trucks + generator vehicles requiring curb staging'
            : 'Standard production vans'
        }\nUnmanned Aircraft (Drone): ${
          input.requirements.drone
            ? 'YES - FAA Part 107 authorization and local takeoff clearance requested'
            : 'NO drone usage'
        }\nPyrotechnics / Special Effects: ${
          input.requirements.specialEffects ? 'YES - Fire Marshal review required' : 'None'
        }\nStunts / Action: ${input.requirements.stunts ? 'YES - Stunt safety coordinator plan required' : 'None'}`,
      },
      {
        heading: '5. Production Synopsis & Filming Activities',
        content: input.requirements.notes
          ? `Detailed Description: ${input.requirements.notes}`
          : '[Insert concise scene breakdown, camera footprint, and lighting package details].',
      },
    ],
    rawText: `DRAFT MUNICIPAL PERMIT FILING RIDER (TEMPLATE)
Authority: ${primaryAuthority}
Location: ${input.location}
Shoot Date: ${input.shootDate} (${input.shootDurationDays || 1} days)
Crew: ${input.crewSize} | Type: ${input.shootType}
Drone: ${input.requirements.drone ? 'YES' : 'NO'} | Road Closure: ${input.requirements.roadUsage ? 'YES' : 'NO'}
Equipment: ${input.requirements.largeEquipment ? 'Heavy Grip Trucks' : 'Standard'}`,
  };

  const docCOI: GeneratedDocument = {
    id: 'doc-coi-spec',
    title: 'Certificate of Insurance (COI) & Endorsement Checklist',
    documentType: 'COI_SPEC',
    summary:
      'Template insurance limits and Additional Insured specification. Confirm exact municipal certificate holder wording with your broker and film office.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: 'Certificate Holder Details',
        content: `Certificate Holder:\n${primaryAuthority}\nRisk Management / Film Permitting Office`,
      },
      {
        heading: 'Typical Policy Limits & Coverage Tiers (Verify Locally)',
        content: `• Commercial General Liability (CGL): ${minLiability}.\n• Commercial Automobile Liability: Typically $1,000,000 combined single limit for production vehicles.\n• Workers' Compensation: Statutory limits plus Employers Liability.\n${
          input.requirements.drone
            ? '• Aviation / UAS Drone Liability: Typically $1,000,000 - $2,000,000 naming UAS operator and production.'
            : ''
        }`,
      },
      {
        heading: 'Suggested "Additional Insured" Endorsement Language',
        content: `Confirm exact municipality wording prior to issuance:\n\n"${primaryInsEntity} are named as Additional Insureds with respect to filming activities on or about ${input.shootDate} at ${input.location}. Coverage is primary and non-contributory where required by permit."`,
      },
      {
        heading: 'Cancellation Notice & Underwriter Verification',
        content: 'Verify required advance cancellation notice (commonly 30 days) and carrier financial rating requirements with the local risk office.',
      },
    ],
    rawText: `COI SPECIFICATION (TEMPLATE)
Certificate Holder: ${primaryAuthority}
Minimum Limits: ${minLiability}
Additional Insured Entity: ${primaryInsEntity}`,
  };

  const docSafety: GeneratedDocument = {
    id: 'doc-safety-plan',
    title: 'Location Safety & Emergency Action Protocol (EAP)',
    documentType: 'SAFETY_PLAN',
    summary: 'Draft on-set health & safety checklist aligned with production specifications.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: '1. On-Site Emergency Medical Chain of Command',
        content: `Designated Set Medic / First Aid Lead: [Insert Name & Credentials]\nSafety Tailgate Meeting: Scheduled prior to Call Time each shoot day\nEmergency Evacuation Assembly Point: [Insert Primary Basecamp Zone]`,
      },
      {
        heading: '2. Hazard Mitigation & Operational Safety Measures',
        content: `• Pedestrian Paths: Cover and ramp all cable runs crossing public walkways.\n• Night Lighting Spill: Shield directional fixtures away from residential windows and traffic.\n${
          input.requirements.roadUsage
            ? '• Traffic Control Protocol: Require ANSI high-visibility vests for street crew; only authorized officers/flaggers may hold traffic.'
            : ''
        }\n${
          input.requirements.drone
            ? '• Airspace Safety Zone: Maintain a clear takeoff/landing perimeter and dedicated visual observer (VO) under FAA Part 107.'
            : ''
        }`,
      },
      {
        heading: '3. Fire & Environmental Protection Directives',
        content: 'Prohibit open flames or smoking near dry brush or protected areas; stage ABC fire extinguishers near generators and fuel storage.',
      },
    ],
    rawText: `LOCATION SAFETY & EMERGENCY ACTION PROTOCOL (DRAFT)
Location: ${input.location}
Shoot Date: ${input.shootDate}
Safety Lead: [Insert Location Manager / Set Medic]`,
  };

  const docCommunity: GeneratedDocument = {
    id: 'doc-community-notice',
    title: 'Neighborhood & Business Notification Letter Template',
    documentType: 'COMMUNITY_NOTICE',
    summary: 'Draft public notification letter for posting/delivery ahead of filming.',
    generatedDate: currentDateStr,
    sections: [
      {
        heading: 'Notice to Neighbors & Community Members',
        content: `Dear Resident or Business Owner,\n\nPlease be advised that [Production Company Legal Name] has applied for a film permit with ${primaryAuthority} for filming at:\n\n${input.location}`,
      },
      {
        heading: 'Filming Dates, Hours & Parking Impact',
        content: `Filming Date(s): ${input.shootDate} (Duration: ${input.shootDurationDays || 1} day(s))\nPlanned Production Hours: ${
          input.requirements.nightShoot ? 'Day & Evening (Verify approved curfew hours)' : 'Daylight Hours (07:00 to 19:00)'
        }\n\nParking Impact: Permitted production vehicles will follow posted municipal signage. Residential and emergency driveway access will remain clear.`,
      },
      {
        heading: 'Production Contacts',
        content: `• On-Site Location Manager: [Insert Phone Number]\n• Production Office: [Insert Phone Number]\n• Permitting Office: ${primaryAuthority}`,
      },
    ],
    rawText: `NOTICE OF FILMING IN YOUR NEIGHBORHOOD (TEMPLATE)
Location: ${input.location}
Dates: ${input.shootDate}
Authority: ${primaryAuthority}`,
  };

  const primaryLeadDays = permits[0]?.processing_days;
  const checklistItems: DocumentChecklistItem[] = [
    {
      id: 'chk-1',
      task: 'Submit Master Permit Application Form & Filing Fees',
      agency: primaryAuthority,
      dueDaysBeforeShoot: primaryLeadDays !== null && primaryLeadDays !== undefined ? primaryLeadDays + 3 : 7,
      completed: false,
      mandatory: true,
    },
    {
      id: 'chk-2',
      task: 'Bind and deliver Certificate of Insurance (COI) with verified Additional Insured wording',
      agency: 'Municipal Risk Management / Film Office',
      dueDaysBeforeShoot: 5,
      completed: false,
      mandatory: true,
    },
    {
      id: 'chk-3',
      task: 'Deliver Neighborhood Notification Letters per local advance-notice rules',
      agency: 'Community Affairs / Adjacent Properties',
      dueDaysBeforeShoot: 3,
      completed: false,
      mandatory:
        input.requirements.roadUsage ||
        input.requirements.nightShoot ||
        input.requirements.publicSpace,
    },
  ];

  if (input.requirements.roadUsage) {
    checklistItems.push({
      id: 'chk-4',
      task: 'Coordinate police/DOT traffic control officers and submit Traffic Control Plan',
      agency: 'Municipal Police / DOT Film Unit',
      dueDaysBeforeShoot: 7,
      completed: false,
      mandatory: true,
    });
  }

  if (input.requirements.drone) {
    checklistItems.push({
      id: 'chk-5',
      task: 'Verify FAA Part 107 Pilot Certificate, LAANC authorization, and ground takeoff clearance',
      agency: 'FAA / Municipal Aviation Liaison',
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
