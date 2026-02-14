'use strict';

const Bottleneck = require('bottleneck');
const fetch = require('node-fetch');
const { getService } = require('./get-service');
const { parseLocale } = require('./parse-locale');
const {
  LANGBLY_API_MAX_TEXTS,
  LANGBLY_API_ROUGH_MAX_REQUEST_SIZE,
  LANGBLY_PRIORITY_DEFAULT,
} = require('./constants');

/**
 * Langbly translation provider for strapi-plugin-translate.
 *
 * LLM-powered machine translation, Google Translate v2 API compatible.
 * 5-10x cheaper than Google Translate or DeepL.
 *
 * Configuration (in config/plugins.js):
 *
 *   translate: {
 *     enabled: true,
 *     config: {
 *       provider: 'langbly',
 *       providerOptions: {
 *         apiKey: process.env.LANGBLY_API_KEY,
 *         // Optional:
 *         // apiUrl: 'https://api.langbly.com',
 *         // localeMap: { 'zh-Hans': 'zh-CN' },
 *       },
 *     },
 *   }
 */
module.exports = {
  provider: 'langbly',
  name: 'Langbly',

  init(providerOptions = {}) {
    const apiKey = providerOptions.apiKey || process.env.LANGBLY_API_KEY;
    const apiUrl = providerOptions.apiUrl || 'https://api.langbly.com';
    const localeMap = providerOptions.localeMap || {};

    if (!apiKey) {
      throw new Error(
        'Langbly API key is required. Set it in providerOptions.apiKey or LANGBLY_API_KEY env var. ' +
        'Get a free key at https://langbly.com/signup'
      );
    }

    // Rate limiter: 200ms between requests, max 5 concurrent
    const limiter = new Bottleneck({
      minTime: 200,
      maxConcurrent: 5,
    });

    /**
     * Call the Langbly translation API.
     *
     * @param {string[]} texts - Array of texts to translate
     * @param {string} source - Source language code
     * @param {string} target - Target language code
     * @param {string} format - 'text' or 'html'
     * @returns {Promise<string[]>} Translated texts
     */
    async function callApi(texts, source, target, format) {
      const response = await fetch(`${apiUrl}/language/translate/v2`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
          'User-Agent': 'strapi-provider-translate-langbly/1.0.0',
        },
        body: JSON.stringify({
          q: texts,
          source,
          target,
          format: format === 'plain' ? 'text' : 'html',
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        if (response.status === 401) {
          throw new Error('Invalid Langbly API key. Check your key at langbly.com.');
        }
        if (response.status === 429) {
          throw new Error('Langbly rate limit reached. Upgrade your plan at langbly.com/pricing.');
        }
        throw new Error(`Langbly API error (${response.status}): ${body}`);
      }

      const data = await response.json();

      if (!data?.data?.translations) {
        throw new Error('Unexpected Langbly API response format.');
      }

      return data.data.translations.map((t) => t.translatedText);
    }

    return {
      /**
       * Translate text content.
       *
       * @param {object} args
       * @param {string|string[]} args.text - Text(s) to translate
       * @param {string} args.sourceLocale - Source locale code
       * @param {string} args.targetLocale - Target locale code
       * @param {number} [args.priority] - Translation priority (Bottleneck)
       * @param {string} [args.format] - 'plain', 'markdown', 'html', or 'jsonb'
       * @returns {Promise<string|string[]>} Translated text(s)
       */
      async translate({ text, sourceLocale, targetLocale, priority, format }) {
        if (!text) return [];
        if (!sourceLocale || !targetLocale) {
          throw new Error('source and target locale must be defined');
        }

        const chunksService = getService('chunks');
        const formatService = getService('format');

        // Map Strapi locale codes to Langbly-compatible codes
        const source = parseLocale(sourceLocale, localeMap);
        const target = parseLocale(targetLocale, localeMap);

        // Handle format conversions
        let input = text;
        const originalFormat = format;

        // Convert jsonb (Strapi blocks) to HTML for translation
        if (format === 'jsonb') {
          input = await formatService.blockToHtml(input);
          format = 'html';
        }

        // Convert markdown to HTML for translation
        if (format === 'markdown') {
          input = formatService.markdownToHtml(input);
          format = 'html';
        }

        // Ensure we have an array
        const textArray = Array.isArray(input) ? input : [input];
        const isSingle = !Array.isArray(text);

        // Split into API-friendly chunks
        const { chunks, reduceFunction } = chunksService.split(textArray, {
          maxLength: LANGBLY_API_MAX_TEXTS,
          maxByteSize: LANGBLY_API_ROUGH_MAX_REQUEST_SIZE,
        });

        // Translate each chunk with rate limiting
        const translatedChunks = await Promise.all(
          chunks.map((chunk) =>
            limiter.schedule(
              { priority: priority ?? LANGBLY_PRIORITY_DEFAULT },
              () => callApi(chunk, source, target, format || 'plain')
            )
          )
        );

        // Merge chunks back together
        let result = reduceFunction(translatedChunks);

        // Convert back from HTML if original format was different
        if (originalFormat === 'jsonb') {
          result = await formatService.htmlToBlock(result);
        } else if (originalFormat === 'markdown') {
          result = formatService.htmlToMarkdown(result);
        }

        // Return single string if input was single
        return isSingle && Array.isArray(result) ? result[0] : result;
      },

      /**
       * Get usage information (optional).
       * Returns undefined since Langbly usage is tracked in the dashboard.
       */
      async usage() {
        return undefined;
      },
    };
  },
};
