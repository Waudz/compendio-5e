import { test, expect, openDemo, navigate, abrirBusca, fecharBusca, comecarCombate, escolherCategoria } from './fixtures';

test('consulta da criatura mostra atributos e ataques logo no topo', async ({ page }, info) => {
  await openDemo(page); await navigate(page, 'Iniciativa');
  await abrirBusca(page);
  await page.getByLabel('Buscar combatentes').fill('Goblin');
  await page.getByRole('checkbox', { name: 'Selecionar Goblin do Bestiário', exact: true }).click();
  await page.getByRole('button', { name: /^Adicionar/ }).last().click();
  await comecarCombate(page);
  await page.getByRole('button', { name: /^Consultar Goblin|^Abrir ficha completa de Goblin/ }).first().click();
  const ataques = page.getByRole('region', { name: 'Ataques' }).first();
  await expect(ataques).toBeVisible();
  await expect(page.getByRole('list', { name: 'Atributos' }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('topo.png') });
});
