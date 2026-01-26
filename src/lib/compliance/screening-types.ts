/**
 * Compliance screening types for sanctions and PEP checks.
 *
 * KYC-07/KYC-08: Types for sanctions list and PEP screening results.
 * These types support the screening workflow and audit trail storage.
 */

/**
 * Status of a screening check.
 */
export type ScreeningStatus = 'pending' | 'clear' | 'potential_match' | 'confirmed_match' | 'error';

/**
 * Sanctions list sources covered by screening.
 * OFAC: US Office of Foreign Assets Control
 * UN: United Nations Security Council
 * EU: European Union sanctions
 * SAMA: Saudi Arabian Monetary Authority
 */
export type SanctionsList = 'OFAC' | 'UN' | 'EU' | 'SAMA' | 'OTHER';

/**
 * PEP (Politically Exposed Person) categories.
 */
export type PEPCategory =
  | 'head_of_state'
  | 'government_minister'
  | 'senior_official'
  | 'judicial_official'
  | 'military_official'
  | 'state_enterprise_executive'
  | 'political_party_leader'
  | 'family_member'
  | 'close_associate'
  | 'other';

/**
 * Person data used for screening input.
 */
export interface ScreeningInput {
  /** Full name for matching */
  fullName: string;
  /** Optional: First name for more precise matching */
  firstName?: string;
  /** Optional: Last name for more precise matching */
  lastName?: string;
  /** Date of birth for disambiguation */
  dateOfBirth?: string;
  /** Nationality (ISO 3166-1 alpha-2 code) */
  nationality?: string;
  /** Country of residence */
  countryOfResidence?: string;
  /** Additional identifiers (passport, national ID, etc.) */
  identifiers?: {
    type: string;
    value: string;
  }[];
}

/**
 * Individual match found during screening.
 */
export interface ScreeningMatch {
  /** Match ID from source */
  matchId: string;
  /** Source of the match */
  source: SanctionsList | 'PEP_DATABASE';
  /** Name in the source database */
  matchedName: string;
  /** Confidence score (0-100) */
  confidence: number;
  /** Reason for the match */
  matchReasons: string[];
  /** Additional details from source */
  details?: Record<string, unknown>;
}

/**
 * Result of a sanctions screening check.
 */
export interface SanctionsResult {
  /** Unique screening ID for audit trail */
  screeningId: string;
  /** Overall status of the check */
  status: ScreeningStatus;
  /** When the check was performed */
  checkedAt: string;
  /** Lists that were checked */
  listsChecked: SanctionsList[];
  /** Any matches found */
  matches: ScreeningMatch[];
  /** Error message if status is 'error' */
  errorMessage?: string;
  /** Raw response from provider (for audit) */
  rawResponse?: unknown;
}

/**
 * Result of a PEP screening check.
 */
export interface PEPResult {
  /** Unique screening ID for audit trail */
  screeningId: string;
  /** Overall status of the check */
  status: ScreeningStatus;
  /** When the check was performed */
  checkedAt: string;
  /** Whether person is a PEP */
  isPEP: boolean;
  /** PEP category if applicable */
  pepCategory?: PEPCategory;
  /** Any matches found */
  matches: ScreeningMatch[];
  /** Error message if status is 'error' */
  errorMessage?: string;
  /** Raw response from provider (for audit) */
  rawResponse?: unknown;
}

/**
 * Combined screening result for a user.
 */
export interface ComplianceScreeningResult {
  /** User ID being screened */
  userId: string;
  /** Tenant ID for multi-tenancy */
  tenantId: string;
  /** Sanctions check result */
  sanctions: SanctionsResult;
  /** PEP check result */
  pep: PEPResult;
  /** Overall recommendation */
  recommendation: 'approve' | 'review' | 'reject';
  /** Reason for recommendation */
  recommendationReason: string;
  /** Whether manual review is required */
  requiresManualReview: boolean;
  /** When screening was completed */
  completedAt: string;
}

/**
 * Database record for storing screening results.
 * Maps to Prisma KYCSubmission fields.
 */
export interface ScreeningRecord {
  /** User ID */
  userId: string;
  /** Sanctions check status */
  sanctionsCheckStatus: 'pending' | 'passed' | 'failed' | 'not_applicable';
  /** Sanctions check date */
  sanctionsCheckDate: Date | null;
  /** PEP check status */
  pepCheckStatus: 'pending' | 'passed' | 'failed' | 'not_applicable';
  /** PEP check date */
  pepCheckDate: Date | null;
  /** Detailed screening results (JSON) */
  screeningDetails?: ComplianceScreeningResult;
}

/**
 * Configuration for screening provider.
 */
export interface ScreeningConfig {
  /** OpenSanctions API key */
  apiKey?: string;
  /** API base URL */
  baseUrl: string;
  /** Request timeout in milliseconds */
  timeout: number;
  /** Whether to enable fallback on API failure */
  enableFallback: boolean;
  /** Minimum confidence score to consider a match */
  minConfidenceScore: number;
}

/**
 * Default configuration for OpenSanctions.
 */
export const DEFAULT_SCREENING_CONFIG: ScreeningConfig = {
  baseUrl: 'https://api.opensanctions.org',
  timeout: 30000,
  enableFallback: true,
  minConfidenceScore: 0.7,
};
