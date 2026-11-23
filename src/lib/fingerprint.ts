import crypto from 'crypto';
import { NormalizedOpportunity } from '../domain/models';

/**
 * Utility for generating stable identifiers and content fingerprints
 * to prevent duplicate job ingestion across email digests, webhooks, and manual entry.
 */

/**
 * Extracts an Upwork ciphertext identifier (~01...) from text, URL, or platformId.
 */
export function extractUpworkJobId(input?: string): string | null {
  if (!input) return null;
  const match = input.match(/~[0-9a-zA-Z]{8,32}/);
  return match ? match[0] : null;
}

/**
 * Normalizes an opportunity URL by stripping query parameters and tracking hashes.
 */
export function normalizeJobUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    // Keep pathname, strip query params and hash
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    // If not a valid full URL, strip after '?' or '#'
    return url.split(/[?#]/)[0].trim();
  }
}

/**
 * Generates a stable SHA-256 fingerprint for opportunity deduplication.
 * Order of precedence:
 * 1. Platform-specific ID (e.g., Upwork ~01...)
 * 2. Canonical job URL (with query params stripped)
 * 3. Normalized Title + Description content hash
 */
export function generateOpportunityFingerprint(job: Partial<NormalizedOpportunity>): {
  fingerprint: string;
  source: 'PLATFORM_ID' | 'NORMALIZED_URL' | 'CONTENT_HASH';
} {
  // 1. Explicit Platform ID (e.g. ~01abc...)
  const upworkId = extractUpworkJobId(job.platformId) || extractUpworkJobId(job.sourceUrl);
  if (upworkId) {
    const platform = (job.platform || 'UPWORK').toString().toUpperCase();
    return {
      fingerprint: `${platform.toLowerCase()}-${upworkId}`,
      source: 'PLATFORM_ID',
    };
  }

  // 2. Normalized Source URL
  const normUrl = normalizeJobUrl(job.sourceUrl);
  if (normUrl && normUrl.length > 10) {
    const hash = crypto.createHash('sha256').update(normUrl.toLowerCase()).digest('hex').slice(0, 16);
    return {
      fingerprint: `url-${hash}`,
      source: 'NORMALIZED_URL',
    };
  }

  // 3. Content Fingerprint (Title + Description)
  const normTitle = (job.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normDesc = (job.description || '').toLowerCase().replace(/\s+/g, ' ').slice(0, 800).trim();
  const combined = `${normTitle}:::${normDesc}`;

  const hash = crypto.createHash('sha256').update(combined).digest('hex').slice(0, 20);
  const platform = (job.platform || 'MANUAL').toString().toLowerCase();

  return {
    fingerprint: `fp-${platform}-${hash}`,
    source: 'CONTENT_HASH',
  };
}
