import { criarEncontro, adicionarCriaturaAvulsa, test, expect, navigate, campaignName, expectNoHorizontalOverflow , voltarAosEncontros } from './fixtures';

// Página de seleção de Encontros: visão geral (indicadores, filtros, lista/grade) com a mesma linguagem visual da página do encontro.
test('Seleção de encontros: indicadores, filtros, lista e grade, e retorno preservando filtro e visão', async ({ page }, info) => {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Encontros');
  const ninho = await criarEncontro(page, 'Ninho das Aranhas');
  await adicionarCriaturaAvulsa(page, 'Ninho das Aranhas', { nome: 'Aranha Gigante', quantidade: '3', pv: '26', ca: '14' });
  await ninho.getByRole('button', { name: 'Descrição', exact: true }).click();
  await ninho.getByLabel('Descrição', { exact: true }).fill('Uma caverna coberta de teias onde as aranhas guardam os despojos de viajantes.');
  await ninho.getByLabel('Descrição', { exact: true }).blur();
  await voltarAosEncontros(page);
  await criarEncontro(page, 'Floresta');
  await voltarAosEncontros(page);
  await expect(page.getByRole('heading', { name: 'Encontros', exact: true })).toBeVisible();
  await expect(page.getByLabel('Resumo dos encontros')).toContainText('Preparados');
  await expect(page.getByRole('listitem', { name: 'Encontro Ninho das Aranhas' })).toContainText('3× Aranha Gigante');
  await page.screenshot({ path: info.outputPath('lista-grade.png') });
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Visualizar em lista' }).click();
  await page.screenshot({ path: info.outputPath('lista-lista.png') });
  if ((page.viewportSize()?.width ?? 1440) > 700) {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.screenshot({ path: info.outputPath('lista-lista-1920.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.getByRole('button', { name: 'Filtros', exact: true }).click();
  await page.getByLabel('Filtrar por estado', { exact: true }).selectOption('em_andamento');
  await expect(page.getByText('Nenhum encontro com esse filtro.')).toBeVisible();
  await page.getByLabel('Filtrar por estado', { exact: true }).selectOption('todos');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Abrir encontro Ninho das Aranhas' }).click();
  await voltarAosEncontros(page);
  await expect(page.getByRole('button', { name: 'Visualizar em grade' })).toBeVisible();   // a preferência de visão é mantida
  await expectNoHorizontalOverflow(page);
});
