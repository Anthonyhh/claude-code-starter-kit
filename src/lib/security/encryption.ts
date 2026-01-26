import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // GCM recommended IV length
const AUTH_TAG_LENGTH = 16;

/**
 * Get encryption key from environment
 * Key must be 32 bytes (256 bits) for AES-256
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error('ENCRYPTION_KEY environment variable is required');
  }

  // Derive 32-byte key from provided key using SHA-256
  return crypto.createHash('sha256').update(key).digest();
}

/**
 * Encrypt sensitive data using AES-256-GCM
 * Returns base64 encoded string: IV + AuthTag + CipherText
 *
 * @param plaintext - The string to encrypt
 * @returns Base64 encoded encrypted data (IV + AuthTag + Ciphertext)
 *
 * @example
 * const encrypted = encrypt('SSN-123-45-6789');
 * // Store encrypted in database
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');

  const authTag = cipher.getAuthTag();

  // Combine IV + AuthTag + Encrypted data
  const combined = Buffer.concat([
    iv,
    authTag,
    Buffer.from(encrypted, 'base64'),
  ]);

  return combined.toString('base64');
}

/**
 * Decrypt data encrypted with encrypt()
 *
 * @param encryptedData - Base64 encoded encrypted data
 * @returns Original plaintext string
 * @throws Error if decryption fails (tampered data, wrong key)
 *
 * @example
 * const decrypted = decrypt(encryptedSSN);
 * // Returns 'SSN-123-45-6789'
 */
export function decrypt(encryptedData: string): string {
  const key = getEncryptionKey();
  const combined = Buffer.from(encryptedData, 'base64');

  // Validate minimum length (IV + AuthTag = 28 bytes)
  if (combined.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('Invalid encrypted data: too short');
  }

  // Extract components
  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertext);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString('utf8');
}

/**
 * Hash sensitive data for comparison (one-way)
 * Use for data that doesn't need to be retrieved (e.g., password comparison)
 *
 * @param data - The string to hash
 * @param salt - Optional salt (uses HASH_SALT env var if not provided)
 * @returns Hex-encoded hash
 *
 * @example
 * const hashed = hashSensitive('user@example.com');
 * // Use for email lookup by hash
 */
export function hashSensitive(data: string, salt?: string): string {
  const actualSalt = salt || process.env.HASH_SALT || '';
  return crypto
    .createHmac('sha256', actualSalt)
    .update(data)
    .digest('hex');
}

/**
 * Generate a secure random token
 *
 * @param length - Number of bytes (token will be 2x this in hex)
 * @returns Hex-encoded random token
 *
 * @example
 * const token = generateSecureToken(32); // 64 character hex string
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Constant-time string comparison to prevent timing attacks
 *
 * @param a - First string
 * @param b - Second string
 * @returns true if strings are equal
 *
 * @example
 * if (secureCompare(providedToken, storedToken)) {
 *   // Valid token
 * }
 */
export function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * Mask sensitive data for logging/display
 * Shows first and last few characters with asterisks in between
 *
 * @param data - The string to mask
 * @param showFirst - Number of characters to show at start (default: 2)
 * @param showLast - Number of characters to show at end (default: 2)
 * @returns Masked string
 *
 * @example
 * maskSensitive('1234567890'); // '12******90'
 * maskSensitive('john@example.com', 3, 4); // 'joh*******@com'
 */
export function maskSensitive(
  data: string,
  showFirst: number = 2,
  showLast: number = 2
): string {
  if (data.length <= showFirst + showLast) {
    return '*'.repeat(data.length);
  }

  const first = data.slice(0, showFirst);
  const last = data.slice(-showLast);
  const maskLength = data.length - showFirst - showLast;

  return `${first}${'*'.repeat(maskLength)}${last}`;
}

/**
 * Encrypt a JSON object
 *
 * @param obj - Object to encrypt
 * @returns Base64 encoded encrypted JSON
 */
export function encryptObject<T>(obj: T): string {
  return encrypt(JSON.stringify(obj));
}

/**
 * Decrypt to a JSON object
 *
 * @param encryptedData - Base64 encoded encrypted JSON
 * @returns Decrypted and parsed object
 */
export function decryptObject<T>(encryptedData: string): T {
  const json = decrypt(encryptedData);
  return JSON.parse(json) as T;
}

/**
 * Generate a key derivation for additional security
 * Use for deriving purpose-specific keys from master key
 *
 * @param purpose - Key purpose (e.g., 'kyc', 'banking')
 * @param iterations - PBKDF2 iterations (default: 100000)
 * @returns Derived key as hex string
 */
export function deriveKey(
  purpose: string,
  iterations: number = 100000
): string {
  const masterKey = process.env.ENCRYPTION_KEY;
  if (!masterKey) {
    throw new Error('ENCRYPTION_KEY environment variable is required');
  }

  return crypto
    .pbkdf2Sync(masterKey, purpose, iterations, 32, 'sha256')
    .toString('hex');
}
