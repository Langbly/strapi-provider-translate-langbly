'use strict';

/**
 * Default locale mappings from Strapi locale codes to ISO 639-1.
 * Strapi uses IETF BCP 47 codes (e.g., 'en-US', 'zh-Hans').
 * Langbly uses ISO 639-1 two-letter codes (same as Google Translate).
 */
const DEFAULT_LOCALE_MAP = {
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
  'pt-BR': 'pt',
  'pt-PT': 'pt',
  'nb-NO': 'no',
  'nn-NO': 'no',
};

/**
 * Parse a Strapi locale code to a Langbly-compatible ISO 639-1 code.
 *
 * @param {string} locale - Strapi locale code (e.g., 'en', 'nl', 'zh-Hans')
 * @param {object} customMap - Custom locale mappings from provider options
 * @returns {string} ISO 639-1 language code
 */
function parseLocale(locale, customMap = {}) {
  // Check custom map first, then default map
  if (customMap[locale]) return customMap[locale];
  if (DEFAULT_LOCALE_MAP[locale]) return DEFAULT_LOCALE_MAP[locale];

  // Extract the base language code (first 2 characters)
  // e.g., 'en-US' -> 'en', 'fr-FR' -> 'fr'
  const base = locale.split('-')[0].toLowerCase();
  return base;
}

module.exports = { parseLocale };
