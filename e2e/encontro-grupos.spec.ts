import { criarEncontro, adicionarCriaturaAvulsa, test, expect, navigate, campaignName } from './fixtures';

// Encontros em dois grupos de abas lado a lado de verdade (cada grupo com cerca de metade da janela): as colunas se adaptam à largura do GRUPO, sem rolagem horizontal.
for (const [largura, altura] of [[1366, 768], [1920, 1080]] as const) {
  test(`Encontros em grupos divididos ${largura}×${altura}`, async ({ page }, info) => {
    test.skip((page.viewportSize()?.width ?? 0) < 1024, 'Workspace dividido só no desktop.');
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto('?demo=mestre&nuvem=1');
    await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
    await navigate(page, 'Encontros');
    const enc = await criarEncontro(page, 'Ninho das Aranhas');
    await adicionarCriaturaAvulsa(page, 'Ninho das Aranhas', { nome: 'Aranha Gigante', quantidade: '3', pv: '26', ca: '14' });
    await adicionarCriaturaAvulsa(page, 'Ninho das Aranhas', { nome: 'Aranha Matriarca', quantidade: '1', pv: '85', ca: '15' });
    await expect(enc.getByRole('listitem', { name: 'Aranha Gigante 3', exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`pagina-${largura}.png`) });
    await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Anotações', exact: true }).click({ modifiers: ['Control'] });   // segunda aba no mesmo grupo
    await page.getByRole('tab', { name: /^Encontros/ }).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Abrir em nova coluna à direita', exact: true }).click();
    await expect(page.getByRole('tabpanel')).toHaveCount(2);
    await page.screenshot({ path: info.outputPath(`grupos-${largura}.png`) });
    const vazou = await page.evaluate(() => [...document.querySelectorAll('.enc-pagina, .enc-visao, .content')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className));
    expect(vazou).toEqual([]);
    await page.getByRole('button', { name: 'Voltar à lista de encontros' }).first().click();
    await page.screenshot({ path: info.outputPath(`grupos-lista-${largura}.png`) });
    expect(await page.evaluate(() => [...document.querySelectorAll('.enc-pagina, .enc-visao, .content')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className))).toEqual([]);
  });
}
