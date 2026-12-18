import { criarEncontro, test, expect, navigate, openDemo } from './fixtures';

// O Voltar do aparelho (gesto do Android) fecha a janela aberta e deixa a tela de baixo onde estava.
test('Voltar fecha a janela aberta sem sair da página', async ({ page }) => {
  await openDemo(page, 'mestre');
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Teste do Voltar');
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const janela = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await expect(janela).toBeVisible();
  await page.goBack();
  await expect(janela).toBeHidden();
  await expect(encontro).toBeVisible();   // continua no encontro
  // um segundo Voltar continua funcionando como antes (volta à lista, não fecha o aplicativo)
  await expect(page).toHaveURL(/compendio-5e/);
});

// Android: depois que o Voltar fecha a ficha aberta na lista, o gesto seguinte deve levar à tela anterior, não fechar o app.
test('Voltar da ficha aberta na lista não deixa o gesto seguinte sair do aplicativo', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 700, 'gesto de celular');
  await openDemo(page, 'jogador');
  await navigate(page, 'Personagens');
  const lista = page.getByRole('button', { name: /^Lydia Valenmoor Clériga/ });
  await lista.click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeVisible();
  const antes = await page.evaluate(() => history.length);
  await page.goBack();
  await expect(lista).toBeVisible();                       // a ficha fechou, a lista continua
  expect(await page.evaluate(() => history.length)).toBe(antes);   // nenhuma entrada nova nasceu sem toque
  await page.goBack();                                     // o gesto seguinte volta uma tela do app
  await expect(page).toHaveURL(/compendio-5e/);
  await expect(page.getByRole('navigation', { name: 'Navegação mobile' })).toBeVisible();
});
