/**
 * KYC module exports.
 *
 * Provides document quality validation and types for KYC flow.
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
