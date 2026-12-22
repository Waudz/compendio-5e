import { test, expect, startCreator, chooseFighter, completarGuerreira, equip, irEtapa, etapasNav, nameField, salvarParaFicha, abaDaFicha, acaoDoItem,
  leaveCreator, evidence, expectNoHorizontalOverflow, expectSingleScroll, expectInsidePanel, keyboardActivate, openEditor, isMobile, navigate, gerenciarPersonagens } from './helpers';

test('Ficha → gerenciar personagens → criador por etapas: atributos, escolhas de Guerreiro, pendências com atalho e salvamento incompleto', async ({ page }, info) => {
  await startCreator(page); await chooseFighter(page);
  await expect(page.getByRole('group', { name: /^Proficiências de Guerreiro/ }).getByRole('checkbox', { name: 'Acrobacia', exact: true })).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Detalhes: Guerreiro' })).toContainText('PV máximo: 14');
  await irEtapa(page, 'Atributos');
  await expect(page.getByRole('combobox', { name: 'Atributo str', exact: true })).toHaveValue('14');
  await expect(page.getByRole('combobox', { name: 'Atributo dex', exact: true })).toHaveValue('13');
  await irEtapa(page, 'Revisão');
  const pendentes = page.getByRole('region', { name: 'Escolhas pendentes' });
  await expect(pendentes).toContainText('Escolha o equipamento inicial.');
  await pendentes.getByRole('button', { name: 'Ir para Raça', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Raça', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText(/Rascunho incompleto salvo/)).toBeVisible();
  await expect(etapasNav(page)).toBeVisible();
  await expectNoHorizontalOverflow(page); await expectSingleScroll(page); await expectInsidePanel(page); await evidence(page, info, 'guerreiro');
});

test('equipamentos iniciais: sem confirmação, vão para o inventário da ficha', async ({ page }, info) => {
  await startCreator(page); await completarGuerreira(page);
  await salvarParaFicha(page);
  await abaDaFicha(page, 'Inventário').click();
  const inventario = page.getByRole('region', { name: 'Inventário do personagem' });
  await expect(inventario.getByRole('button', { name: 'Detalhes de Arco longo', exact: true })).toBeVisible();
  await expect(inventario.getByRole('button', { name: 'Detalhes de Armadura de couro', exact: true })).toBeVisible();
  await expect(inventario.getByRole('button', { name: 'Detalhes de Cota de malha', exact: true })).toHaveCount(0);
  await expectNoHorizontalOverflow(page); await expectSingleScroll(page); await evidence(page, info, 'equipamento-inventario');
});

test('inventário da ficha: adicionar, alterar quantidade, consultar detalhes, usar e descartar com confirmação', async ({ page }, info) => {
  await startCreator(page); await completarGuerreira(page); await salvarParaFicha(page);
  await abaDaFicha(page, 'Inventário').click();
  await page.getByRole('button', { name: 'Adicionar item', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Adicionar item do catálogo' }).fill('adaga');
  await page.getByRole('button', { name: 'Adicionar Adaga', exact: true }).click();
  await page.getByRole('button', { name: /^Adicionar \(\d+\)$/ }).click();
  const linha = page.getByRole('listitem', { name: 'Adaga', exact: true });
  await expect(linha.getByRole('spinbutton', { name: 'Quantidade: Adaga' })).toHaveValue('1');
  await acaoDoItem(page, 'Adaga', 'Alterar quantidade');
  await page.getByRole('dialog').getByRole('spinbutton', { name: 'Quantidade' }).fill('3');
  await page.getByRole('button', { name: 'Salvar quantidade' }).click();
  await expect(linha.getByRole('spinbutton', { name: 'Quantidade: Adaga' })).toHaveValue('3');
  // grade: imagens quadradas, cartões da mesma largura e rodapés alinhados na linha
  await page.getByRole('button', { name: 'Ver em grade', exact: true }).click();
  const medidas = await page.locator('.ficha-itens.grade .item-cartao').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(), i = e.querySelector('.item-imagem')!.getBoundingClientRect(), p = e.querySelector('.item-rodape')!.getBoundingClientRect(); return { w: Math.round(r.width), topo: Math.round(r.top), iw: i.width, ih: i.height, rodape: Math.round(p.bottom) }; }));
  expect(medidas.length).toBeGreaterThan(3);
  for (const m of medidas) {
    expect(Math.abs(m.iw - m.ih * 4 / 3)).toBeLessThanOrEqual(2); expect(Math.abs(m.w - medidas[0].w)).toBeLessThanOrEqual(1);
    for (const outro of medidas.filter(x => x.topo === m.topo)) expect(Math.abs(outro.rodape - m.rodape)).toBeLessThanOrEqual(1);
  }
  await expectNoHorizontalOverflow(page); await evidence(page, info, 'inventario-grade');
  await page.getByRole('button', { name: 'Adicionar item', exact: true }).click();
  // O consumo é exercitado com um consumível mundano.
  await page.getByRole('searchbox', { name: 'Adicionar item do catálogo' }).fill('antitoxina');
  await page.getByRole('button', { name: /^Adicionar Antitoxina/i }).click();
  await page.getByRole('button', { name: /^Adicionar \(\d+\)$/ }).click();
  const pocao = (await page.getByRole('listitem', { name: /^antitoxina/i }).getAttribute('aria-label'))!;
  await acaoDoItem(page, pocao, 'Usar');
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar consumo' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('listitem', { name: pocao, exact: true })).toHaveCount(0);
  await acaoDoItem(page, 'Adaga', 'Descartar');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(linha).toBeVisible();
  await acaoDoItem(page, 'Adaga', 'Descartar');
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(linha).toHaveCount(0);
  await expect(page.getByTestId('estado-salvamento')).toHaveText('Tudo salvo.');
  await acaoDoItem(page, 'Arco longo', 'Ver detalhes');
  // no computador os detalhes abrem no painel lateral; no celular, numa janela
  const detalhes = page.getByRole('dialog', { name: 'Arco longo', exact: true }).or(page.getByRole('complementary', { name: 'Painel de consulta' }));
  await expect(detalhes).toBeVisible();
  await expect(detalhes.getByText('Dano', { exact: true })).toBeVisible();
  await expect(detalhes.getByText('Peso', { exact: true })).toBeVisible();
  await expect(detalhes.getByRole('button', { name: /Abrir no Compêndio/ })).toHaveCount(0);
  await expectNoHorizontalOverflow(page); await evidence(page, info, 'item-detalhes-completos');
});

test('alterações não salvas: cancelar preserva e descartar encerra a ficha', async ({ page }) => {
  await startCreator(page); await nameField(page).fill('Rascunho E2E');
  await leaveCreator(page);
  const dialog = page.getByRole('alertdialog', { name: 'Alterações não salvas', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(dialog).toBeHidden();
  await expect(nameField(page)).toHaveValue('Rascunho E2E');
  await leaveCreator(page);
  await dialog.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await expect(dialog).toBeHidden(); await expect(nameField(page)).toBeHidden();
});

test('alterações não salvas: salvar pelo diálogo, reabrir e cancelar a edição volta à ficha', async ({ page }) => {
  await startCreator(page); await chooseFighter(page); await leaveCreator(page);
  await page.getByRole('alertdialog', { name: 'Alterações não salvas', exact: true }).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await gerenciarPersonagens(page);
  await page.getByRole('button', { name: /^Guerreira E2E/ }).click();
  await expect(page.getByTestId('ficha-guiada-leitura')).toBeVisible();
  await openEditor(page);
  await expect(nameField(page)).toHaveValue('Guerreira E2E');
  await irEtapa(page, 'Classe e nível');
  await page.getByRole('button', { name: /^Proficiências de Guerreiro/ }).click(); await expect(page.getByRole('group', { name: /^Proficiências de Guerreiro/ }).getByRole('checkbox', { name: 'Atletismo', exact: true })).toBeChecked();
  await expect(page.getByText('Alterações não salvas.', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByTestId('ficha-guiada-leitura')).toBeVisible();
  // o botão Voltar do navegador também sai da edição
  await openEditor(page); await page.goBack();
  await expect(page.getByTestId('ficha-guiada-leitura')).toBeVisible();
});

test('subir de nível: fluxo próprio com comparação, sem refazer a criação', async ({ page }, info) => {
  await startCreator(page); await completarGuerreira(page); await salvarParaFicha(page);
  await page.getByRole('button', { name: 'Mais ações do personagem', exact: true }).click(); await page.getByRole('button', { name: 'Subir de nível', exact: true }).click();
  const passos = page.getByRole('navigation', { name: 'Etapas da subida de nível' });
  await expect(passos).toBeVisible();
  await expect(etapasNav(page)).toHaveCount(0);
  await expect(page.getByText('Nível 2', { exact: true })).toBeVisible();
  await evidence(page, info, 'subir-nivel-inicio');
  const ir = async (nome: string) => {
    const compacto = passos.getByRole('combobox');
    if (await compacto.isVisible()) await compacto.selectOption({ label: (await compacto.locator('option').allTextContents()).find(t => t.startsWith(nome))! });
    else await passos.getByRole('button', { name: new RegExp('^' + nome) }).click();
  };
  await ir('Revisão');
  await expect(page.getByRole('table')).toContainText('PV máximos');
  await expectNoHorizontalOverflow(page); await expectSingleScroll(page); await evidence(page, info, 'subir-nivel-revisao');
  await page.getByRole('button', { name: 'Confirmar nível 2', exact: true }).click();
  await expect(page.getByTestId('ficha-guiada-leitura')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resumo do personagem' }).getByText('Nível 2', { exact: true })).toBeVisible();
});

test('teclado: identidade em ordem e etapas ativadas sem mouse', async ({ page }, info) => {
  await startCreator(page);
  await nameField(page).focus(); await page.keyboard.type('Teclado E2E');
  // depois do nome vem o controle de visibilidade do nome, e só então a alcunha
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch', { name: 'Jogadores veem Nome do personagem', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Alcunha', exact: true })).toBeFocused();
  // o retrato vem antes do nome: os controles dele são alcançados voltando
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.campo-retrato summary')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Trocar retrato', exact: true })).toBeFocused();   // os ícones abaixo do retrato também
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByLabel('Arquivo do retrato')).toBeFocused();   // o envio de retrato funciona sem mouse
  // a navegação das etapas se adapta à largura do PAINEL (não da janela): a 700 px o celular já mostra a coluna de etapas
  if (await etapasNav(page).getByRole('combobox').isHidden()) {
    await keyboardActivate(page, etapasNav(page).getByRole('button', { name: /^Raça/ }));
    await keyboardActivate(page, page.getByRole('radio', { name: /^Humano(?! Variante)/ }));
    await expect(page.getByRole('radio', { name: 'Humano', exact: true })).toBeFocused();
  } else {
    await etapasNav(page).getByRole('combobox').focus(); await expect(etapasNav(page).getByRole('combobox')).toBeFocused();
  }
  await evidence(page, info, 'teclado');
});

test('menus continuam preservando a posição do criador', async ({ page }) => {
  await startCreator(page); await nameField(page).fill('Posição E2E'); await irEtapa(page, 'Origem');
  if (!isMobile(page)) {
    // sair com alterações não salvas pede confirmação; cancelar mantém o criador na mesma etapa
    await navigate(page, 'Diário');
    await page.getByText('Esta aba tem alterações que serão perdidas').locator('..').getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Origem' })).toBeVisible();
  }
  await equip(page);
});
