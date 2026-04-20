(function () {
  // In dev mode, start-dev.ps1 uses the Legacy ScriptTag API to auto-inject the dev bundle.
  // This file is used in production. Replace BASE_URL with your production CDN when deploying.
  const BASE_URL = 'https://journalism-branches-super-nations.trycloudflare.com/scripttag';

  console.log('[AVADA Translate] V4 - Storefront Loader Initiated');

  var scriptElement = document.createElement('script');
  scriptElement.type = 'text/javascript';
  scriptElement.async = true;
  scriptElement.src = BASE_URL + '/avada-storefront.min.js?v=' + new Date().getTime();

  var firstScript = document.getElementsByTagName('script')[0];
  if (firstScript && firstScript.parentNode) {
    firstScript.parentNode.insertBefore(scriptElement, firstScript);
  } else {
    document.head.appendChild(scriptElement);
  }
})();
