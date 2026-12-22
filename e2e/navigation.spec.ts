import { test, expect, openDemo, navigate, campaignName, escolherCategoria, criarEncontro, adicionarCriaturaAvulsa, fecharBusca, comecarCombate } from './fixtures';

for (const role of ['mestre', 'jogador'] as const) {
  test(`navegação ${role}: Diário, Perfil e retorno à campanha`, async ({ page }) => {
    await openDemo(page, role);
    await navigate(page, 'Diário');
    await expect(page.getByRole('heading', { name: 'Diário', exact: true })).toBeVisible();
    await expect(page.getByText('3ª Sessão — O Festival', { exact: true })).toBeVisible();
    await navigate(page, 'Perfil');
    await expect(page.getByRole('region', { name: 'Sessão', exact: true })).toBeVisible();
    await expect(page.getByText(`${role}@demo.local`, { exact: true }).first()).toBeVisible();
    await navigate(page, 'Início');
    await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  });
}

test('mestre usa iniciativa local, preserva PV e rodada ao recarregar', async ({ page }) => {
  await openDemo(page);
  await navigate(page, 'Iniciativa');
  await expect(page.getByRole('heading', { name: 'Iniciativa', exact: true })).toBeVisible();
  await escolherCategoria(page, 'Combatente avulso');
  await page.getByLabel('Nome', { exact: true }).fill('Goblin de teste');
  await page.getByRole('textbox', { name: 'Iniciativa', exact: true }).fill('12');
  await page.getByLabel('PV (opcional)', { exact: true }).fill('7');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await fecharBusca(page);
  await comecarCombate(page);
  await page.getByLabel('Quantidade de dano ou cura de Goblin de teste').fill('3');
  await page.getByRole('button', { name: 'Causar dano a Goblin de teste' }).click();
  await page.getByRole('button', { name: 'Próximo turno', exact: true }).click();
  await expect(page.getByLabel('PV de Goblin de teste', { exact: true })).toHaveText('PV 4/7');
  await page.reload();
  await navigate(page, 'Iniciativa');
  await expect(page.getByLabel('PV de Goblin de teste', { exact: true })).toHaveText('PV 4/7');
  await expect(page.getByText('Rodada 2', { exact: true })).toBeVisible();
});

test('jogador não acessa o conteúdo de iniciativa', async ({ page }) => {
  await openDemo(page, 'jogador');
  if ((page.viewportSize()?.width ?? 1440) > 700) {
    await expect(page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Iniciativa', exact: true })).toHaveCount(0);
    return;
  }
  await page.getByRole('navigation', {name:'Navegação mobile'}).getByRole('button', {name:'Menu',exact:true}).click();
  const menu = page.getByRole('region', {name:'Menu de navegação'});
  await expect(menu.getByRole('button', {name:'Iniciativa',exact:true})).toHaveCount(0);
  await expect(menu.getByRole('button', {name:'Encontros',exact:true})).toHaveCount(0);
  await expect(page.getByRole('form', { name: 'Adicionar combatente' })).toHaveCount(0);
});

test('mestre só descarta combate ao confirmar Finalizar; F5 mantém o combate até lá', async ({ page }) => {
  await openDemo(page);
  await navigate(page, 'Iniciativa');
  await escolherCategoria(page, 'Combatente avulso');
  await page.getByLabel('Nome', { exact: true }).fill('Sentinela');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await fecharBusca(page);
  await comecarCombate(page);
  await page.reload();
  await navigate(page, 'Iniciativa');
  await expect(page.getByRole('group', { name: 'Combatentes' }).getByText('Sentinela', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Mais ações do combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar combate', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Combatentes' }).getByText('Sentinela', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Mais ações do combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByText('Nenhum combate ativo', { exact: true })).toBeVisible();   // preparação vazia (o demo tem aventureiros)
  await page.reload();
  await navigate(page, 'Iniciativa');
  await expect(page.getByText('Nenhum combate ativo', { exact: true })).toBeVisible();   // preparação vazia (o demo tem aventureiros)
});

/** O explorador reabre o último encontro: volta para a lista antes de conferir os cartões. */
async function listaDeEncontros(page: import('@playwright/test').Page) {
  const cartao = page.getByRole('listitem', { name: /^Encontro / }).first();
  const voltar = (page.viewportSize()?.width ?? 1440) <= 700 ? page.getByRole('button', { name: 'Voltar', exact: true }) : page.getByText('Voltar à lista de encontros');
  await expect(voltar.or(cartao).first()).toBeVisible();
  if (!await cartao.isVisible()) await voltar.click();
}
test('finalizar combate preserva encontros preparados para reutilização', async ({ page }) => {
  await openDemo(page);
  await navigate(page, 'Encontros');
  await criarEncontro(page, 'Emboscada de teste');
  await adicionarCriaturaAvulsa(page, 'Emboscada de teste', { nome: 'Goblin' });
  const voltar = page.getByRole('button',{name:(page.viewportSize()?.width??1440)<=700?'Voltar':'Voltar na aba',exact:true});
  if ((page.viewportSize()?.width ?? 1440) <= 700) await voltar.click(); else await voltar.dispatchEvent('click');   // no PC o botão é só para teclado/leitor de tela (oculto visualmente)
  await page.getByRole('listitem', { name: 'Encontro Emboscada de teste' }).getByRole('button', { name: 'Abrir encontro Emboscada de teste', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar encontro', exact: true }).click(); await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click();
  await navigate(page, 'Iniciativa');
  await comecarCombate(page);
  await expect(page.getByRole('group', { name: 'Combatentes' }).getByText('Goblin', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mais ações do combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar combate', exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByText('Nenhum combate ativo', { exact: true })).toBeVisible();   // preparação vazia (o demo tem aventureiros)
  await navigate(page, 'Encontros');
  await listaDeEncontros(page);
  await expect(page.getByRole('listitem', { name: 'Encontro Emboscada de teste' })).toBeVisible();   // cartão na lista de encontros
  await page.reload();
  await navigate(page, 'Encontros');
  await listaDeEncontros(page);
  await expect(page.getByRole('listitem', { name: 'Encontro Emboscada de teste' })).toBeVisible();   // cartão na lista de encontros
});
