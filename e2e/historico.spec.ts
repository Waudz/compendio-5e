import { test, expect, openDemo, navigate, campaignName } from './fixtures';

// Voltar do navegador e Voltar/Avançar da barra usam SOMENTE o histórico da aba atual (desktop) ou das telas (celular): nunca trocam de aba nem saem do app.
test('Voltar do navegador percorre as telas da aba atual; Avançar fica na barra da aba', async ({ page }) => {
  await openDemo(page);
  const inicio = page.getByRole('heading', { name: campaignName, exact: true });
  await navigate(page, 'Diário');
  await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeVisible();
  await navigate(page, 'Compêndio');
  await expect(page.getByRole('heading', { name: 'Compêndio', exact: true })).toBeVisible();
  const url = page.url();
  await page.goBack();
  // no computador o Compêndio completo é alcançado por Pesquisar: são duas telas no histórico
  if ((page.viewportSize()?.width ?? 1440) > 700) { await expect(page.getByRole('heading', { name: 'Pesquisar', exact: true })).toBeVisible(); await page.goBack(); }
  await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compêndio', exact: true })).toBeHidden();
  await page.goBack();
  await expect(inicio).toBeVisible();
  expect(page.url().split('?')[0]).toBe(url.split('?')[0]);   // continua no aplicativo
  await page.goBack();   // sem mais histórico na aba: nada acontece e o app não é abandonado
  await expect(inicio).toBeVisible();
  if ((page.viewportSize()?.width ?? 1440) <= 700) return;
  await expect(page.getByRole('button', { name: 'Voltar na aba' })).toBeHidden();   // sem histórico para trás, o botão some
  await page.getByRole('button', { name: 'Avançar na aba' }).click();
  await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Avançar na aba' }).click();
  await expect(page.getByRole('heading', { name: 'Pesquisar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Avançar na aba' }).click();
  await expect(page.getByRole('heading', { name: 'Compêndio', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avançar na aba' })).toBeDisabled();
});

test('Voltar do navegador não troca de aba: usa só o histórico da aba ativa', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) <= 700, 'abas só existem no desktop');
  await openDemo(page);
  await navigate(page, 'Diário');
  await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Encontros', exact: true }).click({ modifiers: ['Control'] });   // Ctrl+clique: nova aba
  await expect(page.getByRole('heading', { name: 'Encontros', exact: true })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(2);
  const abas = await page.getByRole('tab').count();
  await page.goBack();   // a aba do Compêndio não tem histórico: nada muda e a aba do Diário não é ativada
  await expect(page.getByRole('heading', { name: 'Encontros', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeHidden();
  expect(await page.getByRole('tab').count()).toBe(abas);   // nenhuma aba foi fechada
  await expect(page.getByRole('heading', { name: 'Encontros', exact: true })).toBeVisible();
});
