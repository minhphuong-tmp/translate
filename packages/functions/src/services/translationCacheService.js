const translationCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Temporarily cache newly saved translations in memory so that subsequent fetches
 * can override stale Shopify CDN responses.
 * 
 * @param {string} shopDomain 
 * @param {string} locale 
 * @param {string} resourceId 
 * @param {string} key 
 * @param {string} value 
 */
export function setCachedTranslation(shopDomain, locale, resourceId, key, value) {
  const cacheKey = `${shopDomain}_${locale}_${resourceId}_${key}`;
  console.log(`[TranslationCache] SET key="${cacheKey}" value="${value?.slice?.(0, 40)}"`);
  translationCache.set(cacheKey, {
    value,
    timestamp: Date.now()
  });
  console.log(`[TranslationCache] Cache size after SET: ${translationCache.size}`);
}

/**
 * Retrieve a cached translation overlay string if it exists and hasn't expired.
 * Returns null if no valid cache exists.
 * 
 * @param {string} shopDomain 
 * @param {string} locale 
 * @param {string} resourceId 
 * @param {string} key 
 * @returns {string|null}
 */
export function getCachedTranslation(shopDomain, locale, resourceId, key) {
  const cacheKey = `${shopDomain}_${locale}_${resourceId}_${key}`;
  const entry = translationCache.get(cacheKey);
  
  if (!entry) return null;
  
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    translationCache.delete(cacheKey); // Prune expired entry on read
    return null;
  }
  
  console.log(`[TranslationCache] HIT key="${cacheKey}" value="${entry.value?.slice?.(0, 40)}"`);
  return entry.value;
}
