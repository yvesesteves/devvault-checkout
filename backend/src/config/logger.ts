import pino from 'pino';
import { env } from './env';

/**
 * Logger estruturado em JSON com sanitização automática de dados sensíveis
 * para evitar vazamento de tokens e segredos de webhook nos logs.
 */
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: {
    paths: ['req.headers.authorization', 'req.headers["x-webhook-secret"]', '*.securityKey'],
    censor: '[REDACTED]',
  },
});
