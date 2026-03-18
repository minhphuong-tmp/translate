import appRoute from '@avada/assets/src/const/app';

/**
 * Flag determining if application is running in embedded mode.
 * @type {boolean}
 */
export const isEmbeddedApp = process.env.IS_EMBEDDED_APP === 'yes' || process.env.IS_EMBEDDED_APP === true;

/**
 * Route prefix based on whether app is embedded or standalone.
 * @type {string}
 */
export const routePrefix = isEmbeddedApp ? appRoute.embed : appRoute.standalone;

/**
 * Nối tiền tố URL route tương ứng với config Embedded hay Standalone mode
 * @param {string} url - Route đích (VD: '/language')
 * @returns {string} Route đã được nối hoàn thiện (VD: '/embed/language')
 */
export const prependRoute = url => routePrefix + url;

/**
 * Loại bỏ tiền tố URL khỏi url hiện tại
 * @param {string} url - Route full đang cần parse (VD: '/embed/language')
 * @returns {string} Route gốc
 */
export const removeRoute = url => (isEmbeddedApp ? url.replace(routePrefix, '') : url);
