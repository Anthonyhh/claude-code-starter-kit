/**
 * PEP (Politically Exposed Person) screening integration.
 *
 * KYC-08: Screens users against PEP databases to identify
 * politically exposed persons and their associates.
 *
 * Uses OpenSanctions PEP data as the primary source.
 * @see https://www.opensanctions.org/docs/api/
 */

import { randomUUID } from 'crypto';
import {
  type PEPResult,
  type ScreeningInput,
  type ScreeningMatch,
  type ScreeningStatus,
  type PEPCategory,
  type ScreeningConfig,
  DEFAULT_SCREENING_CONFIG,
} from './screening-types';

/**
 * OpenSanctions API response for PEP query.
 */
interface OpenSanctionsPEPResponse {
  responses?: Record<
    string,
    {
      query?: Record<string, string[]>;
      results?: OpenSanctionsPEPEntity[];
      total?: {
        value: number;
        relation: string;
      };
    }
  >;
  error?: string;
}

/**
 * PEP entity from OpenSanctions API.
 */
interface OpenSanctionsPEPEntity {
  id: string;
  caption: string;
  schema: string;
  properties: {
    name?: string[];
    alias?: string[];
    birthDate?: string[];
    nationality?: string[];
    country?: string[];
    topics?: string[];
    position?: string[];
    status?: string[];
  };
  datasets: string[];
  referents?: string[];
  score: number;
  match: boolean;
  features: Record<string, number>;
}

/**
 * Map PEP topics/positions to PEPCategory.
 */
function determinePEPCategory(entity: OpenSanctionsPEPEntity): PEPCategory {
  const topics = entity.properties.topics ?? [];
  const positions = entity.properties.position ?? [];
  const allText = [...topics, ...positions].join(' ').toLowerCase();

  // Check for specific PEP categories
  if (allText.includes('head of state') || allText.includes('president') || allText.includes('monarch')) {
    return 'head_of_state';
  }
  if (allText.includes('minister') || allText.includes('cabinet')) {
    return 'government_minister';
  }
  if (allText.includes('judge') || allText.includes('court') || allText.includes('judicial')) {
    return 'judicial_official';
  }
  if (allText.includes('military') || allText.includes('general') || allText.includes('admiral')) {
    return 'military_official';
  }
  if (allText.includes('state enterprise') || allText.includes('state-owned') || allText.includes('government company')) {
    return 'state_enterprise_executive';
  }
  if (allText.includes('party') || allText.includes('political leader')) {
    return 'political_party_leader';
  }
  if (allText.includes('family') || allText.includes('relative') || allText.includes('spouse')) {
    return 'family_member';
  }
  if (allText.includes('associate') || allText.includes('business partner')) {
    return 'close_associate';
  }
  if (allText.includes('official') || allText.includes('government')) {
    return 'senior_official';
  }

  return 'other';
}

/**
 * Check if entity is a PEP based on topics.
 */
function isPEPEntity(entity: OpenSanctionsPEPEntity): boolean {
  const topics = entity.properties.topics ?? [];

  // PEP topics in OpenSanctions
  const pepTopics = ['role.pep', 'pep', 'politician', 'gov.head', 'gov.national', 'gov.state', 'gov.muni'];

  return topics.some((topic) => pepTopics.some((pepTopic) => topic.toLowerCase().includes(pepTopic)));
}

/**
 * Convert OpenSanctions PEP entity to ScreeningMatch.
 */
function pepEntityToMatch(entity: OpenSanctionsPEPEntity): ScreeningMatch {
  const matchReasons: string[] = [];

  // Build match reasons
  if (entity.features.name_match && entity.features.name_match > 0.5) {
    matchReasons.push('Name match');
  }
  if (entity.features.birthDate_match) {
    matchReasons.push('Date of birth match');
  }
  if (entity.features.country_match) {
    matchReasons.push('Country match');
  }

  // Add PEP position info
  if (entity.properties.position && entity.properties.position.length > 0) {
    matchReasons.push(`Position: ${entity.properties.position[0]}`);
  }

  return {
    matchId: entity.id,
    source: 'PEP_DATABASE',
    matchedName: entity.caption,
    confidence: Math.round(entity.score * 100),
    matchReasons: matchReasons.length > 0 ? matchReasons : ['Potential PEP match identified'],
    details: {
      schema: entity.schema,
      datasets: entity.datasets,
      topics: entity.properties.topics ?? [],
      positions: entity.properties.position ?? [],
      category: determinePEPCategory(entity),
    },
  };
}

/**
 * Determine PEP screening status from matches.
 */
function determinePEPStatus(matches: ScreeningMatch[], minConfidence: number): ScreeningStatus {
  if (matches.length === 0) {
    return 'clear';
  }

  // High-confidence match is confirmed
  const hasConfirmedMatch = matches.some((m) => m.confidence >= minConfidence * 100);

  if (hasConfirmedMatch) {
    return 'confirmed_match';
  }

  return 'potential_match';
}

/**
 * Screen a person against PEP databases.
 *
 * @param input - Person data to screen
 * @param config - Optional configuration override
 * @returns PEP screening result
 *
 * @example
 * ```ts
 * const result = await screenPEP({
 *   fullName: 'Mohammed Al-Rashid',
 *   nationality: 'SA',
 * });
 *
 * if (result.isPEP) {
 *   // Enhanced due diligence required
 * }
 * ```
 */
export async function screenPEP(input: ScreeningInput, config: Partial<ScreeningConfig> = {}): Promise<PEPResult> {
  const screeningId = randomUUID();
  const checkedAt = new Date().toISOString();

  const apiKey = config.apiKey ?? process.env.OPENSANCTIONS_API_KEY;
  const fullConfig = {
    ...DEFAULT_SCREENING_CONFIG,
    ...config,
  };

  // If no API key and fallback is disabled, return error
  if (!apiKey && !fullConfig.enableFallback) {
    return {
      screeningId,
      status: 'error',
      checkedAt,
      isPEP: false,
      matches: [],
      errorMessage: 'OpenSanctions API key not configured',
    };
  }

  // If no API key but fallback is enabled, return pending for manual review
  if (!apiKey) {
    console.warn('[PEP] No API key configured, returning pending for manual review');
    return {
      screeningId,
      status: 'pending',
      checkedAt,
      isPEP: false,
      matches: [],
      errorMessage: 'API key not configured - manual review required',
    };
  }

  try {
    // Build query for OpenSanctions match API with PEP filter
    const query = buildPEPQuery(input);

    const response = await fetch(`${fullConfig.baseUrl}/match/peps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `ApiKey ${apiKey}`,
      },
      body: JSON.stringify({
        queries: { q1: query },
      }),
      signal: AbortSignal.timeout(fullConfig.timeout),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenSanctions PEP API error: ${response.status} - ${errorText}`);
    }

    const data: OpenSanctionsPEPResponse = (await response.json()) as OpenSanctionsPEPResponse;

    if (data.error) {
      throw new Error(`OpenSanctions PEP API error: ${data.error}`);
    }

    // Extract results from response
    const queryResponse = data.responses?.q1;
    const entities = queryResponse?.results ?? [];

    // Filter to PEP entities only and convert to matches
    const minScore = fullConfig.minConfidenceScore;
    const pepEntities = entities.filter((e) => e.score >= minScore * 0.5 && isPEPEntity(e));

    const matches: ScreeningMatch[] = pepEntities.map(pepEntityToMatch);

    const status = determinePEPStatus(matches, fullConfig.minConfidenceScore);
    const isPEP = matches.length > 0 && status === 'confirmed_match';

    // Determine PEP category from highest confidence match
    const result: PEPResult = {
      screeningId,
      status,
      checkedAt,
      isPEP,
      matches,
      rawResponse: data,
    };

    if (matches.length > 0) {
      const sortedMatches = [...matches].sort((a, b) => b.confidence - a.confidence);
      const topMatch = sortedMatches[0];
      const category = (topMatch?.details as Record<string, unknown>)?.category as PEPCategory | undefined;
      if (category) {
        result.pepCategory = category;
      }
    }

    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error during PEP screening';

    console.error('[PEP] Screening error:', errorMessage);

    // On error with fallback enabled, return pending for manual review
    if (fullConfig.enableFallback) {
      return {
        screeningId,
        status: 'pending',
        checkedAt,
        isPEP: false,
        matches: [],
        errorMessage: `PEP screening unavailable - manual review required: ${errorMessage}`,
      };
    }

    return {
      screeningId,
      status: 'error',
      checkedAt,
      isPEP: false,
      matches: [],
      errorMessage,
    };
  }
}

/**
 * Build PEP-specific query for OpenSanctions API.
 */
function buildPEPQuery(input: ScreeningInput): Record<string, string[]> {
  const query: Record<string, string[]> = {
    schema: ['Person'],
  };

  // Always include full name
  query.name = [input.fullName];

  // Add first/last name if available
  if (input.firstName) {
    query.firstName = [input.firstName];
  }
  if (input.lastName) {
    query.lastName = [input.lastName];
  }

  // Add date of birth if available
  if (input.dateOfBirth) {
    query.birthDate = [input.dateOfBirth];
  }

  // Add nationality/country if available
  if (input.nationality) {
    query.nationality = [input.nationality];
  }
  if (input.countryOfResidence) {
    query.country = [input.countryOfResidence];
  }

  return query;
}

/**
 * Batch screen multiple persons against PEP databases.
 *
 * @param inputs - Array of person data to screen
 * @param config - Optional configuration override
 * @returns Array of PEP screening results
 */
export async function batchScreenPEP(inputs: ScreeningInput[], config: Partial<ScreeningConfig> = {}): Promise<PEPResult[]> {
  const screeningId = randomUUID();
  const checkedAt = new Date().toISOString();

  const apiKey = config.apiKey ?? process.env.OPENSANCTIONS_API_KEY;
  const fullConfig = {
    ...DEFAULT_SCREENING_CONFIG,
    ...config,
  };

  // If no API key, return pending for all
  if (!apiKey) {
    return inputs.map((_, index) => ({
      screeningId: `${screeningId}-${index}`,
      status: 'pending' as ScreeningStatus,
      checkedAt,
      isPEP: false,
      matches: [],
      errorMessage: 'API key not configured - manual review required',
    }));
  }

  try {
    // Build batch queries
    const queries: Record<string, Record<string, string[]>> = {};
    inputs.forEach((input, index) => {
      queries[`q${index}`] = buildPEPQuery(input);
    });

    const response = await fetch(`${fullConfig.baseUrl}/match/peps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `ApiKey ${apiKey}`,
      },
      body: JSON.stringify({ queries }),
      signal: AbortSignal.timeout(fullConfig.timeout),
    });

    if (!response.ok) {
      throw new Error(`OpenSanctions PEP API error: ${response.status}`);
    }

    const data: OpenSanctionsPEPResponse = (await response.json()) as OpenSanctionsPEPResponse;

    // Process each response
    return inputs.map((_, index) => {
      const queryResponse = data.responses?.[`q${index}`];
      const entities = queryResponse?.results ?? [];

      const minScore = fullConfig.minConfidenceScore;
      const pepEntities = entities.filter((e) => e.score >= minScore * 0.5 && isPEPEntity(e));
      const matches: ScreeningMatch[] = pepEntities.map(pepEntityToMatch);

      const status = determinePEPStatus(matches, fullConfig.minConfidenceScore);
      const isPEP = matches.length > 0 && status === 'confirmed_match';

      const result: PEPResult = {
        screeningId: `${screeningId}-${index}`,
        status,
        checkedAt,
        isPEP,
        matches,
        rawResponse: queryResponse,
      };

      if (matches.length > 0) {
        const sortedMatches = [...matches].sort((a, b) => b.confidence - a.confidence);
        const topMatch = sortedMatches[0];
        const category = (topMatch?.details as Record<string, unknown>)?.category as PEPCategory | undefined;
        if (category) {
          result.pepCategory = category;
        }
      }

      return result;
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Return pending for all on error
    return inputs.map((_, index) => ({
      screeningId: `${screeningId}-${index}`,
      status: 'pending' as ScreeningStatus,
      checkedAt,
      isPEP: false,
      matches: [],
      errorMessage: `Batch PEP screening unavailable - manual review required: ${errorMessage}`,
    }));
  }
}
