/**
 * Sanctions screening integration using OpenSanctions API.
 *
 * KYC-07: Screens users against OFAC, UN, EU, and Saudi sanctions lists.
 * Uses OpenSanctions as the primary data source with graceful degradation.
 *
 * @see https://www.opensanctions.org/docs/api/
 */

import { randomUUID } from 'crypto';
import {
  type SanctionsResult,
  type ScreeningInput,
  type ScreeningMatch,
  type ScreeningStatus,
  type SanctionsList,
  type ScreeningConfig,
  DEFAULT_SCREENING_CONFIG,
} from './screening-types';

/**
 * OpenSanctions API response for a match query.
 */
interface OpenSanctionsResponse {
  responses?: Record<
    string,
    {
      query?: Record<string, string[]>;
      results?: OpenSanctionsEntity[];
      total?: {
        value: number;
        relation: string;
      };
    }
  >;
  error?: string;
}

/**
 * Entity from OpenSanctions API.
 */
interface OpenSanctionsEntity {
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
  };
  datasets: string[];
  referents?: string[];
  score: number;
  match: boolean;
  features: Record<string, number>;
}

/**
 * Map OpenSanctions dataset to SanctionsList type.
 */
function mapDatasetToList(dataset: string): SanctionsList {
  const datasetLower = dataset.toLowerCase();

  if (datasetLower.includes('ofac') || datasetLower.includes('us_')) {
    return 'OFAC';
  }
  if (datasetLower.includes('un_') || datasetLower.includes('unsc')) {
    return 'UN';
  }
  if (datasetLower.includes('eu_') || datasetLower.includes('europe')) {
    return 'EU';
  }
  if (datasetLower.includes('sa_') || datasetLower.includes('saudi') || datasetLower.includes('sama')) {
    return 'SAMA';
  }

  return 'OTHER';
}

/**
 * Convert OpenSanctions entity to ScreeningMatch.
 */
function entityToMatch(entity: OpenSanctionsEntity): ScreeningMatch {
  const matchReasons: string[] = [];

  // Build match reasons from features
  if (entity.features.name_match && entity.features.name_match > 0.5) {
    matchReasons.push('Name match');
  }
  if (entity.features.birthDate_match) {
    matchReasons.push('Date of birth match');
  }
  if (entity.features.country_match) {
    matchReasons.push('Country match');
  }

  // Determine primary source list
  const primaryDataset = entity.datasets[0] ?? 'unknown';
  const source = mapDatasetToList(primaryDataset);

  return {
    matchId: entity.id,
    source,
    matchedName: entity.caption,
    confidence: Math.round(entity.score * 100),
    matchReasons: matchReasons.length > 0 ? matchReasons : ['Potential match identified'],
    details: {
      schema: entity.schema,
      datasets: entity.datasets,
      topics: entity.properties.topics ?? [],
      aliases: entity.properties.alias ?? [],
    },
  };
}

/**
 * Determine screening status from matches.
 */
function determineStatus(matches: ScreeningMatch[], minConfidence: number): ScreeningStatus {
  if (matches.length === 0) {
    return 'clear';
  }

  // Any high-confidence match is a confirmed match
  const hasConfirmedMatch = matches.some((m) => m.confidence >= minConfidence * 100);

  if (hasConfirmedMatch) {
    return 'confirmed_match';
  }

  // Any match below threshold is a potential match requiring review
  return 'potential_match';
}

/**
 * Screen a person against sanctions lists using OpenSanctions API.
 *
 * @param input - Person data to screen
 * @param config - Optional configuration override
 * @returns Sanctions screening result
 *
 * @example
 * ```ts
 * const result = await screenSanctions({
 *   fullName: 'John Smith',
 *   dateOfBirth: '1980-01-15',
 *   nationality: 'SA',
 * });
 *
 * if (result.status === 'confirmed_match') {
 *   // Block KYC approval
 * }
 * ```
 */
export async function screenSanctions(
  input: ScreeningInput,
  config: Partial<ScreeningConfig> = {}
): Promise<SanctionsResult> {
  const screeningId = randomUUID();
  const checkedAt = new Date().toISOString();
  const listsChecked: SanctionsList[] = ['OFAC', 'UN', 'EU', 'SAMA'];

  const fullConfig: ScreeningConfig = {
    ...DEFAULT_SCREENING_CONFIG,
    ...config,
    apiKey: config.apiKey ?? process.env.OPENSANCTIONS_API_KEY,
  };

  // If no API key and fallback is disabled, return error
  if (!fullConfig.apiKey && !fullConfig.enableFallback) {
    return {
      screeningId,
      status: 'error',
      checkedAt,
      listsChecked,
      matches: [],
      errorMessage: 'OpenSanctions API key not configured',
    };
  }

  // If no API key but fallback is enabled, return pending for manual review
  if (!fullConfig.apiKey) {
    console.warn('[Sanctions] No API key configured, returning pending for manual review');
    return {
      screeningId,
      status: 'pending',
      checkedAt,
      listsChecked,
      matches: [],
      errorMessage: 'API key not configured - manual review required',
    };
  }

  try {
    // Build query for OpenSanctions match API
    const query = buildMatchQuery(input);

    const response = await fetch(`${fullConfig.baseUrl}/match/default`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `ApiKey ${fullConfig.apiKey}`,
      },
      body: JSON.stringify({
        queries: { q1: query },
      }),
      signal: AbortSignal.timeout(fullConfig.timeout),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenSanctions API error: ${response.status} - ${errorText}`);
    }

    const data: OpenSanctionsResponse = (await response.json()) as OpenSanctionsResponse;

    if (data.error) {
      throw new Error(`OpenSanctions API error: ${data.error}`);
    }

    // Extract results from response
    const queryResponse = data.responses?.q1;
    const entities = queryResponse?.results ?? [];

    // Convert to matches, filtering by minimum score
    const minScore = fullConfig.minConfidenceScore;
    const matches: ScreeningMatch[] = entities
      .filter((e) => e.score >= minScore * 0.5) // Include lower scores for review
      .map(entityToMatch);

    const status = determineStatus(matches, fullConfig.minConfidenceScore);

    return {
      screeningId,
      status,
      checkedAt,
      listsChecked,
      matches,
      rawResponse: data,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error during sanctions screening';

    console.error('[Sanctions] Screening error:', errorMessage);

    // On error with fallback enabled, return pending for manual review
    if (fullConfig.enableFallback) {
      return {
        screeningId,
        status: 'pending',
        checkedAt,
        listsChecked,
        matches: [],
        errorMessage: `Screening unavailable - manual review required: ${errorMessage}`,
      };
    }

    return {
      screeningId,
      status: 'error',
      checkedAt,
      listsChecked,
      matches: [],
      errorMessage,
    };
  }
}

/**
 * Build match query for OpenSanctions API.
 */
function buildMatchQuery(input: ScreeningInput): Record<string, string[]> {
  const query: Record<string, string[]> = {
    schema: ['Person'],
  };

  // Always include full name
  query.name = [input.fullName];

  // Add first/last name if available for better matching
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

  // Add identifiers if available
  if (input.identifiers) {
    for (const identifier of input.identifiers) {
      const key = identifier.type.toLowerCase();
      if (!query[key]) {
        query[key] = [];
      }
      query[key].push(identifier.value);
    }
  }

  return query;
}

/**
 * Batch screen multiple persons against sanctions lists.
 * More efficient for bulk KYC processing.
 *
 * @param inputs - Array of person data to screen
 * @param config - Optional configuration override
 * @returns Array of sanctions screening results
 */
export async function batchScreenSanctions(
  inputs: ScreeningInput[],
  config: Partial<ScreeningConfig> = {}
): Promise<SanctionsResult[]> {
  // OpenSanctions supports batch queries
  const screeningId = randomUUID();
  const checkedAt = new Date().toISOString();
  const listsChecked: SanctionsList[] = ['OFAC', 'UN', 'EU', 'SAMA'];

  const fullConfig: ScreeningConfig = {
    ...DEFAULT_SCREENING_CONFIG,
    ...config,
    apiKey: config.apiKey ?? process.env.OPENSANCTIONS_API_KEY,
  };

  // If no API key, return pending for all
  if (!fullConfig.apiKey) {
    return inputs.map((_, index) => ({
      screeningId: `${screeningId}-${index}`,
      status: 'pending' as ScreeningStatus,
      checkedAt,
      listsChecked,
      matches: [],
      errorMessage: 'API key not configured - manual review required',
    }));
  }

  try {
    // Build batch queries
    const queries: Record<string, Record<string, string[]>> = {};
    inputs.forEach((input, index) => {
      queries[`q${index}`] = buildMatchQuery(input);
    });

    const response = await fetch(`${fullConfig.baseUrl}/match/default`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `ApiKey ${fullConfig.apiKey}`,
      },
      body: JSON.stringify({ queries }),
      signal: AbortSignal.timeout(fullConfig.timeout),
    });

    if (!response.ok) {
      throw new Error(`OpenSanctions API error: ${response.status}`);
    }

    const data: OpenSanctionsResponse = (await response.json()) as OpenSanctionsResponse;

    // Process each response
    return inputs.map((_, index) => {
      const queryResponse = data.responses?.[`q${index}`];
      const entities = queryResponse?.results ?? [];

      const minScore = fullConfig.minConfidenceScore;
      const matches: ScreeningMatch[] = entities.filter((e) => e.score >= minScore * 0.5).map(entityToMatch);

      const status = determineStatus(matches, fullConfig.minConfidenceScore);

      return {
        screeningId: `${screeningId}-${index}`,
        status,
        checkedAt,
        listsChecked,
        matches,
        rawResponse: queryResponse,
      };
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Return pending for all on error
    return inputs.map((_, index) => ({
      screeningId: `${screeningId}-${index}`,
      status: 'pending' as ScreeningStatus,
      checkedAt,
      listsChecked,
      matches: [],
      errorMessage: `Batch screening unavailable - manual review required: ${errorMessage}`,
    }));
  }
}
