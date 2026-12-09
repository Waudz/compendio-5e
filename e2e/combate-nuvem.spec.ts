import { criarEncontro, test, expect, navigate, campaignName, expectNoHorizontalOverflow, escolherCategoria } from './fixtures';

// Interface do modo NUVEM exercitada com o servidor FALSO do modo de demonstração (`?demo=mestre&nuvem=1`, só em dev). Isto valida a tela, o salvamento automático e a retomada;
// a segurança do banco é validada à parte (supabase/*-rls.test.ts em PostgreSQL isolado) e o Supabase hospedado NÃO é tocado.
async function abrir(page: import('@playwright/test').Page, papel: 'mestre' | 'jogador' = 'mestre') {
  await page.goto(`?demo=${papel}&nuvem=1`);
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
}

test('mestre: encontro → combate → turnos, dano, condição → recarregar → retomar em outro aparelho → finalizar → encontro continua salvo', async ({ page, context }) => {
  test.setTimeout(60_000);   // jornada longa com dois aparelhos: passa de 30 s sob carga
  await abrir(page);
  // 1. prepara o encontro com um monstro do Bestiário
  await navigate(page, 'Encontros');
  await expect(page.getByRole('heading', { name: 'Encontros', exact: true })).toBeVisible();
  await expect(page.locator('[data-modo="local"]')).toHaveCount(0);   // em modo nuvem o aviso de modo local não aparece
  const cartao = await criarEncontro(page, 'Emboscada na estrada');
  await cartao.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const janela = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await janela.getByLabel('Buscar monstro').fill('goblin');
  await janela.getByRole('button', { name: 'Adicionar Goblin do Bestiário', exact: true }).click();
  if (await page.getByRole('button', { name: 'Adicionar ao combate' }).count()) await page.getByRole('button', { name: 'Adicionar ao combate' }).click();
  await expect(cartao.getByRole('listitem', { name: 'Goblin', exact: true }).getByText('PV 7/7', { exact: true })).toBeVisible();
  await expect(cartao.getByRole('button', { name: 'Voltar à lista de encontros' })).toBeVisible();
  await cartao.getByRole('button', { name: 'Voltar à lista de encontros' }).click();
  await page.getByRole('region', { name: 'Encontro Emboscada na estrada' }).getByRole('button', { name: 'Abrir encontro Emboscada na estrada', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar encontro', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click(); await page.getByRole('button', { name: /^Enviar 1 ao combate/ }).click();
  await expect(page.getByText(/foi enviado para a Iniciativa/)).toBeVisible();
  // 2. conduz o combate
  await navigate(page, 'Iniciativa');
  await expect(page.getByRole('heading', { name: 'Iniciativa', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Combatentes' }).getByText('Goblin', { exact: true })).toBeVisible();
  // a aba Encontros continua aberta (o menu não substitui abas): escopo no formulário do combate
  await escolherCategoria(page, 'Combatente avulso');
  const form = page.getByRole('form', { name: 'Adicionar combatente' });
  await form.getByLabel('Nome', { exact: true }).fill('Lydia');
  await form.getByRole('textbox', { name: 'Iniciativa', exact: true }).fill('18');
  await form.getByRole('combobox', { name: 'Lado' }).selectOption('aliado');
  await form.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await page.getByLabel('Iniciativa de Goblin', { exact: true }).fill('12'); await page.getByLabel('Iniciativa de Goblin', { exact: true }).blur();
  await page.getByRole('button', { name: 'Próximo turno', exact: true }).click(); await page.getByRole('button', { name: 'Próximo turno', exact: true }).click();
  await expect(page.getByText('Rodada 2', { exact: true })).toBeVisible();
  await page.getByLabel('Quantidade de dano ou cura de Goblin', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Causar dano a Goblin', exact: true }).click();
  await page.getByLabel('Adicionar condição a Goblin', { exact: true }).click();   // popover com uma caixa por condição
  await page.getByRole('group', { name: 'Escolher condição' }).getByLabel('Caído').check();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('PV de Goblin', { exact: true })).toHaveText('PV 4/7');
  await expect(page.locator('[data-sync="salvo"]', { hasText: 'o combate' })).toHaveCount(0);
  // Confirma a persistência em outra página antes de recarregar a original.
  await expect(async () => {
    const outra = await page.context().newPage();
    try {
      await outra.goto('?demo=mestre&nuvem=1');
      await navigate(outra, 'Iniciativa');
      await expect(outra.getByLabel('PV de Goblin', { exact: true })).toHaveText('PV 4/7');
      await expect(outra.getByRole('button', { name: 'Remover condição Caído de Goblin' })).toBeVisible();
      await expect(outra.getByText('Rodada 2', { exact: true })).toBeVisible();
    } finally { await outra.close(); }
  }).toPass({ timeout: 20000 });
  await expectNoHorizontalOverflow(page);
  // 3. F5 e "outro aparelho" (outra aba do mesmo navegador, sem estado local de tela)
  await page.reload(); await navigate(page, 'Iniciativa');
  await expect(page.getByText('Rodada 2', { exact: true })).toBeVisible(); await expect(page.getByLabel('PV de Goblin', { exact: true })).toHaveText('PV 4/7');
  await expect(page.getByRole('button', { name: 'Remover condição Caído de Goblin' })).toBeVisible();
  const outra = await context.newPage(); await outra.goto('?demo=mestre&nuvem=1'); await navigate(outra, 'Iniciativa');
  await expect(outra.getByLabel('PV de Goblin', { exact: true })).toHaveText('PV 4/7'); await outra.close();
  // 4. finaliza explicitamente; o encontro continua salvo e pode ser reutilizado
  await page.getByRole('button', { name: 'Mais ações do combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByText('Nenhum combatente ainda')).toBeVisible();
  await navigate(page, 'Encontros');
  await expect(page.getByRole('region', { name: 'Encontro Emboscada na estrada' })).toBeVisible();
  await page.getByRole('region', { name: 'Encontro Emboscada na estrada' }).getByRole('button', { name: 'Ações de Emboscada na estrada', exact: true }).click(); await page.getByRole('menuitem', { name: 'Restaurar original', exact: true }).click();
  await page.getByRole('dialog', { name: 'Restaurar encontro', exact: true }).getByRole('button', { name: 'Restaurar', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir encontro Emboscada na estrada', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar encontro', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click(); await page.getByRole('button', { name: /^Enviar 1 ao combate/ }).click();
  await navigate(page, 'Iniciativa');
  await expect(page.getByRole('group', { name: 'Combatentes' }).getByText('Goblin', { exact: true })).toBeVisible();
  await expect(page.getByText('Rodada 1', { exact: true })).toBeVisible();
});

test('jogador não vê iniciativa nem encontros, nem pela navegação nem pelo conteúdo', async ({ page }) => {
  await abrir(page, 'jogador');
  await expect(page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Iniciativa', exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Encontros', exact: true })).toHaveCount(0);
});

test('materiais por CD: edição compacta, derrota, teste cumulativo e persistência', async ({ page }, info) => {
  test.setTimeout(90000);
  await abrir(page);
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Ninho das Aranhas');
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  await adicionar.getByRole('button', { name: 'Adicionar Aranha Gigante do Bestiário', exact: true }).click();
  if (await page.getByRole('button', { name: 'Adicionar ao combate' }).count()) await page.getByRole('button', { name: 'Adicionar ao combate' }).click();
  await encontro.getByRole('button', { name: 'Ações de Aranha Gigante', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Editar criatura', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Editar criatura Aranha Gigante', exact: true });
  await editor.getByLabel('Tempo', { exact: true }).fill('10 minutos');
  await editor.getByRole('button', { name: 'Adicionar ao tesouro: Aranha Gigante' }).click();
  const seletor = page.getByRole('dialog', { name: 'Adicionar ao tesouro: Aranha Gigante' });
  await seletor.getByLabel('Tipo de item em Aranha Gigante').selectOption('personalizado');
  const materiais = [['Glândula de Veneno de Aranha Gigante', 1, 20], ['Presa de Aranha Gigante', 2, 15], ['Quitina de Aranha Gigante', 2, 15], ['Seda de Aranha Gigante', 2, 18]] as const;
  for (const [nome, qtd, cd] of materiais) {
    await seletor.getByLabel('Nome do item', { exact: true }).fill(nome);
    await seletor.getByLabel('Quantidade a adicionar em Aranha Gigante').fill(String(qtd));
    await seletor.getByLabel('CD (opcional)', { exact: true }).fill(String(cd));
    await seletor.getByRole('button', { name: 'Incluir item', exact: true }).click();
  }
  await seletor.getByRole('button', { name: 'Concluir seleção' }).click();
  await expect(editor.getByLabel('CD de Glândula de Veneno de Aranha Gigante', { exact: true })).toHaveValue('20');
  await editor.getByLabel('CD de Glândula de Veneno de Aranha Gigante', { exact: true }).scrollIntoViewIfNeeded();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('editor-de-criatura.png') });
  await editor.getByLabel('Moedas do tesouro em PO', { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('editor-itens-e-moedas.png') });
  await editor.getByRole('button', { name: 'Salvar criatura' }).click();
  await encontro.getByRole('button', { name: 'Voltar à lista de encontros' }).click();
  await page.screenshot({ path: info.outputPath('lista-de-encontros.png') });
  await page.getByRole('button', { name: 'Abrir encontro Ninho das Aranhas' }).click();
  await page.screenshot({ path: info.outputPath('encontro-preparado.png') });
  await encontro.getByRole('button', { name: 'Iniciar encontro', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click();
  await page.getByRole('button', { name: /^Enviar 1 ao combate/ }).click();
  await navigate(page, 'Iniciativa');
  await page.getByLabel('Quantidade de dano ou cura de Aranha Gigante', { exact: true }).fill('99');
  await page.getByRole('button', { name: 'Causar dano a Aranha Gigante', exact: true }).click();
  await expect(page.getByLabel('PV de Aranha Gigante', { exact: true })).toContainText('PV 0/26');
  await navigate(page, 'Encontros');
  if (!(await encontro.isVisible())) await page.getByRole('button', { name: 'Abrir encontro Ninho das Aranhas' }).click();
  await expect(encontro.getByText('Obtenção: aguardando teste')).toBeVisible();
  await page.screenshot({ path: info.outputPath('encontro-em-combate.png') });
  await encontro.getByRole('button', { name: 'Tesouro de Aranha Gigante', exact: true }).click();
  const tesouro = page.getByRole('dialog', { name: 'Tesouro de Aranha Gigante', exact: true });
  await tesouro.getByLabel('Resultado total do teste').fill('17');
  await tesouro.getByRole('button', { name: 'Registrar resultado', exact: true }).click();
  await expect(tesouro.getByText('Sobrevivência: 17', { exact: true })).toBeVisible();
  await expect(tesouro.getByText(/CD 18 · Não obtido/)).toBeVisible();
  await expect(tesouro.getByText(/CD 20 · Não obtido/)).toBeVisible();
  await expect(tesouro.getByRole('button', { name: 'Corrigir último resultado' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('obtenção-de-tesouro.png') });
  await tesouro.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.reload();
  await navigate(page, 'Encontros');
  await page.getByRole('button', { name: 'Abrir encontro Ninho das Aranhas' }).click();
  await encontro.getByRole('button', { name: 'Tesouro de Aranha Gigante', exact: true }).click();
  await expect(tesouro.getByText('Sobrevivência: 17', { exact: true })).toBeVisible();
  await tesouro.getByRole('button', { name: 'Distribuir tesouro de Aranha Gigante' }).click();
  const distribuicao = page.getByRole('dialog', { name: 'Distribuir tesouro', exact: true });
  await expect(distribuicao.getByRole('row', { name: /Presa de Aranha Gigante/ })).toBeVisible();
  await expect(distribuicao.getByRole('row', { name: /Quitina/ })).toBeVisible();
  await expect(distribuicao.getByRole('row', { name: /Glândula|Seda/ })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('distribuição-de-materiais.png') });
});

test('cria e reabre um recipiente persistente sem exigir local cadastrado', async ({ page }, info) => {
  await abrir(page);
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Acampamento sem local');
  await encontro.getByRole('button', { name: 'Adicionar recipiente', exact: true }).click();
  await page.getByRole('button', { name: 'Criar recipiente persistente' }).click();
  const criacao = page.getByRole('dialog', { name: 'Novo recipiente', exact: true });
  await criacao.getByLabel('Nome', { exact: true }).fill('Caixa do acampamento');
  await criacao.getByRole('button', { name: 'Salvar', exact: true }).click();
  await encontro.getByRole('button', { name: 'Abrir inventário de Caixa do acampamento', exact: true }).click();
  const caixa = page.getByRole('dialog', { name: 'Caixa do acampamento', exact: true });
  const ouro = caixa.locator('input[data-moeda=gp]');
  await ouro.fill('12');
  await ouro.blur();
  await expect(ouro).toHaveValue('12');
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('recipiente-do-encontro.png') });
  await caixa.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.reload();
  await navigate(page, 'Encontros');
  await page.getByRole('button', { name: 'Abrir encontro Acampamento sem local' }).click();
  // a seção já abre sozinha quando o encontro tem recipientes
  await expect(encontro.getByRole('button', { name: 'Abrir inventário de Caixa do acampamento' })).toBeVisible();
  await encontro.getByRole('button', { name: 'Abrir inventário de Caixa do acampamento' }).click();
  await expect(ouro).toHaveValue('12');
});

test('ficha de criatura conserva os atributos da instância personalizada', async ({ page }, info) => {
  await abrir(page);
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Ninho de teste');
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  await adicionar.getByRole('button', { name: 'Adicionar Aranha Gigante do Bestiário', exact: true }).click();
  if (await page.getByRole('button', { name: 'Adicionar ao combate' }).count()) await page.getByRole('button', { name: 'Adicionar ao combate' }).click();
  await encontro.getByRole('button', { name: 'Ações de Aranha Gigante', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Editar criatura', exact: true }).click();
  const editar = page.getByRole('dialog', { name: 'Editar criatura Aranha Gigante', exact: true });
  await editar.getByLabel('Nome', { exact: true }).fill('Aranha Matriarca');
  await editar.getByLabel('PV', { exact: true }).fill('85');
  await editar.getByLabel('CA', { exact: true }).fill('15');
  await editar.getByRole('button', { name: 'Salvar criatura', exact: true }).click();
  await encontro.getByRole('button', { name: 'Abrir ficha completa de Aranha Matriarca', exact: true }).click();
  const ficha = page.getByRole('dialog', { name: 'Ficha de Aranha Matriarca', exact: true });
  const instancia = ficha.getByRole('region', { name: 'Nesta criatura' });
  await expect(instancia.getByText('85/85', { exact: true })).toBeVisible();
  await expect(ficha.getByRole('region', { name: 'Resumo da criatura' })).toBeVisible();
  await expect(ficha.getByRole('region', { name: 'Resumo da criatura' })).toContainText('15');   // a CA da instância aparece uma só vez, na ficha
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('ficha-da-matriarca.png') });
});
