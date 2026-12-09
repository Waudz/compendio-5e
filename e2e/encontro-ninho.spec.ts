import { criarEncontro, test, expect, navigate, campaignName, expectNoHorizontalOverflow } from './fixtures';

// Cenário fictício "Ninho das Aranhas" no modo nuvem de demonstração (servidor FALSO, só dev): nada toca produção nem campanhas reais.
// Valida a tela e o fluxo; a movimentação real (RLS, entrega a fichas) é do servidor e fica nos testes SQL isolados (supabase/*.test.ts).
async function abrir(page: import('@playwright/test').Page) {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
}

test('Ninho das Aranhas: preparar, distribuir antes do combate, combater, obter materiais e distribuir', async ({ page }, info) => {
  test.setTimeout(180_000);
  await abrir(page);
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Ninho das Aranhas');
  // três Aranhas Gigantes
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await adicionar.getByLabel('Quantidade').first().fill('3');
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  await adicionar.getByRole('button', { name: 'Adicionar Aranha Gigante do Bestiário', exact: true }).click();
  if (await page.getByRole('button', { name: 'Adicionar ao combate' }).count()) await page.getByRole('button', { name: 'Adicionar ao combate' }).click();
  await expect(encontro.getByRole('listitem', { name: 'Aranha Gigante 1', exact: true })).toBeVisible();
  // a primeira vira a Matriarca personalizada, com materiais por CD
  await encontro.getByRole('button', { name: 'Ações de Aranha Gigante 1', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Editar criatura', exact: true }).click();
  const editor = page.getByRole('dialog', { name: /Editar criatura/ });
  await editor.getByLabel('Nome', { exact: true }).fill('Aranha Matriarca');
  await editor.getByLabel('PV', { exact: true }).fill('85');
  await editor.getByLabel('CA', { exact: true }).fill('15');
  await editor.getByLabel('Tempo', { exact: true }).fill('10 minutos');
  await editor.getByRole('button', { name: /Adicionar ao tesouro/ }).click();
  const selecao = page.getByRole('dialog', { name: /Adicionar ao tesouro/ });
  await selecao.getByLabel(/Tipo de item em/).selectOption('personalizado');
  for (const [nome, qtd, cd] of [['Glândula de Veneno', 1, 20], ['Presa de Aranha', 2, 15], ['Seda de Aranha', 2, 18]] as const) {
    await selecao.getByLabel('Nome do item', { exact: true }).fill(nome);
    await selecao.getByLabel(/Quantidade a adicionar em/).fill(String(qtd));
    await selecao.getByLabel('CD (opcional)', { exact: true }).fill(String(cd));
    await selecao.getByRole('button', { name: 'Incluir item', exact: true }).click();
  }
  await selecao.getByRole('button', { name: 'Concluir seleção' }).click();
  await editor.getByRole('button', { name: 'Salvar criatura' }).click();
  await expect(encontro.getByRole('listitem', { name: 'Aranha Matriarca', exact: true })).toBeVisible();
  // recipiente persistente com equipamento e moedas
  await encontro.getByRole('button', { name: 'Adicionar recipiente', exact: true }).click();
  await page.getByRole('button', { name: 'Criar recipiente persistente' }).click();
  await page.getByRole('dialog', { name: 'Novo recipiente', exact: true }).getByLabel('Nome', { exact: true }).fill('Cadáver de Aventureiro');
  await page.getByRole('dialog', { name: 'Novo recipiente', exact: true }).getByRole('button', { name: 'Salvar', exact: true }).click();
  const cartao = encontro.getByRole('listitem', { name: 'Recipiente Cadáver de Aventureiro' });
  await cartao.getByRole('button', { name: 'Consultar Cadáver de Aventureiro' }).click();
  const consulta = page.getByRole('dialog', { name: 'Cadáver de Aventureiro', exact: true });
  const ouro = consulta.locator('input[data-moeda=gp]');
  await ouro.fill('37'); await ouro.blur();
  await consulta.getByRole('button', { name: /^Adicionar/ }).last().click();
  const itens = page.getByRole('dialog', { name: /Adicionar item a/ });
  for (const termo of ['espada longa', 'cota de malha', 'poção de cura']) {
    await page.getByPlaceholder('Digite ao menos 2 letras').fill(termo);
    await itens.getByRole('button', { name: /^Adicionar |^Selecionar / }).filter({ hasNotText: /selecionados/ }).first().click();
  }
  await itens.getByRole('button', { name: /Adicionar selecionados/ }).click();
  await expect(consulta.getByText('Espada longa')).toBeVisible();
  await expect(consulta.getByRole('button', { name: 'Distribuir tesouro' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('01-consulta-do-recipiente.png') });
  await consulta.getByRole('button', { name: 'Fechar', exact: true }).click();
  // cartão: sem listagem permanente, sem coleta manual, resumo no rodapé
  await expect(encontro.getByRole('button', { name: /^Coletar/ })).toHaveCount(0);
  await expect(encontro.getByText('Nenhum recipiente.')).toHaveCount(0);
  await expect(cartao.getByText(/3 tipos de itens/)).toBeVisible();
  await expect(encontro.getByText('Tesouro').locator('..').getByText('Nenhum')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('02-encontro-preparado.png') });
  // distribuir ANTES do combate, pelo menu do cartão e sem coleta prévia: só a espada longa e as moedas
  await cartao.getByRole('button', { name: 'Ações de Cadáver de Aventureiro' }).click();
  await page.getByRole('menuitem', { name: 'Distribuir tesouro' }).click();
  const dist = page.getByRole('dialog', { name: 'Distribuir tesouro', exact: true });
  await expect(dist.getByRole('row', { name: /Espada longa/ })).toBeVisible();
  await expect(dist.getByRole('row', { name: /Cota de malha/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('03-distribuir-antes-do-combate.png') });
  await dist.getByRole('button', { name: 'Retirar Cota de malha da operação' }).click();
  await dist.getByRole('button', { name: 'Retirar Poção de cura da operação' }).click();
  const alvo = dist.getByLabel('Destinatário de Espada longa');
  await alvo.selectOption({ index: 1 });
  await page.screenshot({ path: info.outputPath('04-distribuicao-parcial.png') });
  await dist.getByRole('button', { name: 'Confirmar distribuição' }).click();
  await expect(page.getByText('Tesouro distribuído.')).toBeVisible();
  // o recipiente foi descontado na hora: sobram a cota de malha e a poção, e as moedas seguiram a escolha (todos os personagens)
  await cartao.getByRole('button', { name: 'Consultar Cadáver de Aventureiro' }).click();
  await expect(consulta.getByText('Espada longa')).toHaveCount(0);
  await expect(consulta.getByText('Cota de malha')).toBeVisible();
  await expect(consulta.getByText('Poção de cura')).toBeVisible();
  await page.screenshot({ path: info.outputPath('05-recipiente-apos-distribuir.png') });
  await consulta.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(encontro.getByText('Preparado', { exact: true }).first()).toBeVisible();   // distribuir não inicia o encontro
});
