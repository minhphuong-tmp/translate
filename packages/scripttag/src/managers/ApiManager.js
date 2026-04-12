import {makeRequest} from '../helpers/api';

export default class ApiManager {
  constructor() {
    // In dev mode, the Legacy ScriptTag injects the bundle. 
    // The Theme Extension liquid block sets window.AVADA_SHOP_DOMAIN as a toggle switch.
    this.shopDomain = window.AVADA_SHOP_DOMAIN || window.Shopify?.shop || '';
    
    // In dev mode, the watcher rebundles the app with the new process.env.API_URL.
    this.apiUrl = process.env.API_URL || '';
  }

  async getWidgetData() {
    if (window.__avadaWidgetData) return window.__avadaWidgetData;
    if (!this.shopDomain) return null;
    try {
      const url = `${this.apiUrl}/clientApi/widget?shopifyDomain=${this.shopDomain}`;
      return await makeRequest(url);
    } catch (_) {
      return null;
    }
  }

  async getLocales() {
    if (!this.shopDomain) return null;
    try {
      const url = `${this.apiUrl}/clientApi/locales?shopifyDomain=${this.shopDomain}`;
      return await makeRequest(url);
    } catch (_) {
      return null;
    }
  }

  async getCustomTranslations(locale) {
    if (!this.shopDomain || !locale) return null;
    try {
      const url = `${this.apiUrl}/clientApi/custom-translations?shopifyDomain=${this.shopDomain}&locale=${locale}`;
      return await makeRequest(url);
    } catch (_) {
      return null;
    }
  }

  async trackEvent(eventType, eventData = {}) {
    if (!this.apiUrl) return;
    try {
      await makeRequest(
        `${this.apiUrl}/clientApi/track`,
        'POST',
        { shopDomain: this.shopDomain, eventType, ...eventData },
        { contentType: 'application/json' }
      );
    } catch (_) {}
  }
}
