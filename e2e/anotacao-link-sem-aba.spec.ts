import { test, expect, openDemo, navigate } from './fixtures';

// Um nome citado (@) numa anotação abre o registro no app (painel lateral no computador, página no celular) e nunca uma aba do navegador.
test('clicar num nome citado na anotação não abre aba do navegador', async ({ page, context }) => {
  await openDemo(page, 'mestre');
  const celular = (page.viewportSize()?.width ?? 1440) <= 700;
  if (celular) await navigate(page, 'Anotações');
  else await page.getByRole('button', { name: 'Anotações rápidas', exact: true }).click();
  await page.getByRole('button', { name: 'Nova anotação' }).first().click();
  const editor = page.locator('.bn-editor').first();
  await editor.click();
  await page.keyboard.type('Falar com @Lyd');
  await page.keyboard.press('Enter');
  const abas = context.pages().length;
  await page.locator('.bn-editor a').first().click();
  // o painel lateral (ou a página) mostra o registro; a gaveta de anotações fecha, então só vale o que está visível
  await expect(page.getByText('Lydia Valenmoor').filter({ visible: true }).first()).toBeVisible();
  expect(context.pages().length).toBe(abas);   // nenhuma aba nova
  expect(page.url()).not.toContain('citacao.compendio.local');
});

test('nome citado na anotação: botão direito abre o menu do registro e não tem sublinhado de ortografia', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 700, 'Botão direito é do computador.');
  await openDemo(page, 'mestre');
  await page.getByRole('button', { name: 'Anotações rápidas', exact: true }).click();
  await page.getByRole('button', { name: 'Nova anotação' }).first().click();
  await page.locator('.bn-editor').first().click();
  await page.keyboard.type('Falar com @Lyd');
  await page.keyboard.press('Enter');
  const link = page.locator('.bn-editor a').first();
  await expect(link).toHaveAttribute('spellcheck', 'false');
  await link.click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Abrir em nova guia' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Abrir', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Painel de consulta' })).toBeVisible();
});
