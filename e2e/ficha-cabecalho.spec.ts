import { expect, openDemo, test } from './fixtures';

test('trocar de aba na ficha não mexe no cabeçalho: à vista, recolhido em parte ou fora', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 700, 'Comportamento do celular.');
  await openDemo(page, 'jogador');
  // demonstração com ficha completa (a mesma tela dos jogadores)
  await page.goto(page.url().split('?')[0] + '?demo=jogador&fichas=1&exemplo=1');
  await page.getByRole('navigation', { name: 'Navegação mobile' }).getByRole('button', { name: 'Ficha', exact: true }).click();
  const barra = page.locator('.ficha-subnav').first();
  await expect(barra).toBeVisible();
  const rolar = (y: number) => barra.evaluate((b, y) => { let a: Element | null = b.parentElement; while (a && !(/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight)) a = a.parentElement; const r = a ?? document.scrollingElement!; r.scrollTop = y; return r.scrollTop; }, y);
  const topo = () => barra.evaluate(b => Math.round(b.getBoundingClientRect().top));
  const abrir = async (nome: string) => { await barra.getByRole('button', { name: nome, exact: true }).click(); await page.waitForTimeout(400); };
  for (const y of [0, 120]) {
    await abrir('Inventário'); await rolar(y); await page.waitForTimeout(300);
    const antes = await topo();
    for (const aba of ['Habilidades', 'Ficha', 'Inventário']) { await abrir(aba); expect(Math.abs(await topo() - antes), `${aba} a partir de ${y}`).toBeLessThanOrEqual(1); }
  }
  // fora de vista: rola o inventário até o fim; as outras abas entram do começo, com as abas paradas no mesmo lugar
  const fim = await rolar(100000); await page.waitForTimeout(500);
  const preso = await topo(), barras = () => page.locator('.app.chrome-hidden').count(), antesBarras = await barras();
  await abrir('Habilidades');
  expect(Math.abs(await topo() - preso), 'Habilidades com o cabeçalho fora').toBeLessThanOrEqual(1);
  expect(await barras()).toBe(antesBarras);
  await abrir('Inventário');
  expect(Math.abs(await topo() - preso)).toBeLessThanOrEqual(1);
  expect(await barras()).toBe(antesBarras);
  // e o inventário volta ao ponto em que foi deixado
  const voltou = await barra.evaluate(b => { let a: Element | null = b.parentElement; while (a && !(/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight)) a = a.parentElement; return (a ?? document.scrollingElement!).scrollTop; });
  expect(Math.abs(voltou - fim)).toBeLessThanOrEqual(2);
  // e arrastando o dedo: as abas não saem do lugar em nenhum quadro depois de soltar, e a prévia some
  await abrir('Habilidades');
  const cdp = await page.context().newCDPSession(page);
  const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 500 }] });
  const antesDoGesto = await topo();
  // arrasta para a esquerda (próxima aba): arrastar para a direita, no navegador emulado, dispara o "voltar" do histórico e sai da ficha
  await toque('touchStart', 250); for (const x of [180, 120, 80]) await toque('touchMove', x);
  await expect(page.locator('.gesto-previa')).toHaveCount(1);
  await page.evaluate(() => { const w = window as unknown as { tops: number[] }; w.tops = []; const ler = () => { w.tops.push(Math.round(document.querySelector('.ficha-subnav')!.getBoundingClientRect().top)); if (w.tops.length < 90) requestAnimationFrame(ler); }; requestAnimationFrame(ler); });
  await toque('touchEnd');
  await expect(page.locator('.gesto-previa')).toHaveCount(0);
  await page.waitForTimeout(900);
  const quadros = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
  expect(quadros.filter(t => Math.abs(t - antesDoGesto) > 1), `quadros com as abas fora do lugar (${antesDoGesto})`).toEqual([]);
});
