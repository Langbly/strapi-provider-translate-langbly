'use strict';

/**
 * Get a service from the strapi-plugin-translate plugin.
 *
 * Available services:
 * - 'chunks': split text arrays into API-friendly chunks
 * - 'format': convert between markdown/html/jsonb formats
 *
 * @param {string} name - Service name
 * @returns {object} The service instance
 */
function getService(name) {
  return strapi.plugin('translate').service(name);
}

module.exports = { getService };
