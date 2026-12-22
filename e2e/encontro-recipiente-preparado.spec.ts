import { criarEncontro, test, expect, navigate, campaignName, expectNoHorizontalOverflow } from './fixtures';

// Recipiente preparado no encontro: a consulta usa o inventário completo (moedas, busca, filtros, lista/grade, cartões e menus), não a lista antiga.
test('recipiente preparado abre o inventário compartilhado completo e grava no encontro', async ({ page }, info) => {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Saque da emboscada');
  await encontro.getByRole('button', { name: 'Adicionar recipiente', exact: true }).click();
  await page.getByRole('button', { name: 'Preparar tesouro desta execução' }).click();
  const novo = page.getByRole('dialog', { name: 'Novo recipiente', exact: true });
  await novo.getByLabel('Nome', { exact: true }).fill('Cadáver de Aventureiro');
  await novo.getByRole('button', { name: /Adicionar ao tesouro/ }).click();
  const avulso = page.getByRole('dialog', { name: /Adicionar ao tesouro/ });
  await avulso.getByLabel(/Tipo de item/).selectOption('personalizado');
  await avulso.getByLabel('Nome do item').fill('Pedra da boa sorte');
  await avulso.getByRole('button', { name: /Incluir item/ }).click();
  await avulso.getByRole('button', { name: 'Concluir seleção' }).click();
  await novo.getByLabel('Moedas do tesouro em PO').fill('32');
  await novo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await encontro.getByRole('button', { name: 'Consultar Cadáver de Aventureiro', exact: true }).click();
  // no computador a consulta abre no painel lateral; no celular, como página inteira com o botão Voltar
  const celular = (page.viewportSize()?.width ?? 1440) <= 700;
  const ficha = celular ? page.locator('main, .content').first() : page.getByRole('complementary', { name: 'Painel de consulta' });
  // o inventário completo: moedas editáveis, busca, filtros, alternância lista/grade e menu por item
  await expect(ficha.getByRole('region', { name: 'Moedas de Cadáver de Aventureiro' })).toBeVisible();
  await expect(ficha.locator('input[data-moeda=gp]')).toHaveValue('32');
  await expect(ficha.getByPlaceholder(/Buscar no invent/)).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Todos', exact: true })).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Ver em grade' }).or(ficha.getByRole('button', { name: /grade/i })).first()).toBeVisible();
  await expect(ficha.getByRole('button', { name: /Ações de Pedra da boa sorte|Mais ações de Pedra da boa sorte/ }).first()).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Receber itens' })).toHaveCount(0);   // sem transferência entre guardadores
  // a janela mantém tamanho e posição ao trocar de aba (os botões não saem do lugar)
  const caixas: unknown[] = [];
  for (const a of ['Identidade', 'Inventário']) { await ficha.getByRole('tab', { name: a }).click(); caixas.push(await ficha.boundingBox()); }
  expect(caixas[0]).toEqual(caixas[1]);
  await ficha.getByRole('tab', { name: 'Identidade' }).click();
  await expect(ficha.getByLabel('Notas do mestre', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('recipiente-identidade.png') });
  await ficha.getByRole('tab', { name: 'Inventário' }).click();
  // alterar a moeda grava no próprio encontro
  const ouro = ficha.locator('input[data-moeda=gp]'); await ouro.fill('40'); await ouro.blur();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('recipiente-preparado.png') });
  if (celular) await page.locator('button[aria-label="Voltar"]').click(); else await ficha.getByRole('button', { name: 'Fechar consulta', exact: true }).click();
  await page.reload(); await navigate(page, 'Encontros');
  await page.getByRole('button', { name: 'Abrir encontro Saque da emboscada' }).click();
  await encontro.getByRole('button', { name: 'Consultar Cadáver de Aventureiro', exact: true }).click();
  await expect(ficha.locator('input[data-moeda=gp]')).toHaveValue('40');
});
