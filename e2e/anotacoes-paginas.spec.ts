import { test, expect, openDemo, navigate, expectNoHorizontalOverflow } from './fixtures';

test('anotação ganha páginas: acrescentar, renomear, trocar e reordenar', async ({ page }, info) => {
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = page.getByRole('tablist', { name: 'Páginas da anotação' });
  await expect(abas.getByRole('tab', { name: 'Página 1' })).toBeVisible();
  await page.getByRole('group', { name: 'Texto da anotação' }).getByRole('textbox').first().click();
  await page.keyboard.type('Resumo da sessão');
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await expect(abas.getByRole('tab', { name: 'Página 2', selected: true })).toBeVisible();
  await page.getByRole('group', { name: 'Texto da anotação' }).getByRole('textbox').first().click();
  await page.keyboard.type('Taverna');
  await abas.getByRole('button', { name: /Ações de Página 2/ }).click();
  await page.getByRole('menuitem', { name: 'Renomear' }).click();
  await page.getByRole('textbox', { name: 'Nome da página' }).fill('Taverna do Javali');
  await page.keyboard.press('Enter');
  await expect(abas.getByRole('tab', { name: 'Taverna do Javali' })).toBeVisible();
  await abas.getByRole('button', { name: /Ações de Taverna do Javali/ }).click();
  await page.getByRole('menuitem', { name: 'Mover para a esquerda' }).click();
  await expect(abas.getByRole('tab').first()).toHaveText('Taverna do Javali');
  await abas.getByRole('tab').nth(1).click();
  await expect(page.getByText('Resumo da sessão')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('anotacao-paginas.png') });
});
