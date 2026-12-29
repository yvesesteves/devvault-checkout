import 'dotenv/config';
import { z } from 'zod';

/**
 * Validação fail-fast das variáveis de ambiente na inicialização.
 * Garante que a aplicação não suba em estado inconsistente caso faltem credenciais.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),

    PAYMENT_PROVIDER: z.enum(['mock', 'pagsmile']).default('mock'),
    APP_BASE_URL: z.string().url().default('http://localhost:3001'),
    FRONTEND_BASE_URL: z.string().url().default('http://localhost:5173'),

    PAGSMILE_BASE_URL: z.string().url().default('https://gateway-test.pagsmile.com'),
    PAGSMILE_APP_ID: z.string().optional().default(''),
    PAGSMILE_SECURITY_KEY: z.string().optional().default(''),
    PAGSMILE_WEBHOOK_SECRET: z.string().min(1).default('dev_webhook_secret_change_me'),
  })
  .superRefine((data, ctx) => {
    // Exige chaves da Pagsmile apenas quando o provedor real estiver ativo
    if (data.PAYMENT_PROVIDER === 'pagsmile') {
      if (!data.PAGSMILE_APP_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['PAGSMILE_APP_ID'],
          message: 'PAGSMILE_APP_ID é obrigatório quando PAYMENT_PROVIDER=pagsmile',
        });
      }
      if (!data.PAGSMILE_SECURITY_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['PAGSMILE_SECURITY_KEY'],
          message: 'PAGSMILE_SECURITY_KEY é obrigatória quando PAYMENT_PROVIDER=pagsmile',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Erro nas variáveis de ambiente:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
