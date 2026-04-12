import Router from 'koa-router';
import * as webhookController from '../controllers/webhook/webhookController';
import verifyWebhook from '../middleware/webhookKoaMiddleware';

const router = new Router({
  prefix: '/webhook'
});

router.use(verifyWebhook);

router.post('/app/uninstalled', webhookController.appUninstalled);
router.post('/bulk-operations/finish', webhookController.bulkOperationsFinish);

export default router;
