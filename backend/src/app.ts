import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './config/logger';
import { swaggerDocument } from './config/swagger';
import { errorHandler } from './middlewares/errorHandler';
import { buildApiRouter } from './routes';

/**
 * Factory do app Express separada do listen() para permitir testes de integração
 * via Supertest sem precisar abrir porta de rede.
 */
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  // Documentação interativa OpenAPI/Swagger
  app.get('/api-docs.json', (_req, res) => {
    res.json(swaggerDocument);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // Rotas versionadas da API
  app.use('/api/v1', buildApiRouter());

  // Fallback para rotas inexistentes
  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Endpoint não encontrado.',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
