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
  await expect(page.getByText('Lydia Valenmoor').first()).toBeVisible();
  expect(context.pages().length).toBe(abas);   // nenhuma aba nova
  expect(page.url()).not.toContain('citacao.compendio.local');
});
