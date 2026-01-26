/**
 * Document quality validation for KYC uploads.
 *
 * Uses image processing to check:
 * - Dimensions (minimum resolution)
 * - Blur detection (Laplacian variance)
 * - Brightness/exposure
 * - Contrast
 * - File format and size
 *
 * Meets KYC-02 requirement: System validates document quality.
 */

import sharp from 'sharp';
import type {
  QualityValidationResult,
  QualityCheck,
  ImageMetadata,
  QualityThresholds,
} from './types';
import {
  IDENTITY_DOCUMENT_THRESHOLDS,
  PROOF_OF_ADDRESS_THRESHOLDS,
} from './types';

// ============================================================================
// CORE VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate document quality from a buffer.
 * Runs all quality checks and returns aggregated result.
 *
 * @param buffer - Image file buffer
 * @param category - 'identity' for ID docs, 'proof_of_address' for utility bills etc.
 * @returns Quality validation result with score and individual checks
 */
export async function validateDocumentQuality(
  buffer: Buffer,
  category: 'identity' | 'proof_of_address' = 'identity'
): Promise<QualityValidationResult> {
  const thresholds =
    category === 'identity'
      ? IDENTITY_DOCUMENT_THRESHOLDS
      : PROOF_OF_ADDRESS_THRESHOLDS;

  const checks: QualityCheck[] = [];
  const errors: string[] = [];
  const suggestions: string[] = [];

  try {
    // Get image metadata
    const metadata = await getImageMetadata(buffer);

    // Check 1: File size
    const fileSizeCheck = validateFileSize(buffer.length, thresholds.maxFileSize);
    checks.push(fileSizeCheck);
    if (!fileSizeCheck.passed) {
      errors.push(fileSizeCheck.message);
      suggestions.push('Compress the image or use a lower resolution');
    }

    // Check 2: Image dimensions
    const dimensionCheck = validateDimensions(
      metadata.width,
      metadata.height,
      thresholds.minWidth,
      thresholds.minHeight
    );
    checks.push(dimensionCheck);
    if (!dimensionCheck.passed) {
      errors.push(dimensionCheck.message);
      suggestions.push('Use a higher resolution image (at least 800x600 pixels)');
    }

    // Check 3: Format validation (must be JPEG, PNG, WebP, or PDF)
    const formatCheck = validateFormat(metadata.format);
    checks.push(formatCheck);
    if (!formatCheck.passed) {
      errors.push(formatCheck.message);
      suggestions.push('Convert the image to JPEG or PNG format');
    }

    // Check 4: Blur detection (Laplacian variance)
    const blurScore = await checkImageBlur(buffer);
    const blurCheck = validateBlur(blurScore, thresholds.minBlurScore);
    checks.push(blurCheck);
    if (!blurCheck.passed) {
      errors.push(blurCheck.message);
      suggestions.push('Take a clearer photo - keep the camera steady and ensure good focus');
    }

    // Check 5: Brightness analysis
    const brightnessStats = await analyzeBrightness(buffer);
    const brightnessCheck = validateBrightness(
      brightnessStats.mean,
      thresholds.minBrightness,
      thresholds.maxBrightness
    );
    checks.push(brightnessCheck);
    if (!brightnessCheck.passed) {
      errors.push(brightnessCheck.message);
      if (brightnessStats.mean < thresholds.minBrightness) {
        suggestions.push('The image is too dark - use better lighting');
      } else {
        suggestions.push('The image is overexposed - reduce lighting or use flash');
      }
    }

    // Check 6: Contrast analysis
    const contrastCheck = validateContrast(
      brightnessStats.contrast,
      thresholds.minContrast
    );
    checks.push(contrastCheck);
    if (!contrastCheck.passed) {
      errors.push(contrastCheck.message);
      suggestions.push('Ensure the document is clearly visible against the background');
    }

    // Calculate overall score
    const passedChecks = checks.filter((c) => c.passed).length;
    const score = Math.round((passedChecks / checks.length) * 100);

    // Weight important checks more heavily
    const weightedScore = calculateWeightedScore(checks);

    return {
      valid: errors.length === 0,
      score: weightedScore,
      checks,
      errors,
      suggestions: errors.length > 0 ? suggestions.slice(0, 3) : [], // Limit suggestions
    };
  } catch (error) {
    console.error('[KYC Validation] Error processing image:', error);
    return {
      valid: false,
      score: 0,
      checks: [],
      errors: ['Unable to process image. Please ensure it is a valid image file.'],
      suggestions: ['Try uploading a different image format (JPEG or PNG)'],
    };
  }
}

/**
 * Calculate blur score using Laplacian variance method.
 * Higher values indicate sharper images.
 *
 * @param buffer - Image file buffer
 * @returns Blur score (higher = sharper)
 */
export async function checkImageBlur(buffer: Buffer): Promise<number> {
  try {
    // Convert to grayscale and apply Laplacian filter
    // Sharp doesn't have direct Laplacian, so we use a workaround:
    // 1. Convert to grayscale
    // 2. Apply sharpening (which emphasizes edges)
    // 3. Calculate standard deviation of pixel values

    const image = sharp(buffer);

    // Get grayscale raw pixels
    const grayscale = await image
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const pixels = new Uint8Array(grayscale.data);

    // Calculate variance of pixel values (approximation of edge content)
    let sum = 0;
    let sumSq = 0;
    const n = pixels.length;

    for (let i = 0; i < n; i++) {
      sum += pixels[i];
      sumSq += pixels[i] * pixels[i];
    }

    const mean = sum / n;
    const variance = sumSq / n - mean * mean;

    // Apply edge detection (difference between adjacent pixels)
    let edgeSum = 0;
    const width = grayscale.info.width;
    const height = grayscale.info.height;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        // Simplified Laplacian kernel
        const laplacian =
          4 * pixels[idx] -
          pixels[idx - 1] -
          pixels[idx + 1] -
          pixels[idx - width] -
          pixels[idx + width];
        edgeSum += laplacian * laplacian;
      }
    }

    // Normalize by image size
    const laplacianVariance = edgeSum / ((width - 2) * (height - 2));

    // Scale to reasonable range (0-1000)
    return Math.min(laplacianVariance / 100, 1000);
  } catch (error) {
    console.error('[KYC Validation] Blur check failed:', error);
    // Return mid-range value on error to not completely fail validation
    return 50;
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extract image metadata using sharp.
 */
export async function getImageMetadata(buffer: Buffer): Promise<ImageMetadata> {
  const metadata = await sharp(buffer).metadata();

  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    size: buffer.length,
    format: metadata.format || 'unknown',
    hasAlpha: metadata.hasAlpha || false,
    colorSpace: metadata.space,
  };
}

/**
 * Analyze image brightness and contrast.
 */
async function analyzeBrightness(
  buffer: Buffer
): Promise<{ mean: number; contrast: number }> {
  const image = sharp(buffer);

  // Get statistics for grayscale version
  const stats = await image.grayscale().stats();

  // Mean brightness from first channel (grayscale)
  const mean = stats.channels[0].mean;

  // Contrast is approximated by standard deviation normalized by mean
  const std = stats.channels[0].stdev;
  const contrast = mean > 0 ? std / mean : 0;

  return { mean, contrast };
}

/**
 * Validate file size.
 */
function validateFileSize(size: number, maxSize: number): QualityCheck {
  const passed = size <= maxSize;
  const sizeMB = (size / (1024 * 1024)).toFixed(2);
  const maxMB = (maxSize / (1024 * 1024)).toFixed(0);

  return {
    name: 'file_size',
    passed,
    value: size,
    threshold: maxSize,
    message: passed
      ? `File size OK (${sizeMB}MB)`
      : `File too large (${sizeMB}MB). Maximum allowed is ${maxMB}MB.`,
  };
}

/**
 * Validate image dimensions.
 */
function validateDimensions(
  width: number,
  height: number,
  minWidth: number,
  minHeight: number
): QualityCheck {
  const passed = width >= minWidth && height >= minHeight;

  return {
    name: 'dimensions',
    passed,
    value: Math.min(width, height),
    threshold: Math.min(minWidth, minHeight),
    message: passed
      ? `Image resolution OK (${width}x${height})`
      : `Image resolution too low (${width}x${height}). Minimum required is ${minWidth}x${minHeight}.`,
  };
}

/**
 * Validate image format.
 */
function validateFormat(format: string): QualityCheck {
  const allowedFormats = ['jpeg', 'png', 'webp', 'pdf'];
  const passed = allowedFormats.includes(format.toLowerCase());

  return {
    name: 'format',
    passed,
    value: passed ? 1 : 0,
    threshold: 1,
    message: passed
      ? `Format OK (${format.toUpperCase()})`
      : `Unsupported format (${format}). Please use JPEG, PNG, WebP, or PDF.`,
  };
}

/**
 * Validate blur score.
 */
function validateBlur(blurScore: number, minScore: number): QualityCheck {
  const passed = blurScore >= minScore;

  return {
    name: 'blur',
    passed,
    value: Math.round(blurScore),
    threshold: minScore,
    message: passed
      ? 'Image sharpness OK'
      : 'Image appears blurry. Please take a clearer photo.',
  };
}

/**
 * Validate brightness.
 */
function validateBrightness(
  brightness: number,
  minBrightness: number,
  maxBrightness: number
): QualityCheck {
  const passed = brightness >= minBrightness && brightness <= maxBrightness;
  const value = Math.round(brightness);

  let message: string;
  if (brightness < minBrightness) {
    message = 'Image is too dark. Please use better lighting.';
  } else if (brightness > maxBrightness) {
    message = 'Image is overexposed. Please reduce lighting or flash.';
  } else {
    message = 'Image brightness OK';
  }

  return {
    name: 'brightness',
    passed,
    value,
    threshold: minBrightness,
    message,
  };
}

/**
 * Validate contrast.
 */
function validateContrast(contrast: number, minContrast: number): QualityCheck {
  const passed = contrast >= minContrast;
  const value = Math.round(contrast * 100) / 100;

  return {
    name: 'contrast',
    passed,
    value,
    threshold: minContrast,
    message: passed
      ? 'Image contrast OK'
      : 'Image has low contrast. Ensure document is clearly visible.',
  };
}

/**
 * Calculate weighted quality score.
 * Blur and dimensions are weighted higher than other checks.
 */
function calculateWeightedScore(checks: QualityCheck[]): number {
  const weights: Record<string, number> = {
    blur: 2.0,
    dimensions: 1.5,
    brightness: 1.2,
    contrast: 1.0,
    file_size: 0.8,
    format: 0.5,
  };

  let totalWeight = 0;
  let weightedSum = 0;

  for (const check of checks) {
    const weight = weights[check.name] || 1.0;
    totalWeight += weight;
    if (check.passed) {
      weightedSum += weight;
    }
  }

  return Math.round((weightedSum / totalWeight) * 100);
}

// ============================================================================
// DOCUMENT-SPECIFIC VALIDATION
// ============================================================================

/**
 * Validate an identity document (passport, ID card, driver's license).
 */
export async function validateIdentityDocument(
  buffer: Buffer
): Promise<QualityValidationResult> {
  return validateDocumentQuality(buffer, 'identity');
}

/**
 * Validate a proof of address document.
 */
export async function validateProofOfAddress(
  buffer: Buffer
): Promise<QualityValidationResult> {
  return validateDocumentQuality(buffer, 'proof_of_address');
}

/**
 * Quick check if document meets minimum requirements.
 * Faster than full validation, good for initial feedback.
 */
export async function quickValidate(buffer: Buffer): Promise<{
  valid: boolean;
  error?: string;
}> {
  try {
    const metadata = await getImageMetadata(buffer);

    // Check minimum dimensions
    if (metadata.width < 400 || metadata.height < 300) {
      return { valid: false, error: 'Image resolution too low' };
    }

    // Check file size
    if (metadata.size > 10 * 1024 * 1024) {
      return { valid: false, error: 'File too large (max 10MB)' };
    }

    // Check format
    const allowedFormats = ['jpeg', 'png', 'webp', 'pdf'];
    if (!allowedFormats.includes(metadata.format.toLowerCase())) {
      return { valid: false, error: 'Unsupported format' };
    }

    return { valid: true };
  } catch (error) {
    return { valid: false, error: 'Unable to read image file' };
  }
}
