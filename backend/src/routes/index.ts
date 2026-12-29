import { Router } from 'express';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { OrderController } from '../controllers/orderController';
import { ProductController } from '../controllers/productController';
import { WebhookController } from '../controllers/webhookController';

export function buildApiRouter(): Router {
  const router = Router();
  const productController = new ProductController();
  const orderController = new OrderController();
  const webhookController = new WebhookController();

  // Healthcheck com validação ativa de conectividade no PostgreSQL
  router.get('/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ok',
        database: 'connected',
        paymentProvider: env.PAYMENT_PROVIDER.toUpperCase(),
        isSimulated: env.PAYMENT_PROVIDER === 'mock',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  });

  // Produtos digitais
  router.get('/products', productController.list);
  router.get('/products/:idOrSlug', productController.getOne);

  // Pedidos e ciclo de pagamento
  router.get('/orders', orderController.list);
  router.post('/orders', orderController.create);
  router.get('/orders/:id', orderController.getById);
  router.post('/orders/:id/sync', orderController.sync);
  router.post('/orders/:id/cancel', orderController.cancel);
  router.post('/orders/:id/retry', orderController.retry);
  router.post('/orders/:id/simulate', orderController.simulate);

  // Webhooks
  router.post('/webhooks/pagsmile', webhookController.handlePagsmile);

  return router;
}
