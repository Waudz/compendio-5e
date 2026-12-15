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
