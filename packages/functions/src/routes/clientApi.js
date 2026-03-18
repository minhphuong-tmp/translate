import Router from 'koa-router';
import * as clientApiController from '../controllers/clientApi/clientApiController';

const router = new Router({
  prefix: '/clientApi'
});

// Add your client API routes here
router.get('/locales', clientApiController.getLocales);
router.get('/health', clientApiController.health);

export default router;
