import { expect, test } from '@playwright/test';

test('la raíz redirige al login y muestra el formulario de acceso', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/login$/);
  const header = page.locator('ion-header');
  const heading = page.getByRole('heading', { name: /Iniciar\s+Sesión/i });
  await expect(heading).toBeVisible();
  const headerBox = await header.boundingBox();
  const headingBox = await heading.boundingBox();
  expect(headerBox).not.toBeNull();
  expect(headingBox).not.toBeNull();
  expect(headingBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height);
  await expect(page.locator('input[formcontrolname="email"]')).toBeVisible();
  await expect(page.locator('input[formcontrolname="password"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /Iniciar Sesión/i })).toBeVisible();
});

test('la portada pública muestra el contenido de Rutas de El Oro', async ({ page }) => {
  await page.goto('/portada');

  await expect(page.getByRole('heading', { name: /Descubre El Oro/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Zaruma y Piñas', exact: true })).toBeVisible();
});
