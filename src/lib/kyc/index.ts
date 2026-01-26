/**
 * KYC module exports.
 *
 * Provides document quality validation, attestation, and types for KYC flow.
 */

export * from './types';
export {
  validateDocumentQuality,
  checkImageBlur,
  getImageMetadata,
  validateIdentityDocument,
  validateProofOfAddress,
  quickValidate,
} from './document-validation';
export {
  AccreditedCriteriaEnum,
  CRITERIA_DETAILS,
  REQUIRED_ACKNOWLEDGMENTS,
  AttestationSubmissionSchema,
  validateAcknowledgments,
  validateCriteriaDetails,
  validateAttestation,
  formatCriteria,
  formatIncomeRange,
  formatNetWorthRange,
  type AccreditedCriteria,
  type AttestationSubmission,
  type AttestationRecord,
} from './attestation';
export {
  KYC_VALIDITY_MONTHS,
  EXPIRY_WARNING_DAYS,
  WARNING_INTERVAL_DAYS,
  MAX_WARNINGS,
  isKYCValid,
  daysUntilExpiry,
  isInWarningPeriod,
  calculateExpiryDate,
  checkKYCExpiry,
  hasValidKYC,
  processKYCExpirations,
  markForReverification,
  generateWarningEmailContent,
  generateExpirationEmailContent,
  type KYCExpiryStatus,
  type ExpiryCheckResult,
} from './expiry';
