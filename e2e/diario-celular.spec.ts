// Diário: todas as entradas permitidas abrem pela lista, pela página inicial e pela navegação entre entradas, no desktop e no celular.
import { test, expect, openDemo, navigate, expectNoHorizontalOverflow } from './fixtures';

async function criarEntradas(page: import('@playwright/test').Page, titulos: string[], publicar: boolean[]) {
  for (let i = 0; i < titulos.length; i++) {
    await irAoDiario(page);
    await page.getByRole('button', { name: /Novo registro/ }).click();
    await page.getByLabel('Título', { exact: true }).fill(titulos[i]);
    if (publicar[i]) await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
    await page.getByRole('button', { name: 'Concluir edição' }).click();
    await expect(page.getByRole('heading', { name: titulos[i] })).toBeVisible();
  }
}

// a entrada aberta fica no painel; no celular volta-se à lista pela seta do cabeçalho
async function irAoDiario(page: Parameters<typeof navigate>[0]) {
  await navigate(page, 'Diário');
  const celular = (page.viewportSize()?.width ?? 1440) <= 700;
  await expect(page.getByTestId('diario')).toBeVisible();
  const voltar = celular ? page.locator('.explorador.aberto').and(page.getByTestId('diario')) : page.locator('.explorador-voltar:visible');
  if (await voltar.count()) { if (celular) { await page.getByRole('button', { name: 'Voltar', exact: true }).click(); await expect(voltar).toHaveCount(0); } else await voltar.click(); }
}

test('mestre cria 5 entradas (4 publicadas, 1 rascunho); a lista, a página inicial e a navegação abrem todas', async ({ page }) => {
  await openDemo(page);
  const novos = ['Teste A', 'Teste B', 'Teste C', 'Teste D', 'Teste Rascunho'];
  await criarEntradas(page, novos, [true, true, true, true, false]);
  await irAoDiario(page);
  await expectNoHorizontalOverflow(page);
  const itens = page.locator('.registro-item:visible');
  await expect(itens.first()).toBeVisible();
  const n = await itens.count();
  expect(n).toBeGreaterThanOrEqual(8);
  for (let i = 0; i < n; i++) {
    await irAoDiario(page);
    await page.locator('.registro-item:visible').nth(i).click();
    await expect(page.locator('.registro.diario h1:visible')).toBeVisible();
  }
  // entre entradas e de volta à lista
  await irAoDiario(page);
  await page.locator('.registro-item:visible').first().click();
  const titulo1 = await page.locator('.registro.diario h1:visible').textContent();
  await page.getByRole('button', { name: /Entrada anterior/ }).click();
  await expect(page.locator('.registro.diario h1:visible')).not.toHaveText(titulo1!);
  await page.getByRole('button', { name: /Entrada seguinte/ }).click();
  await expect(page.locator('.registro.diario h1:visible')).toHaveText(titulo1!);
  if ((page.viewportSize()?.width ?? 1440) <= 700) await page.getByRole('button', { name: 'Voltar', exact: true }).click();   // no desktop a lista fica sempre ao lado
  await expect(page.locator('.registro-item:visible').first()).toBeVisible();
  // pela página inicial
  await navigate(page, 'Início');
  await page.getByRole('region', { name: 'Diário', exact: true }).getByRole('button', { name: /Abrir no Diário/ }).click();
  await expect(page.locator('.registro.diario h1:visible')).toBeVisible();
  // persiste após recarregar
  await page.reload();
  await expect(page.getByRole('heading', { name: /./ }).first()).toBeVisible();
  await irAoDiario(page);
  await expect(page.locator('.registro-item:visible')).toHaveCount(n);
});

test('jogador: só vê entradas publicadas e abre todas, pela lista e pela página inicial', async ({ page }) => {
  await openDemo(page, 'jogador');
  await page.getByRole('region', { name: 'Diário', exact: true }).getByRole('button', { name: /Abrir no Diário/ }).click();
  await expect(page.locator('.registro.diario h1:visible')).toBeVisible();
  await navigate(page, 'Diário');
  const itens = page.locator('.registro-item:visible');
  await expect(itens.first()).toBeVisible();
  await expect(page.locator('.registro-item:visible .badge')).toHaveCount(0);
  const n = await itens.count();
  for (let i = 0; i < n; i++) {
    await irAoDiario(page);
    await page.locator('.registro-item:visible').nth(i).click();
    await expect(page.locator('.registro.diario h1:visible')).toBeVisible();
    await expect(page.getByText('Privado')).toHaveCount(0);
  }
  await expectNoHorizontalOverflow(page);
});
