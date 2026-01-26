/**
 * KYC types and validation schemas.
 *
 * Defines types for:
 * - Document types and their requirements
 * - Quality validation results
 * - Upload flow state
 *
 * Meets KYC-01 through KYC-03 requirements.
 */

import { z } from 'zod';

// ============================================================================
// DOCUMENT TYPES
// ============================================================================

/**
 * Supported identity document types.
 * Maps to DocumentType enum in Prisma schema.
 */
export const DocumentTypeEnum = z.enum(['passport', 'national_id', 'drivers_license']);
export type DocumentType = z.infer<typeof DocumentTypeEnum>;

/**
 * Proof of address document types.
 */
export const ProofOfAddressTypeEnum = z.enum([
  'utility_bill',
  'bank_statement',
  'government_letter',
  'rental_agreement',
]);
export type ProofOfAddressType = z.infer<typeof ProofOfAddressTypeEnum>;

/**
 * All supported document categories.
 */
export const DocumentCategoryEnum = z.enum(['identity', 'proof_of_address']);
export type DocumentCategory = z.infer<typeof DocumentCategoryEnum>;

// ============================================================================
// QUALITY VALIDATION
// ============================================================================

/**
 * Quality check result for a single metric.
 */
export interface QualityCheck {
  /** Name of the check */
  name: string;
  /** Whether check passed */
  passed: boolean;
  /** Measured value */
  value: number;
  /** Minimum threshold for passing */
  threshold: number;
  /** User-friendly message */
  message: string;
}

/**
 * Overall quality validation result.
 */
export interface QualityValidationResult {
  /** Whether document passes all quality checks */
  valid: boolean;
  /** Overall quality score (0-100) */
  score: number;
  /** Individual check results */
  checks: QualityCheck[];
  /** User-friendly error messages for failed checks */
  errors: string[];
  /** Suggestions for improvement */
  suggestions: string[];
}

/**
 * Image metadata extracted during validation.
 */
export interface ImageMetadata {
  /** Width in pixels */
  width: number;
  /** Height in pixels */
  height: number;
  /** File size in bytes */
  size: number;
  /** MIME type */
  format: string;
  /** Whether image has alpha channel */
  hasAlpha: boolean;
  /** Color space (e.g., sRGB) */
  colorSpace?: string;
}

/**
 * Quality thresholds for document validation.
 */
export interface QualityThresholds {
  /** Minimum width in pixels */
  minWidth: number;
  /** Minimum height in pixels */
  minHeight: number;
  /** Maximum file size in bytes */
  maxFileSize: number;
  /** Minimum blur score (Laplacian variance) */
  minBlurScore: number;
  /** Minimum brightness (0-255) */
  minBrightness: number;
  /** Maximum brightness (0-255) */
  maxBrightness: number;
  /** Minimum contrast ratio */
  minContrast: number;
}

/**
 * Default quality thresholds for identity documents.
 */
export const IDENTITY_DOCUMENT_THRESHOLDS: QualityThresholds = {
  minWidth: 800,
  minHeight: 600,
  maxFileSize: 10 * 1024 * 1024, // 10MB
  minBlurScore: 100, // Laplacian variance threshold
  minBrightness: 40, // Avoid very dark images
  maxBrightness: 240, // Avoid overexposed images
  minContrast: 0.3, // Minimum contrast ratio
};

/**
 * Default quality thresholds for proof of address documents.
 */
export const PROOF_OF_ADDRESS_THRESHOLDS: QualityThresholds = {
  minWidth: 800,
  minHeight: 600,
  maxFileSize: 10 * 1024 * 1024, // 10MB
  minBlurScore: 80, // Slightly more lenient for printed documents
  minBrightness: 30,
  maxBrightness: 250,
  minContrast: 0.25,
};

// ============================================================================
// UPLOAD SCHEMAS
// ============================================================================

/**
 * Schema for initiating document upload.
 */
export const InitiateUploadSchema = z.object({
  /** Type of document being uploaded */
  documentType: DocumentTypeEnum,
  /** File extension */
  extension: z.enum(['jpg', 'jpeg', 'png', 'webp', 'pdf']),
  /** File size in bytes */
  fileSize: z.number().min(1).max(10 * 1024 * 1024),
  /** MIME type */
  mimeType: z.string(),
});
export type InitiateUploadInput = z.infer<typeof InitiateUploadSchema>;

/**
 * Schema for completing document upload.
 */
export const CompleteUploadSchema = z.object({
  /** Storage path where file was uploaded */
  storagePath: z.string(),
  /** Type of document */
  documentType: DocumentTypeEnum,
  /** Quality score from validation */
  qualityScore: z.number().min(0).max(100),
});
export type CompleteUploadInput = z.infer<typeof CompleteUploadSchema>;

/**
 * Schema for proof of address upload.
 */
export const ProofOfAddressUploadSchema = z.object({
  /** Storage path where file was uploaded */
  storagePath: z.string(),
  /** Type of proof document */
  proofType: ProofOfAddressTypeEnum,
  /** Quality score from validation */
  qualityScore: z.number().min(0).max(100),
});
export type ProofOfAddressUploadInput = z.infer<typeof ProofOfAddressUploadSchema>;

/**
 * Schema for submitting KYC for review (basic attestation).
 */
export const SubmitKYCSchema = z.object({
  /** Attests they meet accredited investor requirements */
  accreditedInvestorAttestation: z.boolean(),
});
export type SubmitKYCInput = z.infer<typeof SubmitKYCSchema>;

/**
 * Schema for detailed accredited investor attestation (KYC-09).
 * Used for the full attestation form.
 */
export const DetailedAttestationSchema = z.object({
  /** Selected qualification criterion */
  criteria: z.enum(['income', 'net_worth', 'professional']),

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
  acknowledgments: z.array(z.string()),

  /** Electronic signature (typed name) */
  signature: z.string().min(2),

  /** Timestamp of signature */
  signedAt: z.string(),
});
export type DetailedAttestationInput = z.infer<typeof DetailedAttestationSchema>;

// ============================================================================
// KYC STATUS TYPES
// ============================================================================

/**
 * KYC submission status.
 * Maps to KYCStatus enum in Prisma schema.
 */
export const KYCStatusEnum = z.enum([
  'pending',
  'under_review',
  'approved',
  'rejected',
  'expired',
]);
export type KYCStatus = z.infer<typeof KYCStatusEnum>;

/**
 * KYC submission summary for UI display.
 */
export interface KYCSubmissionSummary {
  /** Submission ID */
  id: string;
  /** Current status */
  status: KYCStatus;
  /** Document type uploaded */
  documentType: DocumentType;
  /** Whether identity document is uploaded */
  hasIdentityDocument: boolean;
  /** Whether proof of address is uploaded */
  hasProofOfAddress: boolean;
  /** Document quality score */
  documentQualityScore: number | null;
  /** Proof of address quality score */
  proofOfAddressQuality: number | null;
  /** Accredited investor attestation */
  accreditedInvestorAttestation: boolean;
  /** Rejection reason if rejected */
  rejectionReason: string | null;
  /** Submission date */
  createdAt: Date;
  /** Last update date */
  updatedAt: Date;
  /** Expiry date if approved */
  expiresAt: Date | null;
}

/**
 * Document upload status in the UI flow.
 */
export interface DocumentUploadStatus {
  /** Whether document is uploaded */
  uploaded: boolean;
  /** Storage path if uploaded */
  storagePath: string | null;
  /** Quality score */
  qualityScore: number | null;
  /** Quality validation result */
  validation: QualityValidationResult | null;
  /** Upload timestamp */
  uploadedAt: Date | null;
}

/**
 * Overall KYC flow state for UI.
 */
export interface KYCFlowState {
  /** Current step in the flow */
  step: 'identity' | 'proof_of_address' | 'review' | 'submitted';
  /** Identity document status */
  identityDocument: DocumentUploadStatus;
  /** Selected document type */
  documentType: DocumentType | null;
  /** Proof of address status */
  proofOfAddress: DocumentUploadStatus;
  /** Accredited investor attestation */
  attestation: boolean;
  /** Any blocking errors */
  errors: string[];
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

/**
 * Response from upload initiation.
 */
export interface InitiateUploadResponse {
  /** Presigned upload URL */
  uploadUrl: string;
  /** Storage path to use */
  storagePath: string;
  /** Token for completing upload */
  uploadToken: string;
}

/**
 * Response from quality validation endpoint.
 */
export interface ValidateQualityResponse {
  /** Validation result */
  result: QualityValidationResult;
  /** Image metadata */
  metadata: ImageMetadata;
}
