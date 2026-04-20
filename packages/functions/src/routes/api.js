import Router from 'koa-router';
import * as sampleController from '@functions/controllers/sampleController';
import * as shopController from '@functions/controllers/shopController';
import * as subscriptionController from '@functions/controllers/subscriptionController';
import * as appNewsController from '@functions/controllers/appNewsController';
import * as localeController from '@functions/controllers/localeController';
import * as translateController from '@functions/controllers/translateController';
import * as syncController from '@functions/controllers/syncController';
import * as customTranslationController from '@functions/controllers/customTranslationController';
import { getApiPrefix } from '@functions/const/app';
import {
  validateCreateSubscription,
  validateUpdateSubscription
} from '@functions/middleware/subscriptionValidation';
import {
  validateAutoTranslate,
  validateSaveTranslations
} from '@functions/middleware/translationValidation';
import { validateAddLocale, validateUpdateLocale } from '@functions/middleware/localeValidation';
import {
  validateCreateCustomTranslation,
  validateUpdateCustomTranslation
} from '@functions/middleware/customTranslationValidation';


export default function apiRouter(isEmbed = false) {
  const router = new Router({ prefix: getApiPrefix(isEmbed) });

  // Translation routes
  router.get('/translations/overview', translateController.getTranslationOverview);
  router.get('/translations/detail', translateController.getTranslationDetail);
  router.put('/translations', validateSaveTranslations, translateController.saveTranslations);
  router.post('/translations/autotranslate', validateAutoTranslate, translateController.autoTranslate);
  router.get('/translation-status/:statusId', translateController.getTranslationStatus);

  router.post('/translations/sync', syncController.syncData);

  // Language management routes
  router.get('/locales', localeController.getLocales);
  router.post('/locales', validateAddLocale, localeController.addLocale);
  router.put('/locales/:id', validateUpdateLocale, localeController.updateLocale);
  router.delete('/locales/:id', localeController.deleteLocale);

  // Third-Party Translation routes
  router.get('/custom-translations', customTranslationController.getCustomTranslations);
  router.post('/custom-translations', validateCreateCustomTranslation, customTranslationController.createCustomTranslation);
  router.post('/custom-translations/autotranslate', validateAutoTranslate, customTranslationController.autoTranslateCustom);
  router.put('/custom-translations/:id', validateUpdateCustomTranslation, customTranslationController.updateCustomTranslation);
  router.delete('/custom-translations/:id', customTranslationController.deleteCustomTranslation);




  router.get('/samples', sampleController.exampleAction);
  router.get('/shops', shopController.getUserShops);
  router.get('/subscription', subscriptionController.getSubscription);
  router.get('/appNews', appNewsController.getList);
  router.get('/subscriptions', subscriptionController.getList);
  router.post('/subscriptions', validateCreateSubscription, subscriptionController.createOne);
  router.put('/subscriptions', validateUpdateSubscription, subscriptionController.updateOne);
  router.delete('/subscriptions/:id', subscriptionController.deleteOne);



  return router;
}
