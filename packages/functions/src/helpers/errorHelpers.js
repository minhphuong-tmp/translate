/**
 * HTTP/error serialization helpers.
 * Shared across all controllers.
 */

/**
 * Safely extract serializable fields from a caught error.
 * Handles `got` RequestError whose response.body may be a Buffer/Stream.
 *
 * @param {Error} e
 * @returns {object|null}
 */
export function safeSerializeError(e) {
  if (!e.response) return e.errors || null;
  let safeBody = null;
  try {
    const rawBody = e.response.body;
    if (typeof rawBody === 'string') {
      safeBody = rawBody;
    } else if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
      safeBody = JSON.parse(JSON.stringify(rawBody));
    } else if (Buffer.isBuffer(rawBody)) {
      safeBody = rawBody.toString('utf8');
    }
  } catch (_) {
    safeBody = '[unserializable body]';
  }
  return {
    statusCode: e.response.statusCode,
    statusMessage: e.response.statusMessage,
    body: safeBody
  };
}
