import Router from 'koa-router';
import * as sampleController from '@functions/controllers/sampleController';
import * as shopController from '@functions/controllers/shopController';
import * as subscriptionController from '@functions/controllers/subscriptionController';
import * as appNewsController from '@functions/controllers/appNewsController';
import * as homeController from '@functions/controllers/homeController';
import * as languageController from '@functions/controllers/languageController';
import * as testController from '@functions/controllers/testController';
import * as aiController from '@functions/controllers/aiController';
import {getApiPrefix} from '@functions/const/app';
import {
  validateCreateSubscription,
  validateUpdateSubscription
} from '@functions/middleware/subscriptionValidation';

export default function apiRouter(isEmbed = false) {
  const router = new Router({prefix: getApiPrefix(isEmbed)});

  router.get('/samples', sampleController.exampleAction);
  router.get('/shops', shopController.getUserShops);
  router.get('/home-overview', homeController.getHomeOverview);
  router.get('/translation-debug', homeController.getTranslationDebug);
  router.get('/translation-overview', homeController.getTranslationOverview);
  router.get('/theme-keys-debug', homeController.getThemeKeysSample);
  router.post('/translations', homeController.saveTranslations);
  router.post('/auto-translate', aiController.autoTranslate);

  router.get('/test-mutation', testController.testSaveTranslation);

  // Language management routes
  router.get('/locales', languageController.getLocales);
  router.post('/locales/enable', languageController.enableLocale);
  router.put('/locales/update', languageController.updateLocale);
  router.delete('/locales/:locale', languageController.disableLocale);
  router.get('/subscription', subscriptionController.getSubscription);
  router.get('/appNews', appNewsController.getList);

  router.get('/subscriptions', subscriptionController.getList);
  router.post('/subscriptions', validateCreateSubscription, subscriptionController.createOne);
  router.put('/subscriptions', validateUpdateSubscription, subscriptionController.updateOne);
  router.delete('/subscriptions/:id', subscriptionController.deleteOne);

  return router;
}
