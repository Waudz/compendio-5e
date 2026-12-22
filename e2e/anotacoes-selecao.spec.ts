import { test, expect, openDemo, navigate, expectNoHorizontalOverflow } from './fixtures';

test('anotações: selecionar várias e excluir de uma vez', async ({ page }, info) => {
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  const nova = page.getByRole('button', { name: 'Nova anotação', exact: true });
  for (let i = 0; i < 3; i++) {
    await nova.click();
    await expect(page.getByRole('tablist', { name: 'Páginas da anotação' })).toBeVisible();
    if ((page.viewportSize()?.width ?? 1440) <= 700) await page.getByRole('button', { name: /Voltar/ }).first().click();
  }
  await page.getByRole('button', { name: 'Selecionar anotações' }).click();
  const marcas = page.getByRole('checkbox', { name: /^Selecionar / });
  await expect.poll(async () => (await marcas.count()) === (await page.locator('.registro-item').count()) && (await marcas.count()) >= 3).toBe(true);
  const total = await marcas.count();
  await marcas.nth(0).check();
  await marcas.nth(1).check();
  await expect(page.getByRole('status').filter({ hasText: '2 selecionados' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('anotacoes-selecao.png') });
  await page.getByRole('group', { name: 'Seleção de anotações' }).getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
  await expect(page.getByRole('checkbox', { name: /^Selecionar / })).toHaveCount(0);
  await expect(page.locator('.registro-item')).toHaveCount(total - 2);
});

test('anotações: @ abre a lista de menções e insere o registro escolhido', async ({ page }, info) => {
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  await page.getByRole('group', { name: 'Texto da anotação' }).getByRole('textbox').first().click();
  await page.keyboard.type('Falar com @');
  const opcao = page.getByRole('option').first();
  await expect(opcao).toBeVisible();
  await page.screenshot({ path: info.outputPath('anotacoes-mencao.png') });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Texto da anotação' }).locator('[data-inline-content-type]').first()).toBeVisible();
});
