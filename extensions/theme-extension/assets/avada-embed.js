(function() {
  console.log('[AVADA Translate] avada-embed.js loaded via schema javascript key ✅');

  // UPDATE this URL to match the tunnel URL shown in terminal (shopify app dev output)
  // Find it in the terminal: look for "https://xxxx.trycloudflare.com"
  const BASE_URL = 'https://shown-cells-saves-championships.trycloudflare.com/scripttag';

  console.log('[AVADA Translate] Loading storefront from: ' + BASE_URL);

  const scriptElement = document.createElement('script');
  scriptElement.type = 'text/javascript';
  scriptElement.async = true;
  scriptElement.src = BASE_URL + `/avada-storefront.min.js?v=${new Date().getTime()}`;
  scriptElement.onload = () => console.log('[AVADA Translate] avada-storefront.min.js loaded ✅');
  scriptElement.onerror = () => console.error('[AVADA Translate] ❌ Failed to load from: ' + scriptElement.src + ' — Update BASE_URL to current tunnel URL');

  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript && firstScript.parentNode) {
    firstScript.parentNode.insertBefore(scriptElement, firstScript);
  } else {
    document.head.appendChild(scriptElement);
  }
})();
