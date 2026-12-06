import { expectFaixaGeometry, expectTurnControls } from './faixa-geometry';
import { test, expect, navigate, campaignName, expectNoHorizontalOverflow, escolherCategoria, abrirBusca } from './fixtures';

test('cinco goblins: líder individual, envio 4+1 e reinserção ferida persistente', async ({ page }, info) => {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Encontros');
  await page.getByLabel('Nome do encontro', { exact: true }).fill('QA cinco goblins');
  await page.getByRole('button', { name: 'Criar encontro', exact: true }).click();
  const encontro = page.getByRole('region', { name: 'Página do encontro QA cinco goblins' });
  const form = encontro.getByRole('form', { name: 'Adicionar participante a QA cinco goblins' });
  await form.getByLabel('Nome', { exact: true }).fill('Goblin');
  await form.getByLabel('Quantidade', { exact: true }).fill('5');
  await form.getByLabel('PV de cada (opcional)', { exact: true }).fill('7');
  await form.getByLabel('CA (opcional)', { exact: true }).fill('15');
  await form.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  await expect(encontro.getByRole('listitem').filter({ hasText: /^Goblin \d/ })).toHaveCount(5);   // cinco indivíduos, sem "Personalizar indivíduos"
  await expect(encontro.getByRole('button', { name: /Personalizar indivíduos/ })).toHaveCount(0);
  await encontro.getByRole('button', { name: 'Ações de Goblin 3', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Editar criatura', exact: true }).click();
  const edicao = page.getByRole('dialog', { name: 'Editar criatura Goblin 3', exact: true });
  await edicao.getByLabel('Nome', { exact: true }).fill('Líder goblin');
  await edicao.getByLabel('PV', { exact: true }).fill('20');
  await edicao.getByLabel('CA', { exact: true }).fill('17');
  await edicao.getByLabel('Notas', { exact: true }).fill('Chave da fortaleza');
  await edicao.getByRole('button', { name: 'Salvar criatura', exact: true }).click();
  for (const n of ['Goblin 1', 'Goblin 2', 'Líder goblin', 'Goblin 4']) await encontro.getByLabel(`Selecionar ${n}`, { exact: true }).check();
  await encontro.getByRole('button', { name: 'Enviar à Iniciativa', exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Enviar à Iniciativa', exact: true });
  await dialogo.getByRole('button', { name: 'Rolar todos', exact: true }).click();
  await dialogo.getByRole('button', { name: /^Enviar 4 ao combate/ }).click();
  await navigate(page, 'Iniciativa');
  const combatentes = page.getByRole('group', { name: 'Combatentes', exact: true });
  await expect(combatentes.locator('.ini-item')).toHaveCount(4);
  await expect(page.getByLabel('PV de Líder goblin', { exact: true })).toHaveText('PV 20/20');
  const enviar = async () => {
    await escolherCategoria(page, 'Encontros preparados');
    await abrirBusca(page);
    await page.getByLabel('Buscar combatentes', { exact: true }).fill('QA cinco goblins');
    await page.getByRole('button', { name: 'Selecionar encontro QA cinco goblins', exact: true }).click();
    const d = page.getByRole('dialog', { name: 'Adicionar encontro preparado', exact: true });
    await d.getByRole('button', { name: 'Incluir no combate: QA cinco goblins', exact: true }).click();
  };
  await enviar(); await expect(combatentes.locator('.ini-item')).toHaveCount(5);
  await page.getByLabel('Quantidade de dano ou cura de Goblin 2', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Causar dano a Goblin 2', exact: true }).click();
  await expect(page.getByLabel('Quantidade de dano ou cura de Goblin 2', { exact: true })).toHaveValue('1');
  await expect(page.getByLabel('PV de Goblin 2', { exact: true })).toHaveText('PV 4/7');
  await page.getByRole('button', { name: 'Remover Goblin 2', exact: true }).click();
  await expect(combatentes.locator('.ini-item')).toHaveCount(4); await enviar();
  await expect(combatentes.locator('.ini-item')).toHaveCount(5);
  await expect(page.getByLabel('PV de Goblin 2', { exact: true })).toHaveText('PV 4/7');
  const nomes = await combatentes.locator('.ini-nome strong').allTextContents();
  await page.getByRole('button', { name: 'Próximo turno', exact: true }).click();
  await expect(combatentes.locator('.ini-nome strong')).toHaveText(nomes);
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('[data-sync="salvo"]', { hasText: 'o combate' })).toHaveCount(0);
  // Confirma a persistência em outra página antes de recarregar a original.
  await expect(async () => {
    const outra = await page.context().newPage();
    try {
      await outra.goto('?demo=mestre&nuvem=1');
      await navigate(outra, 'Iniciativa');
      await expect(outra.getByRole('group', { name: 'Combatentes' }).locator('.ini-item')).toHaveCount(5);
      await expect(outra.getByLabel('PV de Goblin 2', { exact: true })).toHaveText('PV 4/7');
      await expect(outra.getByLabel('PV de Líder goblin', { exact: true })).toHaveText('PV 20/20');
    } finally { await outra.close(); }
  }).toPass({ timeout: 20000 });
  await page.reload(); await navigate(page, 'Iniciativa');
  await expect(page.getByRole('group', { name: 'Combatentes' }).locator('.ini-item')).toHaveCount(5);
  await expect(page.getByLabel('PV de Goblin 2', { exact: true })).toHaveText('PV 4/7');
  await expect(page.getByLabel('PV de Líder goblin', { exact: true })).toHaveText('PV 20/20');
  await expectNoHorizontalOverflow(page);
  await page.getByRole('heading', { name: 'Iniciativa', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('cinco-goblins.png') });
  await info.attach('cinco-goblins', { path: info.outputPath('cinco-goblins.png'), contentType: 'image/png' });
});

test('iniciativa permanece utilizável com o painel dividido e abre ficha completa', async ({ page }, info) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, 'Workspace dividido no desktop.');
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Iniciativa');
  await abrirBusca(page);
  await page.getByLabel('Buscar combatentes', { exact: true }).fill('goblin');
  await page.getByRole('button', { name: 'Adicionar Goblin do Bestiário', exact: true }).click();
  // Divisão pedida explicitamente; nenhum clique normal deve criar um grupo.
  await page.getByRole('tab',{name:/^Iniciativa/}).click({button:'right'});
  await page.getByRole('menuitem',{name:'Abrir em nova coluna à direita',exact:true}).click();
  // A consulta usa nova aba no mesmo grupo por ação contextual explícita.
  await page.getByRole('button', { name: 'Abrir ficha completa de Goblin', exact: true }).click({button:'right'});
  await page.getByRole('menuitem',{name:'Abrir em outro grupo',exact:true}).click();
  await expect(page.getByRole('heading', { name: 'Goblin', exact: true })).toBeVisible();
  await expect(page.getByRole('tabpanel')).toHaveCount(2);
  await expectFaixaGeometry(page); await expectTurnControls(page);
  const quantidade = page.getByLabel('Quantidade de dano ou cura de Goblin', { exact: true });
  await quantidade.fill('2'); await page.getByRole('button', { name: 'Causar dano a Goblin', exact: true }).click();
  await expect(page.getByLabel('PV de Goblin', { exact: true })).toHaveText('PV 5/7');
  await page.getByRole('button', { name: 'Lista compacta', exact: true }).click();
  await expectNoHorizontalOverflow(page);
  const bounds = await quantidade.boundingBox(); const painel = await quantidade.locator('xpath=ancestor::*[@role="tabpanel"]').boundingBox();
  expect(bounds).not.toBeNull(); expect(painel).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(painel!.x); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(painel!.x + painel!.width + 1);
  await page.screenshot({ path: info.outputPath('dois-paineis.png') });
});
