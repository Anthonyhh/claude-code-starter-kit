/**
 * Compliance module for regulatory reporting.
 *
 * SEC-03: Provides CSV and PDF export capabilities for CMA compliance.
 */

export {
  generateAuditCSV,
  generateComplianceReportPDF,
  type ComplianceReportParams,
} from './reports';
