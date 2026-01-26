'use client';

/**
 * KYC Document Upload Page.
 *
 * Multi-step flow:
 * 1. Select document type and upload identity document
 * 2. Upload proof of address
 * 3. Review and submit with attestation
 *
 * Meets KYC-01 through KYC-03 requirements.
 */

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// Document types for identity verification
const DOCUMENT_TYPES = [
  { value: 'passport', label: 'Passport', description: 'International passport (recommended)' },
  { value: 'national_id', label: 'National ID', description: 'Government-issued national ID card' },
  { value: 'drivers_license', label: "Driver's License", description: 'Valid driving license' },
] as const;

// Quality check results for display
interface QualityCheck {
  name: string;
  passed: boolean;
  message: string;
}

interface ValidationResult {
  valid: boolean;
  score: number;
  checks: QualityCheck[];
  errors: string[];
  suggestions: string[];
}

// Upload state
interface UploadState {
  file: File | null;
  preview: string | null;
  uploading: boolean;
  uploaded: boolean;
  storagePath: string | null;
  validation: ValidationResult | null;
  qualityScore: number | null;
  error: string | null;
}

const initialUploadState: UploadState = {
  file: null,
  preview: null,
  uploading: false,
  uploaded: false,
  storagePath: null,
  validation: null,
  qualityScore: null,
  error: null,
};

type Step = 'identity' | 'proof_of_address' | 'review';

export default function KYCUploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('identity');
  const [documentType, setDocumentType] = useState<string>('passport');
  const [identityUpload, setIdentityUpload] = useState<UploadState>(initialUploadState);
  const [proofUpload, setProofUpload] = useState<UploadState>(initialUploadState);
  const [attestation, setAttestation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const identityInputRef = useRef<HTMLInputElement>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);

  // Handle file selection for identity document
  const handleIdentityFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Preview
    const preview = URL.createObjectURL(file);
    setIdentityUpload((prev) => ({
      ...prev,
      file,
      preview,
      error: null,
      uploaded: false,
      validation: null,
    }));

    // Validate quality on client side
    try {
      const validation = await validateImageQuality(file);
      setIdentityUpload((prev) => ({
        ...prev,
        validation,
        qualityScore: validation.score,
      }));
    } catch (error) {
      console.error('Validation error:', error);
      setIdentityUpload((prev) => ({
        ...prev,
        error: 'Failed to validate image quality',
      }));
    }
  }, []);

  // Handle file selection for proof of address
  const handleProofFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    setProofUpload((prev) => ({
      ...prev,
      file,
      preview,
      error: null,
      uploaded: false,
      validation: null,
    }));

    try {
      const validation = await validateImageQuality(file, true);
      setProofUpload((prev) => ({
        ...prev,
        validation,
        qualityScore: validation.score,
      }));
    } catch (error) {
      console.error('Validation error:', error);
      setProofUpload((prev) => ({
        ...prev,
        error: 'Failed to validate image quality',
      }));
    }
  }, []);

  // Upload identity document
  const uploadIdentityDocument = useCallback(async () => {
    if (!identityUpload.file || !identityUpload.validation?.valid) return;

    setIdentityUpload((prev) => ({ ...prev, uploading: true, error: null }));

    try {
      // Get extension
      const ext = identityUpload.file.name.split('.').pop()?.toLowerCase() || 'jpg';

      // 1. Initiate upload to get presigned URL
      const initiateRes = await fetch('/api/trpc/kyc.initiateIdentityUpload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            documentType,
            extension: ext,
            fileSize: identityUpload.file.size,
            mimeType: identityUpload.file.type,
          },
        }),
      });

      const initiateData = await initiateRes.json();
      if (initiateData.error) {
        throw new Error(initiateData.error.message || 'Failed to initiate upload');
      }

      const { uploadUrl, storagePath } = initiateData.result.data;

      // 2. Upload file to presigned URL
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: identityUpload.file,
        headers: {
          'Content-Type': identityUpload.file.type,
        },
      });

      if (!uploadRes.ok) {
        throw new Error('Failed to upload file');
      }

      // 3. Complete upload
      const completeRes = await fetch('/api/trpc/kyc.completeIdentityUpload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            storagePath,
            documentType,
            qualityScore: identityUpload.qualityScore || 0,
          },
        }),
      });

      const completeData = await completeRes.json();
      if (completeData.error) {
        throw new Error(completeData.error.message || 'Failed to complete upload');
      }

      setIdentityUpload((prev) => ({
        ...prev,
        uploading: false,
        uploaded: true,
        storagePath,
      }));

      // Move to next step
      setStep('proof_of_address');
    } catch (error) {
      console.error('Upload error:', error);
      setIdentityUpload((prev) => ({
        ...prev,
        uploading: false,
        error: error instanceof Error ? error.message : 'Upload failed',
      }));
    }
  }, [identityUpload.file, identityUpload.validation?.valid, identityUpload.qualityScore, documentType]);

  // Upload proof of address
  const uploadProofOfAddress = useCallback(async () => {
    if (!proofUpload.file || !proofUpload.validation?.valid) return;

    setProofUpload((prev) => ({ ...prev, uploading: true, error: null }));

    try {
      const ext = proofUpload.file.name.split('.').pop()?.toLowerCase() || 'jpg';

      // 1. Initiate upload
      const initiateRes = await fetch('/api/trpc/kyc.initiateProofOfAddressUpload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            extension: ext,
            fileSize: proofUpload.file.size,
          },
        }),
      });

      const initiateData = await initiateRes.json();
      if (initiateData.error) {
        throw new Error(initiateData.error.message || 'Failed to initiate upload');
      }

      const { uploadUrl, storagePath } = initiateData.result.data;

      // 2. Upload file
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: proofUpload.file,
        headers: { 'Content-Type': proofUpload.file.type },
      });

      if (!uploadRes.ok) {
        throw new Error('Failed to upload file');
      }

      // 3. Complete upload
      const completeRes = await fetch('/api/trpc/kyc.completeProofOfAddressUpload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            storagePath,
            proofType: 'utility_bill', // Could make this selectable
            qualityScore: proofUpload.qualityScore || 0,
          },
        }),
      });

      const completeData = await completeRes.json();
      if (completeData.error) {
        throw new Error(completeData.error.message || 'Failed to complete upload');
      }

      setProofUpload((prev) => ({
        ...prev,
        uploading: false,
        uploaded: true,
        storagePath,
      }));

      // Move to review step
      setStep('review');
    } catch (error) {
      console.error('Upload error:', error);
      setProofUpload((prev) => ({
        ...prev,
        uploading: false,
        error: error instanceof Error ? error.message : 'Upload failed',
      }));
    }
  }, [proofUpload.file, proofUpload.validation?.valid, proofUpload.qualityScore]);

  // Submit KYC for review
  const submitKYC = useCallback(async () => {
    if (!attestation) {
      setSubmitError('Please confirm the attestation');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/trpc/kyc.submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            accreditedInvestorAttestation: true,
          },
        }),
      });

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error.message || 'Failed to submit KYC');
      }

      // Redirect to status page
      router.push('/kyc/status');
    } catch (error) {
      console.error('Submit error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Submission failed');
      setSubmitting(false);
    }
  }, [attestation, router]);

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Identity Verification (KYC)
      </h1>
      <p className="text-slate-600 dark:text-slate-400 mb-8">
        Please upload your identity documents to verify your account.
      </p>

      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center">
          <StepIndicator
            step={1}
            label="Identity Document"
            active={step === 'identity'}
            completed={identityUpload.uploaded}
          />
          <div className="flex-1 h-1 mx-2 bg-slate-200 dark:bg-slate-700">
            <div
              className={`h-full bg-blue-600 transition-all ${
                step !== 'identity' ? 'w-full' : 'w-0'
              }`}
            />
          </div>
          <StepIndicator
            step={2}
            label="Proof of Address"
            active={step === 'proof_of_address'}
            completed={proofUpload.uploaded}
          />
          <div className="flex-1 h-1 mx-2 bg-slate-200 dark:bg-slate-700">
            <div
              className={`h-full bg-blue-600 transition-all ${
                step === 'review' ? 'w-full' : 'w-0'
              }`}
            />
          </div>
          <StepIndicator
            step={3}
            label="Review & Submit"
            active={step === 'review'}
            completed={false}
          />
        </div>
      </div>

      {/* Step 1: Identity Document */}
      {step === 'identity' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Upload Identity Document
          </h2>

          {/* Document Type Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Document Type
            </label>
            <div className="grid grid-cols-1 gap-3">
              {DOCUMENT_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={`relative flex items-center p-4 border rounded-lg cursor-pointer ${
                    documentType === type.value
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="documentType"
                    value={type.value}
                    checked={documentType === type.value}
                    onChange={(e) => setDocumentType(e.target.value)}
                    className="sr-only"
                  />
                  <div>
                    <span className="block text-sm font-medium text-slate-900 dark:text-white">
                      {type.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {type.description}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* File Upload */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Upload Document
            </label>
            <input
              ref={identityInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleIdentityFileSelect}
              className="hidden"
            />

            {!identityUpload.file ? (
              <button
                onClick={() => identityInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-8 text-center hover:border-blue-500 transition-colors"
              >
                <svg
                  className="mx-auto h-12 w-12 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Click to upload or drag and drop
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-500">
                  JPEG, PNG, WebP or PDF (max 10MB)
                </p>
              </button>
            ) : (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                {/* Preview */}
                {identityUpload.preview && (
                  <div className="mb-4">
                    {identityUpload.file.type.startsWith('image/') ? (
                      <img
                        src={identityUpload.preview}
                        alt="Document preview"
                        className="max-h-48 mx-auto rounded"
                      />
                    ) : (
                      <div className="text-center text-slate-500 py-8">
                        PDF document selected
                      </div>
                    )}
                  </div>
                )}

                {/* File info */}
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-slate-600 dark:text-slate-400 truncate">
                    {identityUpload.file.name}
                  </span>
                  <button
                    onClick={() => {
                      setIdentityUpload(initialUploadState);
                      if (identityInputRef.current) identityInputRef.current.value = '';
                    }}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>

                {/* Quality Validation Results */}
                {identityUpload.validation && (
                  <QualityValidationDisplay validation={identityUpload.validation} />
                )}
              </div>
            )}
          </div>

          {/* Error */}
          {identityUpload.error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-400 text-sm">
              {identityUpload.error}
            </div>
          )}

          {/* Upload Button */}
          <button
            onClick={uploadIdentityDocument}
            disabled={
              !identityUpload.file ||
              !identityUpload.validation?.valid ||
              identityUpload.uploading
            }
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium py-3 rounded-lg transition-colors disabled:cursor-not-allowed"
          >
            {identityUpload.uploading ? 'Uploading...' : 'Upload & Continue'}
          </button>
        </div>
      )}

      {/* Step 2: Proof of Address */}
      {step === 'proof_of_address' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Upload Proof of Address
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            Please upload a document showing your name and address (e.g., utility bill,
            bank statement, government letter). The document must be dated within the
            last 3 months.
          </p>

          {/* File Upload */}
          <div className="mb-6">
            <input
              ref={proofInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleProofFileSelect}
              className="hidden"
            />

            {!proofUpload.file ? (
              <button
                onClick={() => proofInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-8 text-center hover:border-blue-500 transition-colors"
              >
                <svg
                  className="mx-auto h-12 w-12 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Click to upload or drag and drop
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-500">
                  Utility bill, bank statement, or government letter
                </p>
              </button>
            ) : (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                {proofUpload.preview && (
                  <div className="mb-4">
                    {proofUpload.file.type.startsWith('image/') ? (
                      <img
                        src={proofUpload.preview}
                        alt="Document preview"
                        className="max-h-48 mx-auto rounded"
                      />
                    ) : (
                      <div className="text-center text-slate-500 py-8">
                        PDF document selected
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-slate-600 dark:text-slate-400 truncate">
                    {proofUpload.file.name}
                  </span>
                  <button
                    onClick={() => {
                      setProofUpload(initialUploadState);
                      if (proofInputRef.current) proofInputRef.current.value = '';
                    }}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>

                {proofUpload.validation && (
                  <QualityValidationDisplay validation={proofUpload.validation} />
                )}
              </div>
            )}
          </div>

          {proofUpload.error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-400 text-sm">
              {proofUpload.error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setStep('identity')}
              className="px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Back
            </button>
            <button
              onClick={uploadProofOfAddress}
              disabled={
                !proofUpload.file ||
                !proofUpload.validation?.valid ||
                proofUpload.uploading
              }
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium py-3 rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              {proofUpload.uploading ? 'Uploading...' : 'Upload & Continue'}
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Review & Submit */}
      {step === 'review' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Review & Submit
          </h2>

          {/* Summary */}
          <div className="mb-6 space-y-4">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Identity Document
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {documentType.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </p>
              </div>
              <div className="flex items-center">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                  Uploaded
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Proof of Address
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Document uploaded
                </p>
              </div>
              <div className="flex items-center">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                  Uploaded
                </span>
              </div>
            </div>
          </div>

          {/* Attestation */}
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <label className="flex items-start cursor-pointer">
              <input
                type="checkbox"
                checked={attestation}
                onChange={(e) => setAttestation(e.target.checked)}
                className="mt-1 h-4 w-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
              <span className="ml-3 text-sm text-amber-800 dark:text-amber-200">
                I confirm that I meet the requirements of an accredited investor as
                defined by the Capital Market Authority (CMA) of Saudi Arabia, including
                having a net worth of at least SAR 1 million or annual income of at
                least SAR 600,000 in the last two years.
              </span>
            </label>
          </div>

          {submitError && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-400 text-sm">
              {submitError}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setStep('proof_of_address')}
              className="px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Back
            </button>
            <button
              onClick={submitKYC}
              disabled={!attestation || submitting}
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium py-3 rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting...' : 'Submit for Review'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function StepIndicator({
  step,
  label,
  active,
  completed,
}: {
  step: number;
  label: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex items-center">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
          completed
            ? 'bg-green-600 text-white'
            : active
              ? 'bg-blue-600 text-white'
              : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
        }`}
      >
        {completed ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          step
        )}
      </div>
      <span
        className={`ml-2 text-sm hidden sm:block ${
          active
            ? 'text-slate-900 dark:text-white font-medium'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function QualityValidationDisplay({ validation }: { validation: ValidationResult }) {
  return (
    <div className="space-y-3">
      {/* Quality Score */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Quality Score
        </span>
        <span
          className={`text-sm font-semibold ${
            validation.valid
              ? 'text-green-600 dark:text-green-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {validation.score}%
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all ${
            validation.score >= 70
              ? 'bg-green-500'
              : validation.score >= 50
                ? 'bg-amber-500'
                : 'bg-red-500'
          }`}
          style={{ width: `${validation.score}%` }}
        />
      </div>

      {/* Checks */}
      <div className="space-y-1">
        {validation.checks.map((check) => (
          <div key={check.name} className="flex items-center text-xs">
            {check.passed ? (
              <svg
                className="w-4 h-4 text-green-500 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg
                className="w-4 h-4 text-red-500 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            <span
              className={check.passed ? 'text-slate-600 dark:text-slate-400' : 'text-red-600 dark:text-red-400'}
            >
              {check.message}
            </span>
          </div>
        ))}
      </div>

      {/* Errors and Suggestions */}
      {validation.errors.length > 0 && (
        <div className="mt-2 p-3 bg-red-50 dark:bg-red-900/20 rounded text-sm">
          <p className="font-medium text-red-700 dark:text-red-400 mb-1">Issues found:</p>
          <ul className="list-disc list-inside text-red-600 dark:text-red-400 text-xs space-y-0.5">
            {validation.errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
          {validation.suggestions.length > 0 && (
            <>
              <p className="font-medium text-amber-700 dark:text-amber-400 mt-2 mb-1">Suggestions:</p>
              <ul className="list-disc list-inside text-amber-600 dark:text-amber-400 text-xs space-y-0.5">
                {validation.suggestions.map((suggestion, i) => (
                  <li key={i}>{suggestion}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CLIENT-SIDE VALIDATION
// ============================================================================

/**
 * Validate image quality on client side.
 * This is a simplified version - server-side validation is authoritative.
 */
async function validateImageQuality(
  file: File,
  _isProofOfAddress: boolean = false
): Promise<ValidationResult> {
  const checks: QualityCheck[] = [];
  const errors: string[] = [];
  const suggestions: string[] = [];

  // Check file size
  const maxSize = 10 * 1024 * 1024; // 10MB
  const sizePassed = file.size <= maxSize;
  checks.push({
    name: 'file_size',
    passed: sizePassed,
    message: sizePassed
      ? `File size OK (${(file.size / (1024 * 1024)).toFixed(2)}MB)`
      : `File too large (${(file.size / (1024 * 1024)).toFixed(2)}MB)`,
  });
  if (!sizePassed) {
    errors.push('File size exceeds 10MB limit');
    suggestions.push('Compress the image or use a lower resolution');
  }

  // Check format
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  const formatPassed = allowedTypes.includes(file.type);
  checks.push({
    name: 'format',
    passed: formatPassed,
    message: formatPassed ? `Format OK (${file.type.split('/')[1]})` : 'Unsupported format',
  });
  if (!formatPassed) {
    errors.push('Unsupported file format');
    suggestions.push('Use JPEG, PNG, WebP, or PDF');
  }

  // For images, check dimensions
  if (file.type.startsWith('image/')) {
    try {
      const dimensions = await getImageDimensions(file);
      const minWidth = 800;
      const minHeight = 600;
      const dimensionsPassed = dimensions.width >= minWidth && dimensions.height >= minHeight;
      checks.push({
        name: 'dimensions',
        passed: dimensionsPassed,
        message: dimensionsPassed
          ? `Resolution OK (${dimensions.width}x${dimensions.height})`
          : `Resolution too low (${dimensions.width}x${dimensions.height})`,
      });
      if (!dimensionsPassed) {
        errors.push('Image resolution too low');
        suggestions.push(`Use an image at least ${minWidth}x${minHeight} pixels`);
      }
    } catch (e) {
      checks.push({
        name: 'dimensions',
        passed: false,
        message: 'Could not determine image dimensions',
      });
    }
  }

  // Calculate score
  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    valid: errors.length === 0,
    score,
    checks,
    errors,
    suggestions,
  };
}

/**
 * Get image dimensions from a file.
 */
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.width, height: img.height });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
