import { defineConfig } from '@playwright/test';

import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const ejecutableNavegador = process.env.RUTA_NAVEGADOR_E2E;

export default defineConfig({
  testDir: './pruebas-extremo-a-extremo',
  outputDir: resolve(tmpdir(), 'ferreteria-playwright'),
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    ...(ejecutableNavegador ? { launchOptions: { executablePath: ejecutableNavegador } } : {}),
  },
  webServer: {
    command: 'npm run desarrollo --workspace=@ferreteria/interfaz',
    env: { VITE_API_ORIGEN: 'http://127.0.0.1:3001' },
    cwd: '../..',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
