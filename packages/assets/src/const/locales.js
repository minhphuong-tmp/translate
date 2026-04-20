/**
 * Shared locale data used across Locale and Home pages.
 * Single source of truth — import from here, don't duplicate.
 */

/** All supported target locales a merchant can add to their store. */
export const AVAILABLE_LOCALES = [
  {value: 'zh-CN', label: '🇨🇳 Chinese (Simplified)'},
  {value: 'zh-TW', label: '🇹🇼 Chinese (Traditional)'},
  {value: 'ja', label: '🇯🇵 Japanese'},
  {value: 'ko', label: '🇰🇷 Korean'},
  {value: 'fr', label: '🇫🇷 French'},
  {value: 'de', label: '🇩🇪 German'},
  {value: 'es', label: '🇪🇸 Spanish'},
  {value: 'it', label: '🇮🇹 Italian'},
  {value: 'pt-BR', label: '🇧🇷 Portuguese (Brazil)'},
  {value: 'pt-PT', label: '🇵🇹 Portuguese (Portugal)'},
  {value: 'ru', label: '🇷🇺 Russian'},
  {value: 'ar', label: '🇸🇦 Arabic'},
  {value: 'vi', label: '🇻🇳 Vietnamese'},
  {value: 'th', label: '🇹🇭 Thai'},
  {value: 'id', label: '🇮🇩 Indonesian'},
  {value: 'nl', label: '🇳🇱 Dutch'},
  {value: 'pl', label: '🇵🇱 Polish'},
  {value: 'sv', label: '🇸🇪 Swedish'},
  {value: 'da', label: '🇩🇰 Danish'},
  {value: 'fi', label: '🇫🇮 Finnish'},
  {value: 'nb', label: '🇳🇴 Norwegian'},
  {value: 'cs', label: '🇨🇿 Czech'},
  {value: 'tr', label: '🇹🇷 Turkish'},
  {value: 'hu', label: '🇭🇺 Hungarian'},
  {value: 'ro', label: '🇷🇴 Romanian'},
  {value: 'uk', label: '🇺🇦 Ukrainian'},
  {value: 'he', label: '🇮🇱 Hebrew'},
  {value: 'el', label: '🇬🇷 Greek'}
];

/** Map a BCP-47 locale string to its flag emoji. Returns 🌐 as fallback. */
export function getLocaleFlag(locale) {
  const map = {
    en: '🇺🇸',
    'zh-CN': '🇨🇳',
    'zh-TW': '🇹🇼',
    ja: '🇯🇵',
    ko: '🇰🇷',
    fr: '🇫🇷',
    de: '🇩🇪',
    es: '🇪🇸',
    it: '🇮🇹',
    pt: '🇵🇹',
    'pt-BR': '🇧🇷',
    'pt-PT': '🇵🇹',
    ru: '🇷🇺',
    ar: '🇸🇦',
    vi: '🇻🇳',
    th: '🇹🇭',
    id: '🇮🇩',
    nl: '🇳🇱',
    pl: '🇵🇱',
    sv: '🇸🇪',
    da: '🇩🇰',
    fi: '🇫🇮',
    nb: '🇳🇴',
    cs: '🇨🇿',
    tr: '🇹🇷',
    hu: '🇭🇺',
    ro: '🇷🇴',
    uk: '🇺🇦',
    he: '🇮🇱',
    el: '🇬🇷'
  };
  return map[locale] || '🌐';
}

/** Map a BCP-47 locale string to a 2-letter ISO country code for flagcdn.com images. */
export function getLocaleCountryCode(locale) {
  const map = {
    en: 'us',
    'zh-CN': 'cn',
    'zh-TW': 'tw',
    ja: 'jp',
    ko: 'kr',
    fr: 'fr',
    de: 'de',
    es: 'es',
    it: 'it',
    pt: 'pt',
    'pt-BR': 'br',
    'pt-PT': 'pt',
    ru: 'ru',
    ar: 'sa',
    vi: 'vn',
    th: 'th',
    id: 'id',
    nl: 'nl',
    pl: 'pl',
    sv: 'se',
    da: 'dk',
    fi: 'fi',
    nb: 'no',
    cs: 'cz',
    tr: 'tr',
    hu: 'hu',
    ro: 'ro',
    uk: 'ua',
    he: 'il',
    el: 'gr'
  };
  return map[locale] || null;
}

const languageDisplayNames = typeof Intl !== 'undefined'
  ? new Intl.DisplayNames(['en'], { type: 'language' })
  : null;

const regionDisplayNames = typeof Intl !== 'undefined'
  ? new Intl.DisplayNames(['en'], { type: 'region' })
  : null;

/**
 * Returns a user-friendly full locale name.
 * Falls back to Shopify-provided name or locale code.
 */
export function getLocaleDisplayName(locale, fallbackName = '') {
  if (fallbackName && fallbackName !== locale) {
    return fallbackName;
  }

  if (!locale || !languageDisplayNames) {
    return fallbackName || locale || '';
  }

  const normalized = String(locale).replace('_', '-');
  const [languageCode, regionCode] = normalized.split('-');

  const languageName = languageDisplayNames.of(languageCode);
  if (!languageName) {
    return fallbackName || locale;
  }

  if (!regionCode || !regionDisplayNames) {
    return languageName;
  }

  const regionName = regionDisplayNames.of(regionCode.toUpperCase());
  if (!regionName) {
    return languageName;
  }

  return `${languageName} (${regionName})`;
}
