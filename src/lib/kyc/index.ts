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
