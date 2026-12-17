import type { Locator, Page, TestInfo } from '@playwright/test';
import { test, expect, openDemo, navigate, expectNoHorizontalOverflow } from '../fixtures';
export { test, expect, navigate, expectNoHorizontalOverflow };
export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 700;
export const etapasNav = (page: Page) => page.getByRole('navigation', { name: 'Etapas do personagem' });
export const nameField = (page: Page) => page.getByRole('textbox', { name: 'Nome do personagem', exact: true });

/** Vai a uma etapa: pela coluna de etapas (painel largo) ou pelo seletor compacto (painel estreito). */
export async function irEtapa(page: Page, nome: string) {
  const nav = etapasNav(page);
  await expect(nav).toBeVisible();
  const compacto = nav.getByRole('combobox');
  if (await compacto.isVisible()) {
    const rotulo = (await compacto.locator('option').allTextContents()).find(t => t.startsWith(nome));
    expect(rotulo, `etapa ${nome}`).toBeTruthy();
    await compacto.selectOption({ label: rotulo! });
  } else await nav.getByRole('button', { name: new RegExp('^' + nome) }).click();
  await expect(page.locator('.etapas-conteudo').filter({ visible: true }).first()).toBeVisible();
}
export async function gerenciarPersonagens(page: Page) {
  await navigate(page, 'Ficha');
  await page.getByRole('button', { name: 'Gerenciar personagens', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Gerenciar personagens', exact: true })).toBeVisible();
}
export async function startCreator(page: Page) {
  await openDemo(page, 'jogador');
  await gerenciarPersonagens(page);
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Criar aventureiro', exact: true }).click();
  await expect(nameField(page)).toBeVisible();
  await expect(etapasNav(page)).toBeVisible();
  await expect(page.getByRole('note').filter({ hasText: 'Armazenamento' })).toContainText('experimental');
}
/** Escolhe uma opção, reabrindo a lista quando a etapa já mostra só o resumo. */
export async function escolher(page: Page, grupo: 'Raça' | 'Classe' | 'Origem', nome: RegExp) {
  const alterar = page.getByRole('button', { name: 'Alterar ' + grupo.toLocaleLowerCase('pt-BR'), exact: true });
  const lista = page.getByRole('radiogroup', { name: grupo, exact: true });
  await expect(alterar.or(lista)).toBeVisible();
  if (await alterar.isVisible()) await alterar.click();
  const alvo = lista.getByRole('radio', { name: nome });
  if (grupo === 'Raça' && !(await alvo.count())) {   // sub-raça: primeiro a raça, depois a variante ao lado
    await lista.getByRole('radio', { name: new RegExp(nome.source.split(' ')[0]) }).click();
    await page.getByRole('radiogroup', { name: /^(Sub-raça|Variante)$/ }).getByRole('radio', { name: nome }).click();
    return;
  }
  await alvo.click();
}
/** Um personagem novo começa sem raça, classe nem origem. */
export async function escolherBasico(page: Page) {
  for (const [etapa, opcao] of [['Raça', /^Anão da Colina/], ['Classe', /^Guerreiro/], ['Origem', /^Acólito/]] as const) {
    await irEtapa(page, etapa);
    await escolher(page, etapa, opcao);
  }
}
export async function chooseFighter(page: Page) {
  await nameField(page).fill('Guerreira E2E');
  await escolherBasico(page);
  await irEtapa(page, 'Atributos');
  // Reduzir antes de aumentar: compra de pontos é validada a cada mudança real.
  await page.getByRole('combobox', { name: 'Atributo str', exact: true }).selectOption('14');
  await page.getByRole('combobox', { name: 'Atributo dex', exact: true }).selectOption('13');
  for (const [a, v] of [['con', '14'], ['int', '10'], ['wis', '12']]) await page.getByRole('combobox', { name: 'Atributo ' + a, exact: true }).selectOption(v);
  await irEtapa(page, 'Classe');
  const prof = page.getByRole('group', { name: /^Proficiências de Guerreiro/ });
  await prof.getByRole('checkbox', { name: 'Atletismo', exact: true }).check();
  await prof.getByRole('checkbox', { name: 'Percepção', exact: true }).check();
  await page.getByRole('radiogroup', { name: /Fighting Style|Estilo de luta/i }).getByRole('radio', { name: /Defesa/ }).check();
}
/** Equipamento da classe (alternativa 1 do primeiro grupo e espada longa nas armas marciais). */
export async function equip(page: Page) {
  await irEtapa(page, 'Equipamentos iniciais');
  if (await page.getByText('Escolha a classe e a origem para ver o equipamento.').isVisible()) { await escolherBasico(page); await irEtapa(page, 'Equipamentos iniciais'); }
  const equipment = page.getByRole('region', { name: 'Equipamento inicial da classe', exact: true });
  await equipment.getByRole('group', { name: /^Escolha 1 de/ }).getByRole('radio').nth(1).check();
  const vagas = equipment.getByRole('button', { name: /^Escolher / });
  while (await vagas.count()) {
    await vagas.first().click();
    const janela = page.getByRole('dialog');
    const espada = janela.locator('.item-inicial-consulta', { hasText: 'Espada longa' });
    await (await espada.count() ? espada : janela.locator('.escolha-item-lista .item-inicial-consulta')).first().click();
  }
}
/** Guerreira anã completa: escolhas de raça e origem, equipamento da classe e da origem. */
export async function completarGuerreira(page: Page) {
  await chooseFighter(page);
  await page.getByRole('textbox', { name: 'Nome do personagem', exact: true }).isVisible().catch(() => false);
  await irEtapa(page, 'Identidade');
  await page.getByRole('textbox', { name: 'Alcunha', exact: true }).fill('Escudo de Pedra');
  await page.getByRole('radio', { name: 'Nome e alcunha', exact: true }).check();
  await irEtapa(page, 'Raça');
  await page.getByRole('combobox', { name: 'Ferramenta dos anões', exact: true }).selectOption({ index: 1 });
  await irEtapa(page, 'Origem');
  const idiomas = page.getByRole('group', { name: /^Idiomas da origem/ });
  for (const indice of [0, 1]) await idiomas.getByRole('checkbox').nth(indice).check();
  await equip(page);
}
export async function salvarParaFicha(page: Page) {
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByTestId('ficha-guiada-leitura')).toBeVisible();
}
export const abaDaFicha = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: nome, exact: true });
export async function acaoDoItem(page: Page, item: string, acao: string) {
  await page.getByRole('button', { name: `Ações de ${item}`, exact: true }).click();
  await page.getByRole('menuitem', { name: acao, exact: true }).click();
}
export async function leaveCreator(page: Page) {
  // no celular o Voltar do topo recua uma etapa: sai-se pela barra inferior
  if (isMobile(page)) await page.getByRole('navigation', { name: 'Navegação mobile' }).getByRole('button', { name: 'Início', exact: true }).click();
  else {
    await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Início', exact: true }).click();
  }
}
/** Um personagem salvo reabre na ficha de jogo; a edição é uma ação explícita. */
export async function openEditor(page: Page) {
  const editar = page.getByRole('button', { name: 'Editar personagem', exact: true });
  await expect(editar.or(etapasNav(page)).first()).toBeVisible();
  // um só "Editar": o menu da ficha escolhe a parte; "Raça" abre o criador e o passo Identidade volta ao começo
  if (await editar.isVisible()) {
    await editar.click();
    await page.getByRole('menuitem', { name: 'Raça' }).click();
    await expect(etapasNav(page)).toBeVisible();
    await etapasNav(page).getByRole('button', { name: /^Identidade/ }).first().click();
  }
  await expect(etapasNav(page)).toBeVisible();
}
/** Nenhum controle do criador cortado pelas laterais do painel. */
export async function expectInsidePanel(page: Page, seletor = '.criador') {
  await expect.poll(() => page.locator(seletor).filter({ visible: true }).first().evaluate(root => {
    const limite = root.getBoundingClientRect();
    return [...root.querySelectorAll('input:not([type=file]), select, button, fieldset, nav, li')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.left < limite.left - 1 || r.right > limite.right + 1);
    }).map(el => ({ tag: el.tagName, text: el.textContent?.slice(0, 50) }));
  }), { message: 'Controles não devem ficar cortados nas laterais do painel' }).toEqual([]);
}
/** Uma única rolagem vertical por grupo: só o conteúdo da aba (ou a tela do celular) rola. */
export async function expectSingleScroll(page: Page) {
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.workspace *, .mobile-screen, .mobile-screen *')].filter(e => {
    if (!e.getClientRects().length || e.matches('textarea, .flexlayout__tabset_tabbar_inner')) return false;
    return /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1;
  }).filter(e => !e.matches('.content, .mobile-screen, .etapas-conteudo' /* o criador rola as etapas por dentro, com Anterior e Próxima fixos */)).map(e => String(e.className))), { message: 'Sem rolagens verticais aninhadas' }).toEqual([]);
}
export async function evidence(page: Page, info: TestInfo, name: string) {
  await info.attach(name, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await info.attach(`${name}-aria`, { body: await page.locator('body').ariaSnapshot(), contentType: 'text/plain' });
}
export async function keyboardActivate(page: Page, target: Locator) {
  await target.focus(); await expect(target).toBeFocused(); await page.keyboard.press('Enter');
}
