import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    coverage: {
      provider: 'v8',
      include: [
        'src/modules/converter.js',
        'src/modules/historyManager.js',
        'src/modules/pdfExporter.js',
        'src/modules/exchangeRateProvider.js',
        'src/modules/currencySelector.js'
      ],
      thresholds: {
        statements: 90
      }
    }
  }
});
