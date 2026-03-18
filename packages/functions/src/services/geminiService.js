
/**
 * Dịch một mảng strings sang target locale bằng Google Translate (Free Public API).
 * Dùng để test tính năng thoải mái không lo API Key hay Rate Limit.
 *
 * @param {string[]} texts  - Mảng text gốc cần dịch
 * @param {string}   from   - Locale gốc, e.g. "en"
 * @param {string}   to     - Locale đích, e.g. "vi"
 * @returns {Promise<string[]>} - Mảng bản dịch, cùng thứ tự với input
 */
export async function translateBatch(texts, from = 'en', to) {
  if (!texts || texts.length === 0) return [];
  
  // Xử lý mã ngôn ngữ cho Google Translate (zh-CN -> zh-CN, no change needed usually, but some need mapping)
  let targetLang = to;
  if (to === 'zh-TW') targetLang = 'zh-TW';
  else if (to.toLowerCase() === 'zh-cn') targetLang = 'zh-CN';

  const results = [];
  
  // Dịch từng text một, Google free endpoint không hỗ trợ mảng tốt như Gemini
  for (const text of texts) {
    if (!text || !text.trim()) {
      results.push('');
      continue;
    }
    
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      
      const data = await res.json();
      // data[0] chứa các mảng con cho từng đoạn câu, [0][0] là text dịch
      const translated = data[0].map(segment => segment[0]).join('');
      results.push(translated || text);
    } catch (e) {
      console.error('[TranslationService] Translate error for text:', text, e.message);
      results.push(text); // Fallback về nguyên gốc nếu lỗi
    }
  }
  
  return results;
}
