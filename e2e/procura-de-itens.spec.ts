import { test, expect, navigate } from './fixtures';

// Procura de itens (0104) no modo demonstração com a nuvem simulada: escolher um item e ver onde está. O banco de verdade é testado em supabase/procura-0104.test.ts.
test('procurar item: o mestre vê com quem o item está', async ({ page }, info) => {
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: 'Sociedade do Véu Negro', exact: true })).toBeVisible();
  await navigate(page, 'Compêndio');
  if (await page.locator('.cd-page:not(.cd-home)').filter({ visible: true }).count()) await page.getByRole('button', { name: /^Voltar/ }).first().click();
  if (info.project.name === 'celular') await page.getByText('Regras', { exact: true }).first().click();
  await page.getByRole('button', { name: /^Itens/ }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'Procurar item', exact: true }).click();
  const janela = page.getByRole('dialog', { name: 'Procurar item' });
  await janela.getByPlaceholder('Digite ao menos 2 letras').fill('Tocha');
  await janela.getByRole('button', { name: 'Procurar Tocha', exact: true }).first().click();
  await expect(janela.getByText('Ninguém tem este item agora.')).toBeVisible();
  // planta uma tocha no inventário de alguém e procura de novo
  await page.evaluate(() => localStorage.setItem('demo:codex:v2:npcinv', JSON.stringify([{ noteId: Object.keys(localStorage).length ? 'sem-registro' : '', items: [{ id: 'x1', itemId: 'torch', quantity: 3, equipped: false }], coins: {}, version: 1, operacoes: [] }])));
  await janela.getByRole('button', { name: 'Procurar Tocha', exact: true }).first().click();
  await expect(janela.getByRole('region', { name: 'Com personagens' })).toContainText('3 unidades');
});
