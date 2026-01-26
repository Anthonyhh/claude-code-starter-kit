/**
 * Compliance module for regulatory reporting and screening.
 *
 * SEC-03: Provides CSV and PDF export capabilities for CMA compliance.
 * KYC-07/KYC-08: Sanctions and PEP screening integration.
 */

export {
  generateAuditCSV,
  generateComplianceReportPDF,
  type ComplianceReportParams,
} from './reports';

export {
  screenSanctions,
  batchScreenSanctions,
} from './sanctions';

export {
  screenPEP,
  batchScreenPEP,
} from './pep';

export type {
  ScreeningInput,
  ScreeningMatch,
  ScreeningStatus,
  SanctionsList,
  PEPCategory,
  SanctionsResult,
  PEPResult,
  ComplianceScreeningResult,
  ScreeningRecord,
  ScreeningConfig,
} from './screening-types';

export { DEFAULT_SCREENING_CONFIG } from './screening-types';
