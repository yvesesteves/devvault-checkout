import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // Executa arquivos em sequência para evitar disputa de estado no banco de testes
    fileParallelism: false,
    testTimeout: 15000,
  },
});
