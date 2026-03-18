/**
 * Scripttag Entry Point
 *
 * This script is loaded on the storefront via Shopify ScriptTag.
 * It initializes and renders Preact components into the storefront.
 *
 * Build: yarn build (in packages/scripttag)
 * Output: static/scripttag/avada-storefront.min.js
 */

import {render} from 'preact';
import LanguageSwitcher from './components/LanguageSwitcher/LanguageSwitcher';
import ApiManager from './managers/ApiManager';
import {insertAfter, findTargetElement} from './helpers/dom';

/**
 * Initialize the widget
 */
async function init() {
  try {
    // 1. Get locales from API
    const apiManager = new ApiManager();
    const localesResponse = await apiManager.getLocales();

    // Skip if no locales
    const locales = localesResponse?.data?.locales;
    if (!locales || locales.length === 0) {
      console.log('[Avada] No published locales found');
      return;
    }

    // 2. Create container element
    const container = createContainer();

    // 3. Insert container into DOM
    document.body.appendChild(container);

    // 4. Render Preact component
    render(<LanguageSwitcher locales={locales} />, container);

    console.log('[Avada] Language Switcher initialized with ' + locales.length + ' locales');
  } catch (error) {
    console.error('[Avada] Failed to initialize widget:', error);
  }
}

/**
 * Create the widget container element
 */
function createContainer() {
  const container = document.createElement('div');
  container.id = 'avada-widget';
  container.className = 'avada-widget-container';
  return container;
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Export for manual re-initialization (e.g., after AJAX navigation)
window.avadaWidgetInit = init;
