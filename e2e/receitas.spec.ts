import { test, expect, navigate } from './fixtures';
// Receitas (0109) no modo demonstração com a nuvem simulada: cadastrar, conferir ingredientes e fabricar. O banco de verdade é testado em supabase/receitas-0109.test.ts.
test('receitas: o mestre cria a receita, vê o que falta e fabrica', async ({ page }, info) => {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: 'Sociedade do Véu Negro', exact: true })).toBeVisible();
  await navigate(page, 'Compêndio');
  if (await page.locator('.cd-page:not(.cd-home)').filter({ visible: true }).count()) await page.getByRole('button', { name: /^Voltar/ }).first().click();
  if (info.project.name === 'celular') await page.getByText('Regras', { exact: true }).first().click();
  await page.getByRole('button', { name: /^Itens/ }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'Receitas', exact: true }).click();
  const lista = page.getByRole('dialog', { name: 'Receitas' });
  await expect(lista).toBeVisible();
  await lista.getByRole('button', { name: 'Nova receita' }).click();
  const ed = page.getByRole('dialog', { name: 'Nova receita' });
  await ed.getByRole('textbox', { name: 'Nome da receita' }).fill('Tocha de campanha');
  await ed.getByRole('button', { name: 'Escolher o item produzido' }).click();
  const janela = (n: string) => page.getByRole('dialog', { name: n });
  const buscar = async (n: string, termo: string, item: string) => {
    const j = janela(n); await j.getByPlaceholder('Pesquisar no catálogo').fill(termo);
    await j.locator('li, .jai-linha, [role=listitem]').filter({ hasText: item }).first().getByRole('button', { name: /Adicionar/ }).click();
  };
  await buscar('Item produzido', 'Tocha', 'Tocha');
  await janela('Item produzido').getByRole('button', { name: 'Usar este item' }).click();
  await ed.getByRole('button', { name: 'Incluir ingredientes' }).click();
  await buscar('Ingredientes', 'Corda', 'Corda de cânhamo');
  await janela('Ingredientes').getByRole('button', { name: /Adicionar \(1\)/ }).click();
  await ed.getByRole('combobox', { name: 'Teste (opcional)' }).selectOption('Ferramentas de artesão');
  await ed.getByRole('textbox', { name: 'CD (opcional)' }).fill('10');
  await ed.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(page.getByRole('list', { name: 'Receitas da campanha' })).toContainText('Tocha de campanha');
  await page.getByRole('button', { name: 'Fabricar', exact: true }).click();
  await page.getByRole('combobox', { name: 'Quem fabrica' }).selectOption({ index: 1 });
  await expect(page.getByRole('list', { name: 'Ingredientes' })).toBeVisible();
  const quem = await page.getByRole('combobox', { name: 'Quem fabrica' }).inputValue();
  await page.evaluate(([id]) => {
    const ch = Object.keys(localStorage).find(k => k.startsWith('demo-nuvem:receitas:'))!;
    const corda = Object.values(JSON.parse(localStorage.getItem(ch)!).valor as Record<string, { ingredientes: { itemId: string }[] }>)[0].ingredientes[0].itemId;
    localStorage.setItem('demo:codex:v2:npcinv', JSON.stringify([{ noteId: id, items: [{ id: 'x1', itemId: corda, quantity: 2, equipped: false }], coins: {}, version: 1, operacoes: [] }]));
  }, [quem]);
  await page.getByRole('combobox', { name: 'Quem fabrica' }).selectOption('');
  await page.getByRole('combobox', { name: 'Quem fabrica' }).selectOption(quem);
  await expect(page.getByText('2 de 1')).toBeVisible();
  await janela('Fabricar: Tocha de campanha').getByRole('button', { name: 'Fabricar', exact: true }).click();
  await expect(page.getByText('1× Tocha fabricado.')).toBeVisible();
  await page.getByRole('button', { name: 'Fabricar', exact: true }).click();
  await page.getByRole('combobox', { name: 'Quem fabrica' }).selectOption(quem);
  await expect(page.getByText('1 de 1')).toBeVisible();
});
