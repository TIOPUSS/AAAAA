/**
 * Secret Vault Service - Handles encryption/decryption of API keys
 * Uses AES-GCM encryption with SESSION_SECRET as the key
 */

import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const secret = process.env.SESSION_SECRET || process.env.REPL_ID || 'default-secret-key-for-dev';
  return crypto.scryptSync(secret, 'salt', 32);
}

/**
 * Encrypt a plaintext string using AES-256-GCM
 * Returns a base64-encoded string containing: salt + iv + authTag + ciphertext
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) return '';
  
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  
  const authTag = cipher.getAuthTag();
  
  const combined = Buffer.concat([
    salt,
    iv,
    authTag,
    Buffer.from(encrypted, 'base64')
  ]);
  
  return combined.toString('base64');
}

/**
 * Decrypt a ciphertext string that was encrypted using the encrypt function
 * Expects a base64-encoded string containing: salt + iv + authTag + ciphertext
 */
export function decrypt(ciphertext: string): string {
  if (!ciphertext) return '';
  
  try {
    const key = getEncryptionKey();
    const combined = Buffer.from(ciphertext, 'base64');
    
    const salt = combined.subarray(0, SALT_LENGTH);
    const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const authTag = combined.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
    const encrypted = combined.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    
    return decrypted.toString('utf8');
  } catch (error) {
    console.error('Failed to decrypt secret:', error);
    throw new Error('Failed to decrypt API key');
  }
}

/**
 * Mask an API key for display (shows only first 4 and last 4 characters)
 */
export function maskApiKey(apiKey: string): string {
  if (!apiKey || apiKey.length < 12) return '****';
  return `${apiKey.substring(0, 4)}${'*'.repeat(Math.min(apiKey.length - 8, 20))}${apiKey.substring(apiKey.length - 4)}`;
}

/**
 * Check if a value looks like an encrypted string
 */
export function isEncrypted(value: string): boolean {
  if (!value) return false;
  try {
    const decoded = Buffer.from(value, 'base64');
    return decoded.length >= SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH + 1;
  } catch {
    return false;
  }
}

/**
 * Decrypt Senior integration credentials from encrypted storage
 * Returns new object with decrypted values (does not mutate original)
 */
export function decryptSeniorCredentials(settings: { apiUrl: string; apiKey: string }): { apiUrl: string; apiKey: string } {
  let apiUrl = settings.apiUrl;
  let apiKey = settings.apiKey;
  try {
    if (isEncrypted(apiUrl)) apiUrl = decrypt(apiUrl);
    if (isEncrypted(apiKey)) apiKey = decrypt(apiKey);
  } catch (e) {
    console.error("Failed to decrypt Senior integration credentials:", e);
  }
  return { apiUrl, apiKey };
}
