'use strict';

/**
 * Maximum number of text segments per API request.
 * Langbly supports up to 50, we use 20 for safety with rate limiting.
 */
const LANGBLY_API_MAX_TEXTS = 20;

/**
 * Approximate maximum request size in bytes (10KB).
 */
const LANGBLY_API_ROUGH_MAX_REQUEST_SIZE = 10000;

/**
 * Default priority for Bottleneck scheduler (5 = normal).
 */
const LANGBLY_PRIORITY_DEFAULT = 5;

module.exports = {
  LANGBLY_API_MAX_TEXTS,
  LANGBLY_API_ROUGH_MAX_REQUEST_SIZE,
  LANGBLY_PRIORITY_DEFAULT,
};
