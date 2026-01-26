/**
 * Notifications module exports.
 *
 * Central export point for email notification functionality.
 */

export { sendKYCStatusEmail } from './email';
export type {
  KYCStatusEmailInput,
  EmailSendResult,
  KYCNotificationStatus,
} from './email';
export {
  type EmailRecipient,
  type EmailConfig,
  getEmailConfig,
  KYCStatusEmailInputSchema,
  KYCNotificationStatusSchema,
  EmailRecipientSchema,
} from './types';
