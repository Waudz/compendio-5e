import { expectFaixaGeometry, expectTurnControls } from './faixa-geometry';
import { test, expect, openDemo, navigate, expectNoHorizontalOverflow, escolherCategoria, abrirBusca, criarEncontro, adicionarCriaturaAvulsa, fecharBusca, comecarCombate } from './fixtures';

test('próximo turno conserva posição com nomes longos; busca única inclui personagens reais do demo', async ({ page }, info) => {
 await openDemo(page); await navigate(page, 'Iniciativa');
 await expect(page.getByRole('form', { name: 'Adicionar combatente' })).toHaveCount(0);
 await abrirBusca(page);
 await page.getByLabel('Buscar combatentes').fill('Lydia');
 await expect(page.getByRole('checkbox', { name: 'Selecionar Lydia Valenmoor (personagem)', exact: true })).toBeVisible();
 await page.screenshot({ path: info.outputPath('busca-unica.png') });
 for (const [nome, iniciativa] of [['A', '20'], ['Guardião ancestral dos salões de prata e sombras', '10']]) {
   await escolherCategoria(page, 'Combatente avulso');
   const form = page.getByRole('form', { name: 'Adicionar combatente' });
   await form.getByLabel('Nome', { exact: true }).fill(nome); await form.getByLabel('Iniciativa', { exact: true }).fill(iniciativa);
   await form.getByLabel('PV (opcional)', { exact: true }).fill('10'); await form.getByRole('button', { name: 'Adicionar', exact: true }).click();
 }
 await fecharBusca(page);
 await comecarCombate(page);
 const proximo = page.getByRole('button', { name: 'Próximo turno', exact: true });
 await proximo.scrollIntoViewIfNeeded(); const antes = (await proximo.boundingBox())!;
 for (let i = 0; i < 4; i++) {
   await page.mouse.click(antes.x + antes.width / 2, antes.y + antes.height / 2);
   const depois = (await proximo.boundingBox())!;
   expect(Math.abs(antes.x - depois.x)).toBeLessThan(1); expect(Math.abs(antes.y - depois.y)).toBeLessThan(1);
 }
 await expect(page.getByText('Rodada 3', { exact: true })).toBeVisible();
 const modos = page.getByRole('group', { name: 'Visualização dos combatentes' });
 for (const button of await modos.getByRole('button').all()) { const box = (await button.boundingBox())!; expect(box.width).toBeLessThanOrEqual(34); }
 await expectNoHorizontalOverflow(page);
 await page.screenshot({ path: info.outputPath('controles-fixos.png') });
});

test('loot de criatura e baú aparece sem expandir; escolha abre janela contextual', async ({ page }, info) => {
 await openDemo(page); await navigate(page, 'Encontros');
 const enc = await criarEncontro(page, 'Loot visível');
 await adicionarCriaturaAvulsa(page, 'Loot visível', { nome: 'Goblin' });
 await enc.getByRole('button', { name: 'Ações de Goblin', exact: true }).click(); await page.getByRole('menuitem', { name: 'Editar criatura', exact: true }).click();
 const criatura = page.getByRole('dialog', { name: 'Editar criatura Goblin', exact: true });
 await criatura.getByRole('button', { name: 'Adicionar ao tesouro: Goblin', exact: true }).click();
 let dialogo = page.getByRole('dialog', { name: 'Adicionar ao tesouro: Goblin' });
 await dialogo.getByLabel('Tipo de item em Goblin').selectOption('personalizado');
 await dialogo.getByLabel('Nome do item', { exact: true }).fill('Chave de ferro'); await dialogo.getByRole('button', { name: 'Incluir item', exact: true }).click(); await dialogo.getByRole('button', { name: 'Concluir seleção', exact: true }).click();
 await expect(criatura.getByText('Chave de ferro', { exact: true })).toBeVisible();
 await criatura.getByRole('button', { name: 'Salvar criatura', exact: true }).click();
 await enc.getByRole('button', { name: 'Adicionar recipiente', exact: true }).click();
 const novo = page.getByRole('dialog', { name: 'Novo recipiente', exact: true }); await page.getByRole('button', { name: 'Preparar tesouro desta execução' }).click({ timeout: 3000 }).catch(() => {});
 await novo.getByLabel('Nome', { exact: true }).fill('Baú dourado'); await novo.getByLabel('CD para abrir').fill('15');
 await novo.getByRole('button', { name: 'Adicionar ao tesouro: Baú dourado', exact: true }).click();
 dialogo = page.getByRole('dialog', { name: 'Adicionar ao tesouro: Baú dourado' });
 await dialogo.getByLabel('Tipo de item em Baú dourado').selectOption('moeda'); await dialogo.getByLabel('Quantidade a adicionar em Baú dourado').fill('25');
 await dialogo.getByRole('button', { name: 'Incluir moeda', exact: true }).click(); await dialogo.getByRole('button', { name: 'Concluir seleção', exact: true }).click();
 await novo.getByRole('button', { name: 'Salvar', exact: true }).click();
 const bau = enc.getByRole('listitem', { name: 'Recipiente Baú dourado', exact: true });
 await expect(bau.getByText(/Abrir CD 15/)).toBeVisible();
 await expect(bau.getByText(/25 PO/)).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await page.screenshot({ path: info.outputPath('loot-visivel.png'), fullPage: true });
});

test('faixa fixa cobre as bordas e usa controles compactos em meia tela', async ({ page }, info) => {
 test.skip((page.viewportSize()?.width ?? 0) < 1024, 'Divisão real no desktop.');
 await openDemo(page); await navigate(page, 'Iniciativa');
 for (let i = 0; i < 8; i++) {
   await abrirBusca(page);
   await page.getByLabel('Buscar combatentes').fill('goblin');
   await page.getByRole('checkbox', { name: 'Selecionar Goblin do Bestiário', exact: true }).click();
   await page.getByRole('button', { name: /^Adicionar \d+ ao combate$/ }).click();
 }
 await comecarCombate(page);
 await expect(page.getByRole('group', { name: 'Combatentes' }).locator('.ini-item')).toHaveCount(8);
 await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Bestiário', exact: true }).click({ modifiers: ['Control'] });   // Ctrl+clique: abre no painel lateral e estreita a área principal
  await expect(page.getByRole('complementary', { name: 'Painel de consulta' })).toBeVisible();
 await expectFaixaGeometry(page); await expectTurnControls(page);
 const conteudo = page.locator('.content.iniciativa'); await conteudo.hover(); await page.mouse.wheel(0, 950);
 const faixa = conteudo.locator('.ini-turnos-topo');
 await expect.poll(async () => {
   return faixa.evaluate(el => {
     const r = el.getBoundingClientRect(), pai = el.parentElement!.getBoundingClientRect();
     // a faixa gruda acima da borda visível (top negativo): a sondagem vale no trecho visível dela, não na parte rolada para fora
     const ponta = document.elementFromPoint(r.left + 2, Math.max(r.top, pai.top) + Math.min(20, r.height / 2));
     return { cobertura: r.top <= pai.top + 1 && r.left <= pai.left + 1 && r.right >= pai.left + el.parentElement!.clientWidth - 2, opaca: ponta === el || el.contains(ponta), compacto: Array.from(el.querySelectorAll('.ini-turno-icone')).every(b => b.getBoundingClientRect().width <= 38) && el.querySelectorAll('.ini-turno-icone').length === 2 };
   });
 }).toEqual({ cobertura: true, opaca: true, compacto: true });
 expect((await faixa.boundingBox())!.height).toBeLessThanOrEqual(230);
 for (const botao of await faixa.locator('.ini-turno-icone').all()) expect((await botao.boundingBox())!.width).toBeLessThanOrEqual(38);
 await expectNoHorizontalOverflow(page); await page.screenshot({ path: info.outputPath('faixa-opaca.png') });
});


test('retratos ampliados ficam separados e turno centralizado ao avançar e voltar', async ({ page }, info) => {
 await openDemo(page); await navigate(page, 'Iniciativa');
 for (let i = 0; i < 5; i++) {
   await abrirBusca(page);
   await page.getByLabel('Buscar combatentes').fill('goblin');
   await page.getByRole('checkbox', { name: 'Selecionar Goblin do Bestiário', exact: true }).click();
   await page.getByRole('button', { name: /^Adicionar \d+ ao combate$/ }).click();
 }
 await comecarCombate(page);
 await expectFaixaGeometry(page); await expectTurnControls(page);
 await page.screenshot({ path: info.outputPath('retratos-ampliados.png') });
 const next = page.getByRole('button', { name: 'Próximo turno', exact: true });
 const before = (await next.boundingBox())!;
 for (let i = 0; i < 5; i++) {
   await next.click(); await expectFaixaGeometry(page); await expectTurnControls(page);
   const after = (await next.boundingBox())!;
   expect(Math.abs(after.x - before.x)).toBeLessThan(1);
   expect(Math.abs(after.y - before.y)).toBeLessThan(1);
 }
 await page.getByRole('button', { name: 'Turno anterior', exact: true }).click();
 await expectFaixaGeometry(page); await expectTurnControls(page);
 await page.screenshot({ path: info.outputPath('retratos-retorno.png') });
});
