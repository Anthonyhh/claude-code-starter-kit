/**
 * Accredited investor attestation utilities for KYC-09 requirement.
 *
 * Implements Saudi CMA accredited investor criteria validation:
 * - Income threshold (SAR 600,000+ annual income in last 2 years)
 * - Net worth threshold (SAR 1,000,000+ excluding primary residence)
 * - Professional criteria (financial professional with relevant experience)
 *
 * The attestation captures:
 * - Selected qualification criteria
 * - Required acknowledgments
 * - Electronic signature with timestamp
 */

import { z } from 'zod';

// ============================================================================
// TYPES AND SCHEMAS
// ============================================================================

/**
 * Accredited investor qualification criteria based on Saudi CMA regulations.
 * User must meet at least one criterion.
 */
export const AccreditedCriteriaEnum = z.enum([
  'income',          // Annual income >= SAR 600,000 for last 2 years
  'net_worth',       // Net worth >= SAR 1,000,000 (excluding primary residence)
  'professional',    // Financial professional with relevant experience/certifications
]);
export type AccreditedCriteria = z.infer<typeof AccreditedCriteriaEnum>;

/**
 * Detailed information about each qualification criterion.
 */
export const CRITERIA_DETAILS: Record<AccreditedCriteria, {
  label: string;
  description: string;
  requirements: string[];
  documentation?: string;
}> = {
  income: {
    label: 'Income Qualification',
    description: 'Individual annual income of at least SAR 600,000',
    requirements: [
      'Annual income of SAR 600,000 or more in each of the last two fiscal years',
      'Reasonable expectation of same income level in current year',
      'Income from employment, business operations, or investment returns',
    ],
    documentation: 'Tax returns, employment contracts, or audited financial statements may be requested during review.',
  },
  net_worth: {
    label: 'Net Worth Qualification',
    description: 'Net worth of at least SAR 1,000,000',
    requirements: [
      'Total net worth of SAR 1,000,000 or more',
      'Calculated excluding the value of primary residence',
      'Includes investments, real estate (excluding primary residence), cash, and other assets',
      'Liabilities must be deducted from total assets',
    ],
    documentation: 'Bank statements, investment account statements, or property valuations may be requested during review.',
  },
  professional: {
    label: 'Professional Qualification',
    description: 'Financial industry professional with relevant experience',
    requirements: [
      'Currently hold or previously held a professional position in the financial sector',
      'Minimum 3 years of experience in securities, investment, or banking',
      'Professional certifications (CFA, CPA, or equivalent) may satisfy this requirement',
      'Board members or executives of regulated financial institutions qualify',
    ],
    documentation: 'Professional certifications, employment history, or regulatory licenses may be requested during review.',
  },
};

/**
 * Required acknowledgments for attestation.
 * All must be accepted for attestation to be valid.
 */
export const REQUIRED_ACKNOWLEDGMENTS = [
  {
    id: 'understanding_risks',
    text: 'I understand that investments in private securities involve substantial risk and may result in partial or complete loss of my investment.',
  },
  {
    id: 'no_guarantee',
    text: 'I understand that past performance does not guarantee future results and that no returns are guaranteed.',
  },
  {
    id: 'illiquid_investment',
    text: 'I understand that these investments are illiquid and I may not be able to sell my shares when I want to.',
  },
  {
    id: 'independent_decision',
    text: 'I confirm that I am making this investment decision independently and am not relying solely on information provided by the platform.',
  },
  {
    id: 'accurate_information',
    text: 'I confirm that all information provided in this attestation is accurate and truthful, and I understand that providing false information may result in account termination and legal consequences.',
  },
  {
    id: 'cma_compliance',
    text: 'I acknowledge that this attestation is made in accordance with Saudi Capital Market Authority regulations and that I meet the definition of an accredited investor.',
  },
] as const;

/**
 * Schema for attestation submission.
 */
export const AttestationSubmissionSchema = z.object({
  /** Selected qualification criterion */
  criteria: AccreditedCriteriaEnum,

  /** Additional details for the selected criterion */
  criteriaDetails: z.object({
    /** For income: approximate annual income range */
    incomeRange: z.enum(['600k-1m', '1m-2m', '2m-5m', '5m+']).optional(),
    /** For net worth: approximate net worth range */
    netWorthRange: z.enum(['1m-2m', '2m-5m', '5m-10m', '10m+']).optional(),
    /** For professional: years of experience */
    yearsExperience: z.number().min(0).max(50).optional(),
    /** For professional: certifications held */
    certifications: z.array(z.string()).optional(),
    /** For professional: current/former employer */
    employer: z.string().optional(),
  }),

  /** All acknowledgment IDs that were accepted */
  acknowledgments: z.array(z.string()).min(REQUIRED_ACKNOWLEDGMENTS.length),

  /** Electronic signature (typed name) */
  signature: z.string().min(2, 'Signature is required'),

  /** Timestamp of signature */
  signedAt: z.string().datetime(),
});
export type AttestationSubmission = z.infer<typeof AttestationSubmissionSchema>;

/**
 * Stored attestation record.
 */
export interface AttestationRecord {
  /** Attestation ID */
  id: string;
  /** User ID */
  userId: string;
  /** Tenant ID */
  tenantId: string;
  /** KYC submission ID this attestation belongs to */
  kycSubmissionId: string;
  /** Selected qualification criterion */
  criteria: AccreditedCriteria;
  /** Criteria-specific details */
  criteriaDetails: AttestationSubmission['criteriaDetails'];
  /** Acknowledgment IDs that were accepted */
  acknowledgments: string[];
  /** Electronic signature */
  signature: string;
  /** Timestamp when signed */
  signedAt: Date;
  /** IP address at time of signing */
  ipAddress: string | null;
  /** User agent at time of signing */
  userAgent: string | null;
  /** Created timestamp */
  createdAt: Date;
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate that all required acknowledgments are present.
 *
 * @param acknowledgments - Array of acknowledgment IDs that were accepted
 * @returns Validation result with missing acknowledgments if any
 */
export function validateAcknowledgments(acknowledgments: string[]): {
  valid: boolean;
  missing: string[];
} {
  const requiredIds = REQUIRED_ACKNOWLEDGMENTS.map((a) => a.id);
  const missing = requiredIds.filter((id) => !acknowledgments.includes(id));

  return {
    valid: missing.length === 0,
    missing,
  };
}

/**
 * Validate criteria-specific details are complete.
 *
 * @param criteria - Selected qualification criterion
 * @param details - Criteria-specific details
 * @returns Validation result
 */
export function validateCriteriaDetails(
  criteria: AccreditedCriteria,
  details: AttestationSubmission['criteriaDetails']
): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  switch (criteria) {
    case 'income':
      if (!details.incomeRange) {
        errors.push('Please select your annual income range');
      }
      break;

    case 'net_worth':
      if (!details.netWorthRange) {
        errors.push('Please select your net worth range');
      }
      break;

    case 'professional':
      if (details.yearsExperience === undefined || details.yearsExperience < 3) {
        errors.push('Professional qualification requires at least 3 years of experience');
      }
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate a complete attestation submission.
 *
 * @param submission - The attestation submission to validate
 * @returns Validation result with all errors
 */
export function validateAttestation(submission: AttestationSubmission): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Validate acknowledgments
  const ackValidation = validateAcknowledgments(submission.acknowledgments);
  if (!ackValidation.valid) {
    errors.push(
      `Missing acknowledgments: ${ackValidation.missing
        .map((id) => REQUIRED_ACKNOWLEDGMENTS.find((a) => a.id === id)?.text.slice(0, 50) + '...')
        .join(', ')}`
    );
  }

  // Validate criteria details
  const criteriaValidation = validateCriteriaDetails(submission.criteria, submission.criteriaDetails);
  errors.push(...criteriaValidation.errors);

  // Validate signature
  if (!submission.signature || submission.signature.trim().length < 2) {
    errors.push('Electronic signature is required');
  }

  // Validate timestamp
  const signedAt = new Date(submission.signedAt);
  if (isNaN(signedAt.getTime())) {
    errors.push('Invalid signature timestamp');
  }

  // Signature must be within last 15 minutes
  const now = new Date();
  const fifteenMinutesAgo = new Date(now.getTime() - 15 * 60 * 1000);
  if (signedAt < fifteenMinutesAgo || signedAt > now) {
    errors.push('Attestation must be signed at the current time. Please try again.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// DISPLAY HELPERS
// ============================================================================

/**
 * Format criteria for display.
 */
export function formatCriteria(criteria: AccreditedCriteria): string {
  return CRITERIA_DETAILS[criteria].label;
}

/**
 * Format income range for display.
 */
export function formatIncomeRange(range: string | undefined): string {
  switch (range) {
    case '600k-1m':
      return 'SAR 600,000 - 1,000,000';
    case '1m-2m':
      return 'SAR 1,000,000 - 2,000,000';
    case '2m-5m':
      return 'SAR 2,000,000 - 5,000,000';
    case '5m+':
      return 'SAR 5,000,000+';
    default:
      return 'Not specified';
  }
}

/**
 * Format net worth range for display.
 */
export function formatNetWorthRange(range: string | undefined): string {
  switch (range) {
    case '1m-2m':
      return 'SAR 1,000,000 - 2,000,000';
    case '2m-5m':
      return 'SAR 2,000,000 - 5,000,000';
    case '5m-10m':
      return 'SAR 5,000,000 - 10,000,000';
    case '10m+':
      return 'SAR 10,000,000+';
    default:
      return 'Not specified';
  }
}
