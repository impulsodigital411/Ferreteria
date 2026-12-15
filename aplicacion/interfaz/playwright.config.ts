import { defineConfig } from '@playwright/test';

const ejecutableNavegador = process.env.RUTA_NAVEGADOR_E2E;

export default defineConfig({
  testDir: './pruebas-extremo-a-extremo',
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    ...(ejecutableNavegador ? { launchOptions: { executablePath: ejecutableNavegador } } : {}),
  },
  webServer: {
    command: 'npm run desarrollo --workspace=@ferreteria/interfaz',
    cwd: '../..',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
