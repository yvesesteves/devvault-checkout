import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      env: env.NODE_ENV,
      paymentProvider: env.PAYMENT_PROVIDER,
      docsUrl: `${env.APP_BASE_URL}/api-docs`,
    },
    'DevVault Backend iniciado com sucesso'
  );
});

// Graceful shutdown garante fechamento limpo do servidor HTTP e das conexões do Prisma
async function shutdown(signal: string) {
  logger.info({ signal }, 'Encerrando servidor...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
