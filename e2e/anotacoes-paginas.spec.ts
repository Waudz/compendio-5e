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
  await abas.getByRole('tab', { name: 'Página 2', selected: true }).click();
  await page.getByRole('menuitem', { name: 'Renomear' }).click();
  await page.getByRole('textbox', { name: 'Nome da página' }).fill('Taverna do Javali');
  await page.keyboard.press('Enter');
  await expect(abas.getByRole('tab', { name: 'Taverna do Javali' })).toBeVisible();
  await abas.getByRole('tab', { name: 'Taverna do Javali' }).click();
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

test('arrastar uma aba só anda na horizontal e a barra fica limpa', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) <= 700, 'Arrasto com mouse; no celular é pressionar e arrastar.');
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = page.getByRole('tablist', { name: 'Páginas da anotação' });
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await expect(abas.getByRole('button')).toHaveCount(1);   // só "+ Página": sem alças nem menus à mostra
  await abas.getByRole('tab', { name: 'Página 2' }).dblclick();
  await page.getByRole('textbox', { name: 'Nome da página' }).fill('Cena'); await page.keyboard.press('Enter');
  const a = (await abas.getByRole('tab').first().boundingBox())!, b = (await abas.getByRole('tab').nth(1).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 60, { steps: 4 });
  await page.mouse.move(b.x + b.width - 4, a.y + a.height / 2 + 90, { steps: 6 });
  const mexeu = await abas.getByRole('tab').first().evaluate(e => (e.parentElement as HTMLElement).style.transform);
  expect(mexeu).toMatch(/translate3d\(-?[\d.]+px, 0px, 0px\)/);
  await page.mouse.up();
  await expect(abas.getByRole('tab').first()).toHaveText('Cena');
});

test('excluir uma página pelo menu da aba, com confirmação', async ({ page }) => {
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = page.getByRole('tablist', { name: 'Páginas da anotação' });
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await expect(abas.getByRole('tab')).toHaveCount(2);
  await abas.getByRole('tab', { name: 'Página 2', selected: true }).click();
  await page.getByRole('menuitem', { name: 'Excluir página' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(abas.getByRole('tab')).toHaveCount(1);
});

test('excluir página também funciona nas anotações rápidas (gaveta)', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 700, 'Gaveta é do computador.');
  await openDemo(page, 'mestre');
  await page.getByRole('button', { name: 'Anotações rápidas', exact: true }).click();
  const gaveta = page.getByRole('complementary', { name: 'Anotações rápidas' });
  await gaveta.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = gaveta.getByRole('tablist', { name: 'Páginas da anotação' });
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await abas.getByRole('tab', { name: 'Página 2', selected: true }).click();
  await page.getByRole('menuitem', { name: 'Excluir página' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(abas.getByRole('tab')).toHaveCount(1);
});

test('clique direito numa aba (mesmo fechada) abre o menu e exclui', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 700, 'Clique direito é do computador.');
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  const abas = page.getByRole('tablist', { name: 'Páginas da anotação' });
  await abas.getByRole('button', { name: 'Página', exact: true }).click();
  await abas.getByRole('tab').first().click({ button: 'right' });
  await expect(abas.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('menuitem', { name: 'Excluir página' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(abas.getByRole('tab')).toHaveCount(1);
});

test('menu da anotação na lista: abrir, painel lateral e nova guia (sem aba própria)', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 700, 'Painel lateral e guias são do computador.');
  await openDemo(page, 'mestre');
  await navigate(page, 'Anotações');
  await page.getByRole('button', { name: 'Nova anotação', exact: true }).click();
  await page.getByRole('button', { name: /^Ações de Sem título$/ }).first().click();
  for (const nome of ['Abrir', 'Abrir no painel lateral', 'Abrir em nova guia', 'Excluir']) await expect(page.getByRole('menuitem', { name: nome, exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /aba própria/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('listitem').filter({ hasText: 'Sem título' }).first().click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Abrir em nova guia' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Abrir no painel lateral' }).click();
  await expect(page.getByRole('complementary').filter({ has: page.getByRole('tablist', { name: 'Páginas da anotação' }) })).toBeVisible();
});
