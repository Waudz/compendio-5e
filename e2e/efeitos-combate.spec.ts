import { test, expect, openDemo, navigate, abrirBusca, escolherCategoria, fecharBusca, comecarCombate, expectNoHorizontalOverflow } from './fixtures';

test('efeitos de combate: aplicar da lista, personalizar, contar rodadas e remover', async ({ page }, info) => {
  await openDemo(page); await navigate(page, 'Iniciativa');
  await abrirBusca(page);
  for (const [nome, iniciativa] of [['Aria', '20'], ['Orc', '10']]) {
    await escolherCategoria(page, 'Combatente avulso');
    const form = page.getByRole('form', { name: 'Adicionar combatente' });
    await form.getByLabel('Nome', { exact: true }).fill(nome); await form.getByLabel('Iniciativa', { exact: true }).fill(iniciativa);
    await form.getByLabel('PV (opcional)', { exact: true }).fill('10'); await form.getByRole('button', { name: 'Adicionar', exact: true }).click();
  }
  await fecharBusca(page); await comecarCombate(page);

  await page.getByRole('button', { name: 'Adicionar efeito a Orc', exact: true }).click();
  let form = page.getByRole('form', { name: 'Novo efeito de Orc' });
  await form.getByLabel('Efeito').selectOption('Bênção');
  await form.getByLabel('Origem').fill('Clérigo');
  await expect(form.getByLabel('Rodadas')).toHaveValue('10');
  await form.getByLabel('Rodadas').fill('2');
  await page.screenshot({ path: info.outputPath('formulario.png') });
  await form.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('button', { name: 'Ver o efeito Bênção' })).toContainText('2 rod.');

  await page.getByRole('button', { name: 'Adicionar efeito a Orc', exact: true }).click();
  form = page.getByRole('form', { name: 'Novo efeito de Orc' });
  await form.getByLabel('Efeito').selectOption({ label: 'Personalizado…' });
  await form.getByLabel('Nome').fill('Marca rúnica'); await form.getByLabel('CD').fill('14');
  await form.getByLabel('O que faz (opcional)').fill('Brilha e revela o alvo.');
  await form.getByRole('button', { name: 'Aplicar' }).click();
  await page.getByRole('button', { name: 'Ver o efeito Marca rúnica' }).click();
  await expect(page.getByRole('dialog', { name: 'Efeito Marca rúnica' })).toContainText('Brilha e revela o alvo.');
  await expect(page.getByRole('dialog', { name: 'Efeito Marca rúnica' })).toContainText('CD 14');
  await page.screenshot({ path: info.outputPath('personalizado.png') });
  await page.keyboard.press('Escape');
  await expectNoHorizontalOverflow(page);

  await page.reload();   // o combate e os efeitos continuam depois de recarregar
  if (!(await page.getByRole('button', { name: 'Ver o efeito Bênção' }).isVisible().catch(() => false))) await navigate(page, 'Iniciativa');
  await expect(page.getByRole('button', { name: 'Ver o efeito Bênção' })).toContainText('2 rod.');
  await expect(page.getByRole('button', { name: 'Ver o efeito Marca rúnica' })).toBeVisible();

  // Aria termina o turno (nada muda no Orc); depois o Orc termina o dele (2 → 1)
  const proximo = page.getByRole('button', { name: 'Próximo turno', exact: true });
  await proximo.click(); await expect(page.getByRole('button', { name: 'Ver o efeito Bênção' })).toContainText('2 rod.');
  await proximo.click(); await expect(page.getByRole('button', { name: 'Ver o efeito Bênção' })).toContainText('1 rod.');
  await proximo.click(); await proximo.click();
  await expect(page.getByRole('button', { name: 'Ver o efeito Bênção' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ver o efeito Marca rúnica' })).toBeVisible();   // sem prazo: fica
  await page.getByRole('button', { name: 'Remover efeito Marca rúnica de Orc' }).click();
  await expect(page.getByRole('button', { name: 'Ver o efeito Marca rúnica' })).toHaveCount(0);
});
