import { criarEncontro, test, expect, navigate, campaignName, expectNoHorizontalOverflow, comecarCombate, consultaAberta, fecharConsulta } from './fixtures';

// Cenário fictício "Ninho das Aranhas" no modo nuvem de demonstração (servidor FALSO, só dev): nada toca produção nem campanhas reais.
// Valida a tela e o fluxo; a movimentação real (RLS, entrega a fichas) é do servidor e fica nos testes SQL isolados (supabase/*.test.ts).
async function abrir(page: import('@playwright/test').Page) {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
}

test('Ninho das Aranhas: preparar, distribuir antes do combate, combater, obter materiais e distribuir', async ({ page }, info) => {
  test.setTimeout(180_000);
  const mobile = (page.viewportSize()?.width ?? 1440) <= 700;   // no celular a janela não é redimensionada
  await abrir(page);
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Ninho das Aranhas');
  // três Aranhas Gigantes
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await adicionar.getByLabel('Quantidade').first().fill('3');
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  await page.screenshot({ path: info.outputPath('00-seletor-de-criaturas.png') });
  await adicionar.getByRole('button', { name: 'Consultar Aranha Gigante', exact: true }).click();   // nome e imagem consultam; o botão + adiciona
  const previa = page.getByRole('dialog', { name: 'Ficha de Aranha Gigante', exact: true });
  await expect(previa.getByText('Aranha Gigante', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('00b-consulta-no-seletor.png') });
  await previa.getByRole('button', { name: 'Fechar', exact: true }).click();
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
  await editor.getByLabel('Exigir testes de obtenção (opcional)').check();   // o tempo e o teste só aparecem com a obtenção por teste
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
  const consulta = consultaAberta(page);
  const ouro = consulta.locator('input[data-moeda=gp]');
  await ouro.fill('37'); await ouro.blur();
  await consulta.getByRole('button', { name: /^Adicionar/ }).last().click();
  const itens = page.getByRole('dialog', { name: /Adicionar item a/ });
  for (const termo of ['espada longa', 'cota de malha', 'poção de cura']) {
    await page.getByPlaceholder('Pesquisar no catálogo').fill(termo);
    await itens.getByRole('button', { name: /^Adicionar [^(]/ }).first().click();
  }
  await itens.getByRole('button', { name: /^Adicionar \(\d+\)$/ }).click();
  await expect(consulta.getByText('Espada longa')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('01-consulta-do-recipiente.png') });
  // o painel rola por inteiro e nada vaza na horizontal
  expect(await consulta.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBeTruthy();
  await page.screenshot({ path: info.outputPath('01b-grade-rolada-1366.png') });
  await fecharConsulta(page);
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
  await dist.getByRole('button', { name: 'Ações de Cota de malha', exact: true }).click(); await page.getByRole('menuitem', { name: 'Remover da distribuição' }).click();
  await dist.getByRole('button', { name: 'Ações de Poção de cura', exact: true }).click(); await page.getByRole('menuitem', { name: 'Remover da distribuição' }).click();
  const alvo = dist.getByLabel('Destinatário de Espada longa');
  await alvo.selectOption({ index: 1 });
  await page.screenshot({ path: info.outputPath('04-distribuicao-parcial.png') });
  // distribuição coletiva das moedas: "Selecionar todos" marca todo mundo e a divisão fica igual para cada personagem
  const quem = dist.getByRole('group', { name: 'Quem recebe moedas' });
  await dist.getByRole('button', { name: 'Selecionar todos os destinatários' }).click();
  const caixas = quem.getByRole('checkbox');
  for (let i = 0, n = await caixas.count(); i < n; i++) await expect(caixas.nth(i)).toBeChecked();
  await expect(dist.getByRole('status').filter({ hasText: 'Cada personagem' })).toBeVisible();
  await expect(dist.getByRole('button', { name: 'Limpar destinatários' })).toBeVisible();
  await dist.getByRole('button', { name: 'Confirmar distribuição' }).click();
  await expect(page.getByText('Tesouro distribuído.')).toBeVisible();
  // o recipiente foi descontado na hora: sobram a cota de malha e a poção, e as moedas seguiram a escolha (todos os personagens)
  await cartao.getByRole('button', { name: 'Consultar Cadáver de Aventureiro' }).click();
  await expect(consulta.getByText('Espada longa')).toHaveCount(0);
  await expect(consulta.getByText('Cota de malha')).toBeVisible();
  await expect(consulta.getByText('Poção de cura')).toBeVisible();
  await page.screenshot({ path: info.outputPath('05-recipiente-apos-distribuir.png') });
  await fecharConsulta(page);
  await expect(encontro.getByText('Preparado', { exact: true }).first()).toBeVisible();   // distribuir não inicia o encontro
  // ficha completa: abre na Ficha, Tesouro e Notas são abas; nome e imagem abrem a mesma consulta
  // computador: no painel de consulta, ao lado do encontro; celular: como página, com Voltar
  const matriarca = encontro.getByRole('listitem', { name: 'Aranha Matriarca', exact: true });
  const ficha = consultaAberta(page);
  const fecharFicha = async () => {
    if (mobile) await page.locator('.mobile-topbar').getByRole('button', { name: 'Voltar', exact: true }).click();
    else await ficha.getByRole('button', { name: 'Fechar consulta', exact: true }).click();
    await expect(encontro).toBeVisible();
  };
  await matriarca.getByRole('button', { name: 'Abrir ficha completa de Aranha Matriarca' }).click();
  await expect(ficha.getByText('85 / 85')).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Tesouro', exact: true })).toBeVisible();
  await ficha.getByRole('button', { name: 'Notas', exact: true }).click();
  await ficha.getByLabel('Notas do mestre').fill('Foge para o teto com menos de 20 PV.');
  await ficha.getByLabel('Notas do mestre').blur();
  await page.screenshot({ path: info.outputPath('06-ficha-notas.png') });
  await fecharFicha();
  await matriarca.locator('.retrato-abrir').click();   // a imagem abre a mesma consulta
  await expect(ficha.getByText('85 / 85')).toBeVisible();
  await ficha.getByRole('button', { name: 'Notas', exact: true }).click();
  await expect(page.getByLabel('Notas do mestre')).toHaveValue('Foge para o teto com menos de 20 PV.');
  await fecharFicha();
  // combate: envia, derrota todas
  await encontro.getByRole('button', { name: 'Iniciar encontro', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click();
  await navigate(page, 'Iniciativa');
  await comecarCombate(page);
  for (const n of ['Aranha Matriarca', 'Aranha Gigante 2', 'Aranha Gigante 3']) {
    await page.getByLabel(`Quantidade de dano ou cura de ${n}`, { exact: true }).fill('99');
    await page.getByRole('button', { name: `Causar dano a ${n}`, exact: true }).click();
    await expect(page.getByLabel(`PV de ${n}`, { exact: true })).toContainText('PV 0/');
  }
  await page.screenshot({ path: info.outputPath('07-iniciativa-derrotadas.png') });
  await navigate(page, 'Encontros');
  if (!(await encontro.isVisible())) await page.getByRole('button', { name: 'Abrir encontro Ninho das Aranhas' }).click();
  await expect(matriarca.getByText('Obtenção: aguardando teste')).toBeVisible();
  // obtenção individual por teste (CD 15, 18 e 20): resultado 19 libera presas e seda, mas não a glândula
  await matriarca.getByRole('button', { name: 'Tesouro de Aranha Matriarca', exact: true }).click();
  const tesouro = page.getByRole('dialog', { name: 'Tesouro de Aranha Matriarca', exact: true });   // o tesouro da criatura abre numa janela
  await tesouro.getByLabel('Resultado total do teste').fill('19');
  await tesouro.getByRole('button', { name: 'Registrar resultado', exact: true }).click();
  await expect(tesouro.getByText('Não obtido', { exact: true })).toHaveCount(1);   // só a glândula (CD 20)
  await page.screenshot({ path: info.outputPath('08-obtencao-materiais.png') });
  // distribuição individual da criatura: só o obtido
  await tesouro.getByRole('button', { name: 'Distribuir tesouro de Aranha Matriarca' }).click();
  const dMat = page.getByRole('dialog', { name: 'Distribuir tesouro', exact: true });
  await expect(dMat.getByRole('row', { name: /Presa de Aranha/ })).toBeVisible();
  await expect(dMat.getByRole('row', { name: /Seda de Aranha/ })).toBeVisible();
  await expect(dMat.getByRole('row', { name: /Glândula/ })).toHaveCount(0);
  await dMat.getByLabel('Destinatário geral').selectOption({ index: 1 });
  await dMat.getByRole('button', { name: 'Confirmar distribuição' }).click();
  await expect(page.getByText('Tesouro distribuído.')).toBeVisible();
  if (await tesouro.isVisible()) await tesouro.getByRole('button', { name: 'Fechar', exact: true }).click();
  // abrir o tesouro numa janela já fecha a ficha do painel (computador) ou volta ao encontro (celular)
  await expect(encontro).toBeVisible();
  // (a distribuição coletiva pela janela do encontro tem teste próprio na frente de distribuição)
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('11-encontro-final.png') });
  // meia tela e janelas estreitas: nada vaza na horizontal
  if (!mobile) await page.setViewportSize({ width: 960, height: 800 });
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('12-meia-tela.png') });
  await cartao.getByRole('button', { name: 'Consultar Cadáver de Aventureiro' }).click();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('13-meia-tela-consulta.png') });
});
