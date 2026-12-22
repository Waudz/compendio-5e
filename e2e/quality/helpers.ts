import { expect, type Page, type Locator, type TestInfo } from '@playwright/test';
export { test, expect, openDemo, navigate, expectNoHorizontalOverflow } from '../fixtures';
export const mobile = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 700;
export async function evidence(page: Page, info: TestInfo, name: string) {
  await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
  await info.attach(`${name}-aria`, { body: await page.getByRole('main').ariaSnapshot(), contentType: 'text/plain' });
}
export async function insideFocus(locator: Locator) {
  await expect.poll(() => locator.evaluate(el => el.contains(document.activeElement)),
    { message: 'O foco deve permanecer dentro do diálogo aberto' }).toBe(true);
}
// No computador a divisão é: página principal + Painel de consulta (menu "Abrir no painel lateral"); não há mais colunas de abas.
// `notes` = página principal (Iniciativa); `diary` = painel de consulta (Personagens); `separator` = alça de redimensionamento.
export async function abrirPainelLateral(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Menu principal' });
  await nav.getByRole('button', { name: 'Personagens', exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Abrir no painel lateral', exact: true }).click();
  const diary = page.getByRole('complementary', { name: 'Painel de consulta', exact: true });
  await expect(diary).toBeVisible();
  return diary;
}
export async function splitWorkspace(page: Page) {
  const collapse=page.getByRole('button', { name: 'Recolher menu', exact: true });
  if(await collapse.count())await collapse.click();
  const nav = page.getByRole('navigation', { name: 'Menu principal' });
  await nav.getByRole('button', { name: 'Iniciativa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Iniciativa', exact: true })).toBeVisible();
  const diary = await abrirPainelLateral(page);
  const notes = page.getByRole('tabpanel', { name: 'Iniciativa', exact: true });
  await expect(notes).toBeVisible();
  return { notes, diary, separator: page.getByRole('separator', { name: 'Redimensionar painel de consulta', exact: true }) };
}
