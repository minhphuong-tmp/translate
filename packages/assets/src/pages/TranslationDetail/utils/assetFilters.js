export const isValidAsset = (asset) => {
  if (!asset.original || typeof asset.original !== 'string') return false;

  const trimmed = asset.original.trim();

  // 1. Empty or invisible HTML only, no media
  const strippedHTML = asset.original.replace(/<[^>]*>/g, '').trim();
  const hasVisibleMedia = /<img|<iframe|<video/i.test(asset.original);
  if (strippedHTML === '' && !hasVisibleMedia) return false;

  // 2. Contains only Scripts or Styles
  if (/<script\b|<style\b/i.test(asset.original)) {
    const strippedSystemCode = asset.original.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').trim();
    const nonSystemText = strippedSystemCode.replace(/<[^>]*>/g, '').trim();
    if (nonSystemText === '' && !hasVisibleMedia) return false;
  }

  // 3. Pure JS variable assignment
  if (/^\s*var\s+[a-zA-Z0-9_]+\s*=\s*['"]?[a-zA-Z0-9_]+['"]?\s*;/i.test(asset.original)) {
    return false;
  }

  // 4. Pure JSON config/array
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}') && trimmed.includes('":')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.includes('":')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    trimmed === '{}' || trimmed === '[]'
  ) {
    return false;
  }

  // 5. Strings without any letters (e.g., "0,0", "()", "123", "*")
  if (!/[\p{L}]/u.test(asset.original)) {
    return false;
  }

  // 6. Too many statistical tokens (e.g., from widgets losing HTML)
  const plainText = trimmed.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = plainText.split(' ');
  if (words.length > 10) {
     let statWords = 0;
     words.forEach(w => {
        if (/^[\d\(\)%.,-]+$/.test(w)) statWords++;
     });
     // Reject if over 40% of words are statistical/numeric tokens
     if (statWords / words.length > 0.4) return false;
  }

  // 7. System Hash / ID (e.g. wg_9f..., long text without spaces)
  if (trimmed.length > 25 && !trimmed.includes(' ') && /^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return false;
  }

  return true;
};
