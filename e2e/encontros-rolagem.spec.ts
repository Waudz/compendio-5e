import { criarEncontro, test, expect, navigate, campaignName } from './fixtures';

// Ao voltar da página de um encontro, a lista reaparece na mesma posição de rolagem.
test('Seleção de encontros: a posição de rolagem é preservada ao voltar', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 700, 'Verificado no desktop.');
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Encontros');
  await page.setViewportSize({ width: 1280, height: 520 });
  for (let i = 1; i <= 7; i++) { await criarEncontro(page, `Encontro ${i}`); await page.getByRole('button', { name: 'Voltar à lista de encontros' }).click(); }
  const rolagem = () => page.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('*')) if (e.scrollTop > 0 && e.scrollHeight > e.clientHeight) return e.scrollTop; return 0; });
  await page.locator('.content.iniciativa').hover(); await page.mouse.wheel(0, 400);
  await expect.poll(rolagem).toBeGreaterThan(100);
  const antes = await rolagem();
  await page.getByRole('button', { name: 'Abrir encontro Encontro 6' }).click();
  await page.getByRole('button', { name: 'Voltar à lista de encontros' }).click();
  await expect.poll(rolagem).toBeGreaterThan(antes - 5);
  expect(await rolagem()).toBeLessThan(antes + 5);
});
