'use client';

/**
 * Accredited Investor Attestation Page (KYC-09).
 *
 * Allows users to attest that they meet accredited investor criteria:
 * - Income qualification (SAR 600,000+ annual)
 * - Net worth qualification (SAR 1,000,000+)
 * - Professional qualification (financial industry experience)
 *
 * Captures:
 * - Selected criterion with supporting details
 * - Required acknowledgments
 * - Electronic signature
 */

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// Criteria details for display
const CRITERIA_OPTIONS = [
  {
    value: 'income',
    label: 'Income Qualification',
    description: 'Individual annual income of at least SAR 600,000',
    requirements: [
      'Annual income of SAR 600,000 or more in each of the last two fiscal years',
      'Reasonable expectation of same income level in current year',
      'Income from employment, business operations, or investment returns',
    ],
  },
  {
    value: 'net_worth',
    label: 'Net Worth Qualification',
    description: 'Net worth of at least SAR 1,000,000',
    requirements: [
      'Total net worth of SAR 1,000,000 or more',
      'Calculated excluding the value of primary residence',
      'Includes investments, real estate (excluding primary residence), cash, and other assets',
    ],
  },
  {
    value: 'professional',
    label: 'Professional Qualification',
    description: 'Financial industry professional with relevant experience',
    requirements: [
      'Currently hold or previously held a professional position in the financial sector',
      'Minimum 3 years of experience in securities, investment, or banking',
      'Professional certifications (CFA, CPA, or equivalent) may satisfy this requirement',
    ],
  },
] as const;

// Required acknowledgments
const ACKNOWLEDGMENTS = [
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
];

// Income ranges
const INCOME_RANGES = [
  { value: '600k-1m', label: 'SAR 600,000 - 1,000,000' },
  { value: '1m-2m', label: 'SAR 1,000,000 - 2,000,000' },
  { value: '2m-5m', label: 'SAR 2,000,000 - 5,000,000' },
  { value: '5m+', label: 'SAR 5,000,000+' },
];

// Net worth ranges
const NET_WORTH_RANGES = [
  { value: '1m-2m', label: 'SAR 1,000,000 - 2,000,000' },
  { value: '2m-5m', label: 'SAR 2,000,000 - 5,000,000' },
  { value: '5m-10m', label: 'SAR 5,000,000 - 10,000,000' },
  { value: '10m+', label: 'SAR 10,000,000+' },
];

type Step = 'criteria' | 'details' | 'acknowledgments' | 'signature';
type CriteriaType = 'income' | 'net_worth' | 'professional';

interface CriteriaDetails {
  incomeRange?: string;
  netWorthRange?: string;
  yearsExperience?: number | undefined;
  certifications?: string[];
  employer?: string;
}

export default function AttestationPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('criteria');
  const [criteria, setCriteria] = useState<CriteriaType | null>(null);
  const [criteriaDetails, setCriteriaDetails] = useState<CriteriaDetails>({});
  const [acceptedAcknowledgments, setAcceptedAcknowledgments] = useState<Set<string>>(new Set());
  const [signature, setSignature] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toggle acknowledgment
  const toggleAcknowledgment = useCallback((id: string) => {
    setAcceptedAcknowledgments((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }, []);

  // Check all acknowledgments
  const acceptAllAcknowledgments = useCallback(() => {
    setAcceptedAcknowledgments(new Set(ACKNOWLEDGMENTS.map((a) => a.id)));
  }, []);

  // Validate current step
  const canProceed = useCallback(() => {
    switch (step) {
      case 'criteria':
        return criteria !== null;
      case 'details':
        if (criteria === 'income') return !!criteriaDetails.incomeRange;
        if (criteria === 'net_worth') return !!criteriaDetails.netWorthRange;
        if (criteria === 'professional') {
          return (
            typeof criteriaDetails.yearsExperience === 'number' &&
            criteriaDetails.yearsExperience >= 3
          );
        }
        return false;
      case 'acknowledgments':
        return acceptedAcknowledgments.size === ACKNOWLEDGMENTS.length;
      case 'signature':
        return signature.trim().length >= 2;
      default:
        return false;
    }
  }, [step, criteria, criteriaDetails, acceptedAcknowledgments, signature]);

  // Navigate to next step
  const nextStep = useCallback(() => {
    switch (step) {
      case 'criteria':
        setStep('details');
        break;
      case 'details':
        setStep('acknowledgments');
        break;
      case 'acknowledgments':
        setStep('signature');
        break;
    }
  }, [step]);

  // Navigate to previous step
  const prevStep = useCallback(() => {
    switch (step) {
      case 'details':
        setStep('criteria');
        break;
      case 'acknowledgments':
        setStep('details');
        break;
      case 'signature':
        setStep('acknowledgments');
        break;
    }
  }, [step]);

  // Submit attestation
  const submitAttestation = useCallback(async () => {
    if (!criteria || !canProceed()) {
      setError('Please complete all required fields');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/trpc/kyc.submitAttestation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            criteria,
            criteriaDetails,
            acknowledgments: Array.from(acceptedAcknowledgments),
            signature,
            signedAt: new Date().toISOString(),
          },
        }),
      });

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error.message || 'Failed to submit attestation');
      }

      // Redirect to document upload
      router.push('/kyc/upload');
    } catch (err) {
      console.error('Submit error:', err);
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }, [criteria, criteriaDetails, acceptedAcknowledgments, signature, canProceed, router]);

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Accredited Investor Attestation
      </h1>
      <p className="text-slate-600 dark:text-slate-400 mb-8">
        To invest in private securities, you must attest that you meet the requirements of an
        accredited investor as defined by the Saudi Capital Market Authority.
      </p>

      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <ProgressStep
            number={1}
            label="Qualification"
            active={step === 'criteria'}
            completed={step !== 'criteria'}
          />
          <ProgressLine completed={step !== 'criteria'} />
          <ProgressStep
            number={2}
            label="Details"
            active={step === 'details'}
            completed={step === 'acknowledgments' || step === 'signature'}
          />
          <ProgressLine completed={step === 'acknowledgments' || step === 'signature'} />
          <ProgressStep
            number={3}
            label="Acknowledgments"
            active={step === 'acknowledgments'}
            completed={step === 'signature'}
          />
          <ProgressLine completed={step === 'signature'} />
          <ProgressStep number={4} label="Signature" active={step === 'signature'} completed={false} />
        </div>
      </div>

      {/* Step 1: Criteria Selection */}
      {step === 'criteria' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Select Your Qualification
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            Choose the criteria under which you qualify as an accredited investor. You only need to
            meet one of the following qualifications.
          </p>

          <div className="space-y-4">
            {CRITERIA_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`block p-4 border rounded-lg cursor-pointer transition-colors ${
                  criteria === option.value
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-start">
                  <input
                    type="radio"
                    name="criteria"
                    value={option.value}
                    checked={criteria === option.value}
                    onChange={() => {
                      setCriteria(option.value);
                      setCriteriaDetails({}); // Reset details when changing criteria
                    }}
                    className="mt-1 h-4 w-4 text-blue-600 border-slate-300"
                  />
                  <div className="ml-3">
                    <span className="block text-sm font-medium text-slate-900 dark:text-white">
                      {option.label}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      {option.description}
                    </span>
                    <ul className="mt-2 text-xs text-slate-500 dark:text-slate-400 list-disc list-inside space-y-1">
                      {option.requirements.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </label>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={nextStep}
              disabled={!canProceed()}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Criteria Details */}
      {step === 'details' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Provide Additional Details
          </h2>

          {criteria === 'income' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Annual Income Range
              </label>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                Select the range that best represents your annual income for each of the last two
                years.
              </p>
              <div className="space-y-2">
                {INCOME_RANGES.map((range) => (
                  <label
                    key={range.value}
                    className={`block p-3 border rounded-lg cursor-pointer ${
                      criteriaDetails.incomeRange === range.value
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="incomeRange"
                        value={range.value}
                        checked={criteriaDetails.incomeRange === range.value}
                        onChange={() =>
                          setCriteriaDetails((prev) => ({ ...prev, incomeRange: range.value }))
                        }
                        className="h-4 w-4 text-blue-600 border-slate-300"
                      />
                      <span className="ml-3 text-sm text-slate-700 dark:text-slate-300">
                        {range.label}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {criteria === 'net_worth' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Net Worth Range (excluding primary residence)
              </label>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                Select the range that best represents your current net worth, excluding the value of
                your primary residence.
              </p>
              <div className="space-y-2">
                {NET_WORTH_RANGES.map((range) => (
                  <label
                    key={range.value}
                    className={`block p-3 border rounded-lg cursor-pointer ${
                      criteriaDetails.netWorthRange === range.value
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="netWorthRange"
                        value={range.value}
                        checked={criteriaDetails.netWorthRange === range.value}
                        onChange={() =>
                          setCriteriaDetails((prev) => ({ ...prev, netWorthRange: range.value }))
                        }
                        className="h-4 w-4 text-blue-600 border-slate-300"
                      />
                      <span className="ml-3 text-sm text-slate-700 dark:text-slate-300">
                        {range.label}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {criteria === 'professional' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Years of Financial Industry Experience
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={criteriaDetails.yearsExperience ?? ''}
                  onChange={(e) =>
                    setCriteriaDetails((prev) => ({
                      ...prev,
                      yearsExperience: e.target.value ? parseInt(e.target.value, 10) : undefined,
                    }))
                  }
                  className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter years of experience"
                />
                {typeof criteriaDetails.yearsExperience === 'number' &&
                  criteriaDetails.yearsExperience < 3 && (
                    <p className="mt-1 text-sm text-red-500">
                      Professional qualification requires at least 3 years of experience
                    </p>
                  )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Current/Former Employer (optional)
                </label>
                <input
                  type="text"
                  value={criteriaDetails.employer ?? ''}
                  onChange={(e) =>
                    setCriteriaDetails((prev) => ({ ...prev, employer: e.target.value }))
                  }
                  className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Financial institution name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Professional Certifications (optional)
                </label>
                <input
                  type="text"
                  value={criteriaDetails.certifications?.join(', ') ?? ''}
                  onChange={(e) =>
                    setCriteriaDetails((prev) => ({
                      ...prev,
                      certifications: e.target.value
                        .split(',')
                        .map((c) => c.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="CFA, CPA, CMT, etc. (comma separated)"
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-between">
            <button
              onClick={prevStep}
              className="px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Back
            </button>
            <button
              onClick={nextStep}
              disabled={!canProceed()}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Acknowledgments */}
      {step === 'acknowledgments' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Required Acknowledgments
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            Please read and accept each of the following acknowledgments to proceed.
          </p>

          <div className="mb-4 flex justify-end">
            <button
              onClick={acceptAllAcknowledgments}
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Accept All
            </button>
          </div>

          <div className="space-y-3">
            {ACKNOWLEDGMENTS.map((ack) => (
              <label
                key={ack.id}
                className={`block p-4 border rounded-lg cursor-pointer transition-colors ${
                  acceptedAcknowledgments.has(ack.id)
                    ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start">
                  <input
                    type="checkbox"
                    checked={acceptedAcknowledgments.has(ack.id)}
                    onChange={() => toggleAcknowledgment(ack.id)}
                    className="mt-1 h-4 w-4 text-green-600 rounded border-slate-300"
                  />
                  <span className="ml-3 text-sm text-slate-700 dark:text-slate-300">{ack.text}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            {acceptedAcknowledgments.size} of {ACKNOWLEDGMENTS.length} acknowledgments accepted
          </div>

          <div className="mt-6 flex justify-between">
            <button
              onClick={prevStep}
              className="px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Back
            </button>
            <button
              onClick={nextStep}
              disabled={!canProceed()}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Signature */}
      {step === 'signature' && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Electronic Signature
          </h2>

          {/* Summary */}
          <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Summary</h3>
            <dl className="text-sm space-y-1">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Qualification Type:</dt>
                <dd className="text-slate-900 dark:text-white font-medium">
                  {CRITERIA_OPTIONS.find((c) => c.value === criteria)?.label}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Acknowledgments:</dt>
                <dd className="text-slate-900 dark:text-white font-medium">
                  {acceptedAcknowledgments.size} of {ACKNOWLEDGMENTS.length} accepted
                </dd>
              </div>
            </dl>
          </div>

          {/* Signature Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Type your full legal name to sign
            </label>
            <input
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent font-serif text-lg italic"
              placeholder="Your Full Legal Name"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              By typing your name above, you are electronically signing this attestation and
              certifying that all information provided is accurate.
            </p>
          </div>

          {/* Legal Notice */}
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              <strong>Legal Notice:</strong> This electronic signature has the same legal effect as
              a handwritten signature. By signing, you confirm that you meet the accredited investor
              requirements and acknowledge all associated risks.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-400 text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-between">
            <button
              onClick={prevStep}
              className="px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Back
            </button>
            <button
              onClick={submitAttestation}
              disabled={!canProceed() || submitting}
              className="px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-medium rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting...' : 'Sign & Submit Attestation'}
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

function ProgressStep({
  number,
  label,
  active,
  completed,
}: {
  number: number;
  label: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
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
          number
        )}
      </div>
      <span
        className={`mt-1 text-xs ${
          active ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function ProgressLine({ completed }: { completed: boolean }) {
  return (
    <div className="flex-1 h-1 mx-2 bg-slate-200 dark:bg-slate-700">
      <div className={`h-full bg-green-600 transition-all ${completed ? 'w-full' : 'w-0'}`} />
    </div>
  );
}
