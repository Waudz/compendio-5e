import { defineConfig } from '@playwright/test';
import quality from './playwright.quality.config';

// Matriz reduzida por padrão e mesmas barreiras de rede de #76/#77; somente novos fluxos.
export default defineConfig({ ...quality, testDir: './e2e/creator',
  projects: (process.env.E2E_FULL_MATRIX === '1' ? [320, 360, 390, 700, 701, 768, 1024, 1440] : [390, 1440]).map(width => ({ name: `qualidade-${width}`, use: { viewport: { width, height: width <= 390 ? 844 : 900 }, isMobile: width <= 700, hasTouch: width <= 700 } })),
  testMatch: '**/*.creator.ts', outputDir: 'test-results/creator',
  // No CI, o relator `github` publica o teste e o erro como anotação (visível sem baixar o log).
  reporter: [['list'], ...(process.env.CI ? [['github'] as const] : []), ['html', { open: 'never', outputFolder: 'playwright-report/creator' }]],
});
