import { expect, openDemo, test } from './fixtures';

test('arrastar de lado acompanha o dedo, mostra a vizinha e não deixa sobras', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 700, 'Gesto do celular.');
  await openDemo(page, 'jogador');
  const cdp = await page.context().newCDPSession(page);
  const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 500 }] });
  const titulo = page.locator('.mobile-page-title');
  await expect(titulo).not.toHaveText('Anotações');
  await expect(page.locator('.mobile-bottom-nav')).toBeVisible();
  await toque('touchStart', 320);
  for (const x of [280, 240, 190]) await toque('touchMove', x);
  await expect(page.locator('.gesto-previa')).toHaveCount(1);
  expect(await page.locator('.mobile-conteudo>.content').evaluate(e => (e as HTMLElement).style.transform)).toContain('translateX(-');
  await toque('touchMove', 120); await toque('touchEnd');
  await expect(titulo).toHaveText('Anotações');
  await expect(page.locator('.gesto-previa, .abas-indicador')).toHaveCount(0);
  // a tela que chegou arrastando não repete a animação de entrada (era a piscada), nem depois de um tempo
  const animacao = () => page.locator('.mobile-conteudo>*').first().evaluate(e => getComputedStyle(e).animationName);
  expect(await animacao()).toBe('none');
  await page.waitForTimeout(900);
  expect(await animacao()).toBe('none');
});
