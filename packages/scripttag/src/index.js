import { render } from 'preact';
import LanguageSwitcher from './components/LanguageSwitcher/LanguageSwitcher';
import ApiManager from './managers/ApiManager';
import DisplayManager from './managers/DisplayManager';
import CustomTranslationManager from './managers/CustomTranslationManager';

async function init() {
  console.log('[AVADA Translate] V4 - Storefront Script Loaded');
  try {
    const currentLocale = window.AVADA_CURRENT_LOCALE || '';
    const customDictionary = window.AVADA_CUSTOM_DICTIONARY || {};

    // 1. instant custom translation
    if (currentLocale && customDictionary[currentLocale]) {
      console.log('[AVADA Translate] V4 - Custom translations instantly loaded for:', currentLocale);
      const ctManager = new CustomTranslationManager(customDictionary[currentLocale]);
      ctManager.init();
    }

    // 2. fetch locales
    const apiManager = new ApiManager();
    const localesResponse = await apiManager.getLocales();

    const locales = localesResponse?.data?.locales;

    if (!locales || locales.length === 0) {
      return;
    }

    const displayManager = new DisplayManager(locales);
    const container = displayManager.createContainer();
    displayManager.mount(container);

    render(<LanguageSwitcher locales={locales} />, container);
  } catch (err) {
    console.error(err);
  }
}

if (!window.__avadaLoaded) {
  window.__avadaLoaded = true;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}

window.avadaWidgetInit = init;
