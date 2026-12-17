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

test('celular: deslizar na anotação só troca de página quando há outra do lado', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 700, 'Gesto do celular.');
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = page.getByRole('tablist', { name: 'Páginas da anotação' });
  await expect(abas.getByRole('tab', { name: 'Página 1' })).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const caixa = (await abas.boundingBox())!, y = caixa.y + caixa.height / 2;
  const deslizar = async (de: number, ate: number) => {
    const t = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await t('touchStart', de);
    for (const x of [de - (de - ate) * .25, de - (de - ate) * .5, de - (de - ate) * .75, ate]) await t('touchMove', x);
    await t('touchEnd');
  };
  // uma página só: a barra de páginas não comanda o gesto (nada de menu aberto, nada de vizinha falsa)
  await deslizar(360, 120);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.locator('.gesto-previa')).toHaveCount(0);
  // duas páginas: arrastar para a esquerda vai à segunda; na ponta, fica onde está
  await page.waitForTimeout(500);
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await abas.getByRole('tab').first().click();
  await expect(abas.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await deslizar(360, 120);
  await expect(abas.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true', { timeout: 3000 });
  await page.waitForTimeout(500);
  await deslizar(360, 120);
  await page.waitForTimeout(600);
  await expect(abas.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('menu')).toHaveCount(0);
});
