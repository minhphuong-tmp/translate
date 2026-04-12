import Router from 'koa-router';
import * as clientApiController from '../controllers/clientApi/clientApiController';
import * as customTranslationClientController from '../controllers/clientApi/customTranslationClientController';

const router = new Router({
  prefix: '/clientApi'
});

// Add your client API routes here
router.get('/locales', clientApiController.getLocales);
router.get('/health', clientApiController.health);

router.get('/custom-translations', customTranslationClientController.getDictionary);

export default router;
