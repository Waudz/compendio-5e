import { test, expect, openDemo, expectNoHorizontalOverflow } from './fixtures';

test('anotações rápidas abrem na borda sem sair da tela', async ({ page }, info) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 700, 'No celular as Anotações têm a própria aba do menu inferior.');
  await openDemo(page, 'mestre');
  const botao = page.getByRole('button', { name: 'Anotações rápidas', exact: true });
  await botao.click();
  const gaveta = page.getByRole('complementary', { name: 'Anotações rápidas' });
  await expect(gaveta.getByRole('heading', { name: 'Anotações', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sociedade do Véu Negro', exact: true })).toBeVisible();   // a tela de baixo continua lá
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('anotacoes-rapidas.png') });
  await page.keyboard.press('Escape');
  await expect(gaveta).toBeHidden();
});
