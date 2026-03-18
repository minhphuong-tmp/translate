import {Firestore} from '@google-cloud/firestore';

let firestore = null;
let collectionRef = null;

function getCollection() {
  if (!firestore) {
    firestore = new Firestore();
    collectionRef = firestore.collection('translationLocales');
  }
  return collectionRef;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildDocId(shopId, locale) {
  return `${shopId}__${locale}`;
}

/**
 * Map key for a translation entry stored inside the document map.
 * MUST match the docId construction in homeController.js getNodeTranslation().
 *
 * Encoding rules (applied in both places):
 *  - Forward slashes  →  _  (Firestore field, path separator)
 *  - Dots             →  _DOT_  (Firestore interprets dots as nested field paths)
 */
function buildKey(resourceId, key) {
  const safeRes = String(resourceId).replace(/\//g, '_');
  const safeKey = String(key).replace(/\//g, '_').replace(/\./g, '_DOT_');
  return `${safeRes}__${safeKey}`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch user-saved translations for a given shop+locale into a Map.
 *
 * Map key: the full docId used by getNodeTranslation() in homeController.js
 *           format: shopId__locale__safeRes__safeKey
 * Map value: { value: string, updatedAt: string }
 *
 * Returns empty Map on first use (Firestore doc doesn't exist yet).
 * Single .get() call — fast regardless of number of entries.
 */
export async function getTranslationsForLocale(shopId, locale) {
  const map = new Map();
  if (!shopId || !locale) return map;
  try {
    const doc = await getCollection().doc(buildDocId(shopId, locale)).get();
    if (!doc.exists) return map; // no user saves yet for this locale
    const {translations = {}} = doc.data();
    for (const [mapKey, entry] of Object.entries(translations)) {
      // Reconstruct the full docId that getNodeTranslation uses
      map.set(`${shopId}__${locale}__${mapKey}`, {value: entry.value, updatedAt: entry.updatedAt});
    }
    console.log(`[TranslationRepo] getTranslationsForLocale locale=${locale} count=${map.size}`);
  } catch (e) {
    console.error('[TranslationRepo] getTranslationsForLocale error:', e.message);
    // Fail gracefully — return empty map so page still loads
  }
  return map;
}

/**
 * Persist a single user-saved translation to Firestore.
 * Called immediately after a successful translationsRegister mutation.
 *
 * Uses update() with dot-notation path to update ONLY the specific nested field.
 * This preserves all previously saved keys — set({merge:true}) would overwrite
 * the entire `translations` map, losing other keys.
 * Falls back to set() when the document doesn't exist yet (first save).
 */
export async function upsertTranslation(shopId, locale, resourceId, key, value) {
  if (!shopId || !locale || !resourceId || !key) return;
  try {
    const docId = buildDocId(shopId, locale);
    const mapKey = buildKey(resourceId, key);
    const entry = {value, updatedAt: new Date().toISOString()};
    const docRef = getCollection().doc(docId);

    try {
      // update() modifies ONLY this one nested field — safe for concurrent saves
      await docRef.update({[`translations.${mapKey}`]: entry});
    } catch (innerErr) {
      // GRPC code 5 = NOT_FOUND: document doesn't exist yet — create it
      if (innerErr.code === 5) {
        await docRef.set({shopId, locale, translations: {[mapKey]: entry}});
      } else {
        throw innerErr;
      }
    }
    console.log(`[TranslationRepo] upsert locale=${locale} key=${key} value="${String(value).slice(0, 60)}"`);
  } catch (e) {
    console.error('[TranslationRepo] upsertTranslation error:', e.message);
  }
}
