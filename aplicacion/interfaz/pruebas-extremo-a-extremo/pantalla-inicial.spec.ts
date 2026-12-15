import { test, expect } from '@playwright/test';

test('la pantalla inicial se abre y renderiza', async ({ page }) => {
  const respuesta = await page.goto('/');
  expect(respuesta?.status()).toBe(200);

  await expect(page.getByRole('heading', { name: 'Interfaz inicial del sistema' })).toBeVisible();
  await expect(page.getByText('Base técnica local')).toBeVisible();
  await expect(page.getByText('Frontend en React + Vite + Tailwind CSS + shadcn/ui listo para desarrollo local.')).toBeVisible();
});
