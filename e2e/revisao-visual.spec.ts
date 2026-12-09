// Revisão visual autônoma (não faz parte da suíte): REVISAO_VISUAL=1 REVISAO_PASTA=<pasta fora do repositório> npx playwright test e2e/revisao-visual.spec.ts --project=desktop
// Percorre o menu global em três tamanhos, no modo demonstração local (sem conta, sem rede), e salva uma imagem por tela.
import { test, expect, openDemo, expectNoHorizontalOverflow } from './fixtures';
import type { Page } from '@playwright/test';

const TAMANHOS = [['1920x1080', 1920, 1080], ['1366x768', 1366, 768], ['390x844', 390, 844]] as const;
const pasta = process.env.REVISAO_PASTA ?? 'test-results/revisao';
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function itensDoMenu(page: Page, movel: boolean) {
  if (movel) {
    await page.getByRole('navigation', { name: 'Navegação mobile' }).getByRole('button', { name: 'Menu', exact: true }).click();
    const nomes = await page.getByRole('dialog', { name: 'Menu de navegação' }).getByRole('button').allInnerTexts();
    await page.keyboard.press('Escape');
    return nomes.map(n => n.trim()).filter(n => n && !/^(Ver como|Voltar à visão|Sair|Fechar)/.test(n));
  }
  return (await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button').evaluateAll(bs => bs.map(b => (b.getAttribute('title') || b.textContent || '').trim()))).filter(Boolean);
}

for (const [nome, largura, altura] of TAMANHOS) {
  test(`revisão visual ${nome}`, async ({ page }, info) => {
    test.skip(!process.env.REVISAO_VISUAL, 'só sob demanda');
    test.setTimeout(240_000);
    const movel = largura <= 700;
    await page.setViewportSize({ width: largura, height: altura });
    await openDemo(page, 'mestre');
    await page.screenshot({ path: `${pasta}/${nome}/00-inicio.png` });
    const itens = [...new Set(await itensDoMenu(page, movel))];
    const relatorio: string[] = [];
    let n = 1;
    for (const item of itens) {
      try {
        if (movel) {
          await page.getByRole('navigation', { name: 'Navegação mobile' }).getByRole('button', { name: 'Menu', exact: true }).click();
          await page.getByRole('dialog', { name: 'Menu de navegação' }).getByRole('button', { name: item, exact: true }).click();
        } else await page.getByRole('navigation', { name: 'Menu principal' }).locator(`button[title="${item}"], button:has-text("${item}")`).first().click();
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${pasta}/${nome}/${String(n++).padStart(2, '0')}-${slug(item)}.png` });
        const sobra = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth);
        if (sobra > 1) relatorio.push(`${item}: rolagem horizontal de ${sobra}px`);
      } catch (e) { relatorio.push(`${item}: não abriu (${(e as Error).message.split('\n')[0]})`); }
    }
    await info.attach('relatorio', { body: relatorio.join('\n') || 'sem achados automáticos', contentType: 'text/plain' });
    console.log(`[${nome}] ${itens.length} telas; achados automáticos:\n${relatorio.join('\n') || 'nenhum'}`);
    if (movel) {
      // no celular as categorias do Compêndio ficam nos cartões da página Compêndio
      for (const [area, nomes] of [['Campanha', ['Personagens', 'Bestiário', 'Locais', 'Organizações', 'Documentos']], ['Regras', ['Itens', 'Magias']]] as const) for (const cat of nomes) {
        try {
          await page.getByRole('navigation', { name: 'Navegação mobile' }).getByRole('button', { name: 'Compêndio', exact: true }).click();
          if (await page.locator('.cd-page:not(.cd-home)').filter({ visible: true }).count()) await page.getByRole('button', { name: 'Voltar', exact: true }).click();
          const aba = page.getByRole('group', { name: 'Áreas do Compêndio' }).getByRole('button', { name: area, exact: true });
          if (await aba.count()) await aba.click();
          await page.getByRole('button', { name: new RegExp('^' + cat) }).first().click();
          await page.waitForTimeout(700);
          await page.screenshot({ path: `${pasta}/${nome}/${String(n++).padStart(2, '0')}-${slug(cat)}.png` });
        } catch (e) { relatorio.push(`${cat}: não abriu (${(e as Error).message.split(String.fromCharCode(10))[0]})`); }
      }
    }
    await expectNoHorizontalOverflow(page).catch(() => undefined);
  });
}
