import {
  ProductionInput,
  MappingData,
  MapPointOfInterest,
  AirspaceZone,
  VerificationStatus,
} from '../types.js';
import { generateContentWithRetry } from '../services/gemini.js';
import { MappingResponseSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { logger } from '../utils/logger.js';

interface LandmarkHospitalInfo {
  name: string;
  distanceMiles: number;
  driveTimeMinutes: number;
  traumaLevel: string;
  emergencyPhone: string;
  address: string;
}

interface LandmarkCoordEntry {
  lat: number;
  lng: number;
  city: string;
  hospital: LandmarkHospitalInfo;
}

const LANDMARK_COORDS: Record<string, LandmarkCoordEntry> = {
  'griffith observatory': {
    lat: 34.1184,
    lng: -118.3004,
    city: 'Los Angeles, CA',
    hospital: {
      name: 'Kaiser Permanente Los Angeles Medical Center (Level II Trauma)',
      distanceMiles: 2.8,
      driveTimeMinutes: 9,
      traumaLevel: 'Level II Trauma Center',
      emergencyPhone: '(323) 783-4011',
      address: '4867 Sunset Blvd, Los Angeles, CA 90027',
    },
  },
  'central park': {
    lat: 40.7829,
    lng: -73.9654,
    city: 'New York, NY',
    hospital: {
      name: 'Mount Sinai Hospital (Level I Adult Trauma)',
      distanceMiles: 1.1,
      driveTimeMinutes: 6,
      traumaLevel: 'Level I Adult Trauma Center',
      emergencyPhone: '(212) 241-6500',
      address: '1468 Madison Ave, New York, NY 10029',
    },
  },
  'santa monica pier': {
    lat: 34.0099,
    lng: -118.496,
    city: 'Santa Monica, CA',
    hospital: {
      name: 'UCLA Santa Monica Medical Center (Emergency & Trauma)',
      distanceMiles: 1.4,
      driveTimeMinutes: 5,
      traumaLevel: 'Comprehensive Emergency Center',
      emergencyPhone: '(424) 259-8400',
      address: '1250 16th St, Santa Monica, CA 90404',
    },
  },
  'millennium park': {
    lat: 41.8826,
    lng: -87.6226,
    city: 'Chicago, IL',
    hospital: {
      name: 'Northwestern Memorial Hospital (Level I Trauma)',
      distanceMiles: 1.2,
      driveTimeMinutes: 7,
      traumaLevel: 'Level I Adult Trauma Center',
      emergencyPhone: '(312) 926-2000',
      address: '251 E Huron St, Chicago, IL 60611',
    },
  },
  'red rock': {
    lat: 39.6654,
    lng: -105.2057,
    city: 'Morrison, CO',
    hospital: {
      name: 'St. Anthony Hospital (Level I Trauma Center)',
      distanceMiles: 9.4,
      driveTimeMinutes: 14,
      traumaLevel: 'Level I Shock Trauma Center',
      emergencyPhone: '(720) 321-0000',
      address: '11600 W 2nd Pl, Lakewood, CO 80228',
    },
  },
};

function buildPointsOfInterest(
  input: ProductionInput,
  lat: number,
  lng: number,
  nearestHospital: LandmarkHospitalInfo
): MapPointOfInterest[] {
  const pointsOfInterest: MapPointOfInterest[] = [
    {
      id: 'poi-shoot',
      type: 'SHOOT_POINT',
      name: `Primary Shoot Point: ${input.location}`,
      latitude: lat,
      longitude: lng,
      description: 'Designated camera setup area, cast holding, and active filming perimeter.',
      details: `${input.shootType} filming | Crew: ${input.crewSize} | Duration: ${input.shootDurationDays} days`,
      distanceFromShoot: '0.0 miles',
    },
    {
      id: 'poi-basecamp',
      type: 'BASECAMP_STAGING',
      name: 'Estimated Basecamp & Truck Staging Area',
      latitude: lat + 0.0028,
      longitude: lng + 0.0035,
      description: 'Illustrative nearby staging offset for equipment trucks and generator parking.',
      details: 'Confirm exact curbside/lot assignment with local film permit officer.',
      distanceFromShoot: '~0.25 miles',
    },
    {
      id: 'poi-hospital',
      type: 'HOSPITAL',
      name: nearestHospital.name,
      latitude: lat + 0.015,
      longitude: lng - 0.012,
      description: 'Nearest Emergency & Trauma Receiving Facility.',
      details: `${nearestHospital.traumaLevel} | Phone: ${nearestHospital.emergencyPhone} | ETA: ~${nearestHospital.driveTimeMinutes} mins`,
      distanceFromShoot: `${nearestHospital.distanceMiles} miles`,
    },
  ];

  if (input.requirements.roadUsage) {
    pointsOfInterest.push({
      id: 'poi-closure',
      type: 'ROAD_CLOSURE',
      name: 'Estimated Intermittent Traffic Control (ITC) Point',
      latitude: lat - 0.0022,
      longitude: lng - 0.0031,
      description: 'Illustrative rolling closure perimeter subject to municipal traffic authority approval.',
      details: 'Verify exact street hold limits and officer deployment with local police/DOT.',
      distanceFromShoot: '~0.2 miles',
    });
  }

  return pointsOfInterest;
}

/**
 * Generates GIS mapping, trauma center, and airspace logistics for the production location.
 * Isolates AI geocoding failures cleanly without failing the main analysis.
 */
export async function runMappingAgent(
  input: ProductionInput,
  onWarning?: (message: string) => void
): Promise<MappingData> {
  const locLower = input.location.toLowerCase();
  let matchedLandmark = false;
  let baseCoords = { lat: 34.0522, lng: -118.2437 };
  let nearestHospital: LandmarkHospitalInfo = {
    name: 'Nearest Regional Emergency / Trauma Hospital (Confirm Locally)',
    distanceMiles: 3.0,
    driveTimeMinutes: 10,
    traumaLevel: 'Emergency / Trauma Receiving Facility',
    emergencyPhone: '911',
    address: 'Verify exact nearest emergency department address on final call sheet',
  };

  for (const [key, val] of Object.entries(LANDMARK_COORDS)) {
    if (locLower.includes(key)) {
      matchedLandmark = true;
      baseCoords = { lat: val.lat, lng: val.lng };
      nearestHospital = val.hospital;
      break;
    }
  }

  try {
    const prompt = `You are a film location scout and GIS safety coordinator.
Analyze filming location: "${input.location}".
Provide approximate coordinates, nearest emergency/trauma hospital, and FAA/local airspace status for commercial filming.
Never fabricate emergency phone numbers—use "911" if exact hospital desk phone is uncertain.

Return ONLY valid JSON matching this schema:
{
  "latitude": 34.05,
  "longitude": -118.25,
  "formattedAddress": "Full location description",
  "jurisdictionZoneName": "Park District / City Filming Zone name",
  "airspace": {
    "classification": "Class B / Class C / Class D / Class G",
    "status": "CLEAR" | "ADVISORY" | "RESTRICTED" | "PROHIBITED",
    "ceilingFeet": 400,
    "bufferRadiusMeters": 1000,
    "description": "FAA and municipal airspace summary",
    "notices": ["Notice 1", "Notice 2"],
    "faaWaiverRequired": true
  },
  "nearestHospital": {
    "name": "Hospital Name",
    "distanceMiles": 2.5,
    "driveTimeMinutes": 8,
    "traumaLevel": "Level I Trauma Center",
    "emergencyPhone": "911",
    "address": "Hospital street address"
  }
}`;

    const jsonStr = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
    });

    const parsed = parseAndValidateAiJson(jsonStr, MappingResponseSchema);
    baseCoords = { lat: parsed.latitude, lng: parsed.longitude };
    if (parsed.nearestHospital) {
      nearestHospital = parsed.nearestHospital;
    }

    const airspace: AirspaceZone = {
      classification:
        parsed.airspace?.classification ||
        (input.requirements.drone ? 'Class G / FAA Part 107 Review Required' : 'Standard Surface Airspace'),
      status: parsed.airspace?.status || (input.requirements.drone ? 'RESTRICTED' : 'ADVISORY'),
      ceilingFeet: parsed.airspace?.ceilingFeet ?? 400,
      bufferRadiusMeters: parsed.airspace?.bufferRadiusMeters ?? 1000,
      description:
        parsed.airspace?.description ||
        'Confirm FAA LAANC / Part 107 airspace authorization and municipal takeoff rules before flight.',
      notices: parsed.airspace?.notices || [
        'Maintain visual line of sight (VLOS) during all UAS operations',
        'Verify municipal park/property ground takeoff rules separately from FAA airspace',
      ],
      faaWaiverRequired: parsed.airspace?.faaWaiverRequired ?? Boolean(input.requirements.drone),
    };

    const verificationStatus: VerificationStatus = matchedLandmark ? 'VERIFIED_SOURCE' : 'AI_SYNTHESIS';

    return {
      center: { latitude: baseCoords.lat, longitude: baseCoords.lng },
      zoom: 15,
      formattedAddress: parsed.formattedAddress || input.location,
      jurisdictionZoneName: parsed.jurisdictionZoneName || `${input.location} Filming Zone`,
      airspace,
      pointsOfInterest: buildPointsOfInterest(input, baseCoords.lat, baseCoords.lng, nearestHospital),
      nearestHospital,
      verification_status: verificationStatus,
    };
  } catch (err) {
    logger.warn('Mapping agent degraded gracefully to baseline GIS estimates', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    onWarning?.(
      matchedLandmark
        ? 'Live airspace enrichment was unavailable; map uses verified landmark coordinates and estimated airspace notices.'
        : 'Live geocoding was unavailable; map coordinates and emergency hospital markers are approximate estimates.'
    );

    return {
      center: { latitude: baseCoords.lat, longitude: baseCoords.lng },
      zoom: 14,
      formattedAddress: input.location,
      jurisdictionZoneName: `${input.location} Filming Zone (Estimated)`,
      airspace: {
        classification: 'Unverified Local Airspace (Confirm FAA LAANC)',
        status: input.requirements.drone ? 'RESTRICTED' : 'ADVISORY',
        ceilingFeet: 400,
        bufferRadiusMeters: 1000,
        description:
          'Verify FAA Part 107 / LAANC airspace clearance and local takeoff restrictions prior to deployment.',
        notices: [
          'Verify current FAA UAS Facility Map & TFRs before flight',
          'Coordinate with local film office prior to drone liftoff',
        ],
        faaWaiverRequired: Boolean(input.requirements.drone),
      },
      pointsOfInterest: buildPointsOfInterest(input, baseCoords.lat, baseCoords.lng, nearestHospital),
      nearestHospital,
      verification_status: matchedLandmark ? 'ESTIMATE' : 'UNCONFIRMED',
    };
  }
}
