export type ShootType =
  | 'Film'
  | 'Commercial'
  | 'Music Video'
  | 'Documentary'
  | 'Short Film'
  | 'Still Photography';

export type VerificationStatus =
  | 'VERIFIED_SOURCE'
  | 'AI_SYNTHESIS'
  | 'ESTIMATE'
  | 'UNCONFIRMED';

export interface ProductionRequirements {
  dayShoot: boolean;
  nightShoot: boolean;
  drone: boolean;
  roadUsage: boolean;
  publicSpace: boolean;
  largeEquipment: boolean;
  specialEffects: boolean;
  stunts: boolean;
  notes?: string;
}

export interface ProductionInput {
  location: string;
  shootDate: string; // YYYY-MM-DD
  shootDurationDays: number;
  crewSize: number;
  shootType: ShootType;
  requirements: ProductionRequirements;
  holidays?: string[]; // Optional YYYY-MM-DD overrides for business-day calculations
}

export interface ParallelSearchResultItem {
  query: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  published_date?: string;
  is_official_source?: boolean;
}

export interface LocationInfo {
  raw_input: string;
  formatted_name: string;
  country: string;
  state_province: string;
  city: string;
  local_authority: string;
  jurisdictions: string[];
  special_areas: string[];
  protected_areas: string[];
  coordinates?: {
    lat: number;
    lng: number;
  };
  verification_status?: VerificationStatus;
}

export type JurisdictionLevel =
  | 'City'
  | 'County'
  | 'State'
  | 'Federal'
  | 'Special District'
  | 'Park District';

export interface JurisdictionItem {
  name: string;
  level: JurisdictionLevel;
  authority: string;
  website?: string;
  is_official_source?: boolean;
}

export type PermitStatus = 'ON_TIME' | 'AT_RISK' | 'TOO_LATE' | 'NEEDS_CONFIRMATION';

export interface PermitItem {
  id: string;
  name: string;
  authority: string;
  required: boolean;
  processing_days: number | null;
  required_documents: string[];
  application_url?: string;
  source_url: string;
  source_date?: string;
  is_official_source?: boolean;
  verification_status?: VerificationStatus;
  evidence: string;
  status?: PermitStatus;
  recommended_submission_date?: string;
  expected_completion_date?: string;
  days_shortfall?: number;
}

export type RestrictionLevel = 'PERMITTED' | 'RESTRICTED' | 'PROHIBITED' | 'REQUIRES_PERMIT';

export type RegulationCategory =
  | 'night_shooting'
  | 'drone'
  | 'road_closure'
  | 'noise'
  | 'public_space'
  | 'special_effects'
  | 'environmental';

export interface RegulationItem {
  category: RegulationCategory;
  title: string;
  rule: string;
  restriction_level: RestrictionLevel;
  evidence: string;
  source_url: string;
  source_date?: string;
  is_official_source?: boolean;
  verification_status?: VerificationStatus;
}

export interface InsuranceItem {
  coverage_type: string;
  minimum_amount: string;
  additional_insured_entity: string;
  notes: string;
  source_url: string;
  source_date?: string;
  is_official_source?: boolean;
  verification_status?: VerificationStatus;
}

export interface TimelineEntry {
  permit_id: string;
  permit_name: string;
  authority: string;
  current_date: string;
  shoot_date: string;
  days_available: number; // Business days available
  calendar_days_available?: number;
  business_days_used?: boolean;
  holidays_excluded?: number;
  processing_days: number | null; // Business days required
  recommended_submission_date: string;
  expected_completion_date: string;
  status: PermitStatus;
  shortfall_days: number;
}

export interface RiskItem {
  type: 'TIMELINE' | 'PERMIT' | 'REGULATORY' | 'INSURANCE' | 'JURISDICTION';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  mitigation: string;
}

export interface PrimaryBlocker {
  permit_name: string;
  authority: string;
  estimated_processing_days: number;
  days_available: number;
  shortfall_days: number;
  reason: string;
}

export type FeasibilityStatus = 'FEASIBLE' | 'AT_RISK' | 'NOT_FEASIBLE';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface FeasibilityResult {
  feasibility_score: number; // 0-100
  risk_level: RiskLevel;
  status: FeasibilityStatus;
  permit_risk_score: number; // 0-100 (higher is safer)
  timeline_risk_score: number;
  regulation_risk_score: number;
  insurance_risk_score: number;
  summary: string;
  primary_blocker?: PrimaryBlocker | null;
}

export interface AlternativeLocationItem {
  id: string;
  name: string;
  distance: string;
  feasibility_score: number;
  risk_level: RiskLevel;
  processing_days: number;
  permit_count: number;
  why_better: string;
  key_differences: string[];
  restrictions: string[];
  source_url: string;
  is_official_source?: boolean;
  verification_status?: VerificationStatus;
  is_recommended?: boolean;
}

export type FeeCategory =
  | 'APPLICATION'
  | 'PERSONNEL'
  | 'LOCATION_USAGE'
  | 'PARKING_CLOSURE'
  | 'SECURITY_DEPOSIT'
  | 'SPECIAL_USE';

export interface FeeItem {
  id: string;
  category: FeeCategory;
  name: string;
  description: string;
  amount: number;
  rateType: 'FLAT' | 'PER_DAY' | 'PER_HOUR' | 'REFUNDABLE';
  quantity?: number;
  required: boolean;
  authority: string;
}

export interface FeeEstimate {
  currency: string;
  items: FeeItem[];
  subtotal_fees: number;
  refundable_deposits: number;
  estimated_total_min: number;
  estimated_total_max: number;
  notes: string;
  cost_saving_recommendations: string[];
  verification_status?: VerificationStatus;
}

export interface MapPointOfInterest {
  id: string;
  type: 'SHOOT_POINT' | 'BASECAMP_STAGING' | 'HOSPITAL' | 'ROAD_CLOSURE' | 'POLICE_POST';
  name: string;
  latitude: number;
  longitude: number;
  description: string;
  details?: string;
  distanceFromShoot?: string;
}

export interface AirspaceZone {
  classification: string;
  status: 'CLEAR' | 'ADVISORY' | 'RESTRICTED' | 'PROHIBITED';
  ceilingFeet: number;
  bufferRadiusMeters: number;
  description: string;
  notices: string[];
  faaWaiverRequired: boolean;
}

export interface MappingData {
  center: {
    latitude: number;
    longitude: number;
  };
  zoom: number;
  formattedAddress: string;
  jurisdictionZoneName: string;
  airspace: AirspaceZone;
  pointsOfInterest: MapPointOfInterest[];
  nearestHospital: {
    name: string;
    distanceMiles: number;
    driveTimeMinutes: number;
    traumaLevel: string;
    emergencyPhone: string;
    address: string;
  };
  verification_status?: VerificationStatus;
}

export interface GeneratedDocumentSection {
  heading: string;
  content: string;
  items?: string[];
}

export interface GeneratedDocument {
  id: string;
  title: string;
  documentType: 'APPLICATION' | 'COI_SPEC' | 'COMMUNITY_NOTICE' | 'SAFETY_PLAN';
  summary: string;
  generatedDate: string;
  sections: GeneratedDocumentSection[];
  rawText: string;
}

export interface DocumentChecklistItem {
  id: string;
  task: string;
  agency: string;
  dueDaysBeforeShoot: number;
  completed: boolean;
  mandatory: boolean;
}

export interface PermitDocumentPackage {
  documents: GeneratedDocument[];
  checklistItems: DocumentChecklistItem[];
}

export interface AnalysisResponse {
  id: string;
  timestamp: string;
  input: ProductionInput;
  location: LocationInfo;
  jurisdictions: JurisdictionItem[];
  permits: PermitItem[];
  regulations: RegulationItem[];
  insurance_requirements: InsuranceItem[];
  timeline: TimelineEntry[];
  risks: RiskItem[];
  feasibility: FeasibilityResult;
  alternatives: AlternativeLocationItem[];
  sources: ParallelSearchResultItem[];
  fee_estimate?: FeeEstimate;
  mapping_data?: MappingData;
  document_package?: PermitDocumentPackage;
  warnings?: string[];
  source_summary?: {
    total_sources: number;
    official_sources: number;
    verified_items: number;
    ai_synthesized_items: number;
    unconfirmed_items: number;
  };
}

export interface AgentProgressStep {
  step: string;
  label: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  detail?: string;
  query?: string;
  sourceCount?: number;
}
