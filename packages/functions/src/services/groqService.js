
const MAX_RETRIES = 3;

/**
 * Builds the translation prompt for the Groq LLM.
 * @param {string[]} texts - Array of strings to translate
 * @param {string} sourceLocale - Source locale code
 * @param {string} targetLocale - Target locale code
 * @returns {string}
 */
function buildPrompt(texts, sourceLocale, targetLocale) {
  return `You are a native expert translator.

Translate the following JSON array of strings from '${sourceLocale}' to '${targetLocale}'.

Rules:
- Output MUST be in '${targetLocale}'. Do NOT output English unless the target is 'en'.
- Preserve the exact same array length and order.
- Do not translate Liquid tags ({{ variable }}, {% tag %}) or HTML attributes.
- Do not add explanations, markdown, or any text outside the JSON.

Return ONLY this JSON format:
{
  "translations": [
    "<item 1 translated into ${targetLocale}>",
    "<item 2 translated into ${targetLocale}>",
    "<item N translated into ${targetLocale}>"
  ]
}

Input:
${JSON.stringify(texts)}`;
}

/**
 * Calls the Groq API to translate an array of strings with retry + backoff logic.
 * @param {string[]} texts - Array of strings to translate
 * @param {string} sourceLocale - Source locale code (default: 'en')
 * @param {string} targetLocaleCode - Target locale code
 * @returns {Promise<string[]>} Translated strings (falls back to originals after max retries)
 */
export async function callGroqApi(texts, sourceLocale = 'en', targetLocaleCode) {
  if (!texts || texts.length === 0) return [];

  const targetLocale = targetLocaleCode.toLowerCase() === 'zh-cn' ? 'zh-CN' : targetLocaleCode;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: buildPrompt(texts, sourceLocale, targetLocale) }],
          temperature: 0.1,
          response_format: { type: 'json_object' }
        })
      });

      clearTimeout(timeoutId);

      // Check HTTP status before attempting to parse body
      if (!res.ok) {
        const isRetryable = res.status === 429 || res.status >= 500;
        if (isRetryable && attempt < MAX_RETRIES) {
          const delayMs = Math.pow(2, attempt) * 1000;
          console.warn(`[Groq] Attempt ${attempt} failed (HTTP ${res.status}), retrying in ${delayMs}ms`);
          await new Promise(r => setTimeout(r, delayMs));
          continue;
        }
        throw new Error(`Groq API error: HTTP ${res.status}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) throw new Error('Groq returned empty content');

      const parsed = JSON.parse(content);

      if (!Array.isArray(parsed.translations) || parsed.translations.length !== texts.length) {
        throw new Error(
          `Groq response length mismatch: expected ${texts.length}, got ${parsed.translations?.length}`
        );
      }

      return parsed.translations;
    } catch (e) {
      clearTimeout(timeoutId);
      if (attempt === MAX_RETRIES) {
        console.error(`[Groq] Failed after ${MAX_RETRIES} attempts:`, e.message);
        return texts; // Fallback to original text after all retries exhausted
      }
      console.warn(`[Groq] Attempt ${attempt} error: ${e.message}`);
    }
  }

  return texts;
}

/**
 * Translates an array of { id, text } items using the Groq API.
 * Items with empty text are skipped and returned with an empty translation.
 * @param {{ id: string, text: string }[]} items
 * @param {string} sourceLocale
 * @param {string} locale
 * @returns {Promise<{ id: string, translation: string }[]>}
 */
export async function translateItems(items, sourceLocale, locale) {
  const itemsTranslate = items.filter(item => item.text && item.text.trim());
  const emptyItemIds = items.filter(item => !item.text || !item.text.trim()).map(item => item.id);

  const translatedTexts = await callGroqApi(
    itemsTranslate.map(item => item.text),
    sourceLocale,
    locale
  );

  const results = itemsTranslate.map((item, index) => ({
    id: item.id,
    translation: translatedTexts[index] || ''
  }));

  emptyItemIds.forEach(id => results.push({ id, translation: '' }));
  return results;
}
