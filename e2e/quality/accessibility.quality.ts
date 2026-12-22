import AxeBuilder from '@axe-core/playwright';
import { test, expect, openDemo, navigate, mobile, evidence } from './helpers';

test('semântica WCAG da campanha e do Diário (axe + árvore acessível)', async ({ page }, info) => {
  await openDemo(page, 'jogador');
  const findings = [];
  for (const screen of ['Início', 'Diário']) {
    if (screen !== 'Início') await navigate(page, screen);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // a entrada da tela é animada (fade): medir contraste no meio da animação mistura as cores e dá falso positivo
    await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => undefined))));
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    findings.push({ screen, violations: result.violations });
    await evidence(page, info, `a11y-${screen}`);
  }
  await info.attach('axe', { body: JSON.stringify(findings, null, 2), contentType: 'application/json' });
  expect(findings.flatMap(r => r.violations.map(v => ({ screen: r.screen, id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
});

test('ordem de Tab, Shift+Tab, Enter e indicador de foco no menu desktop', async ({ page }, info) => {
  test.skip(mobile(page), 'O menu desktop não é o menu mobile.');
  await openDemo(page);
  const nav = page.getByRole('navigation', { name: 'Menu principal' });
  const start = nav.getByRole('button', { name: 'Início', exact: true });
  await start.focus(); await page.keyboard.press('Tab');
  const notes = nav.getByRole('button', { name: 'Iniciativa', exact: true });  // Anotações e Diário agora ficam em Módulos; o próximo favorito é Iniciativa
  await expect(notes).toBeFocused();
  const indicator = await notes.evaluate(el => { const s = getComputedStyle(el); return { outline: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow }; });
  expect((indicator.outline !== 'none' && indicator.width > 0) || indicator.shadow !== 'none').toBe(true);
  await page.keyboard.press('Shift+Tab'); await expect(start).toBeFocused();
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Iniciativa', exact: true })).toBeVisible();
  await evidence(page, info, 'foco-teclado');
});

test('menu contextual abre por teclado e oferece setas para navegar', async ({ page }) => {
  test.skip(mobile(page), 'Menu contextual de navegação desktop.');
  await openDemo(page);
  const trigger = page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Iniciativa', exact: true });
  await trigger.focus(); await page.keyboard.press('Shift+F10');
  const menu = page.getByRole('menu'); await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Abrir', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Abrir no painel lateral', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Abrir em nova guia', exact: true })).toBeFocused();
});

test('Escape fecha o menu contextual e devolve foco ao acionador', async ({ page }) => {
  test.skip(mobile(page), 'Menu contextual de navegação desktop.');
  await openDemo(page);
  const trigger = page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Iniciativa', exact: true });
  await trigger.focus(); await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menu')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0); await expect(trigger).toBeFocused();
});

test('Menu mobile é uma página: sem sobreposição, alcançável por teclado e com a barra disponível', async ({ page }, info) => {
  test.skip(!mobile(page), 'Menu mobile não existe no desktop.');
  await openDemo(page);
  const barra = page.getByRole('navigation', { name: 'Navegação mobile' });
  await barra.getByRole('button', { name: 'Menu', exact: true }).focus(); await page.keyboard.press('Enter');
  const menu = page.getByRole('region', { name: 'Menu de navegação' });
  await expect(menu).toBeVisible(); await evidence(page, info, 'menu-mobile');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await barra.getByRole('button', { name: 'Início', exact: true }).click(); await expect(menu).toHaveCount(0);
});

test('nomes acessíveis acompanham texto visível e títulos não entram na persistência', async ({ page }) => {
  await openDemo(page, 'jogador');
  const hero = page.getByRole('region', {name:'Aventureiros',exact:true}).getByRole('button', {name:'Lydia Valenmoor Clériga · nível 3 · Meu personagem',exact:true});
  await expect(hero).toBeVisible();
  // o cartão não usa mais tooltip nativo (title): o nome acessível já traz o texto visível
  await expect(hero).not.toHaveAttribute('title',/.+/);
  await expect(hero).toContainText('Lydia Valenmoor');
  if (!mobile(page)) {
    await expect(page.getByRole('button', {name:/^Campanha ativa: Sociedade do Véu Negro/})).toBeVisible();
    await expect(page.getByRole('tabpanel', {name:'Sociedade do Véu Negro',exact:true})).toBeVisible();
  }
  await navigate(page,'Perfil'); await navigate(page,'Início');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Sociedade do Véu Negro',exact:true})).toBeVisible();
  if (!mobile(page)) {
    await expect(page.getByRole('tabpanel',{name:'Sociedade do Véu Negro',exact:true})).toBeVisible();
    const layouts = await page.evaluate(() => Object.keys(localStorage).filter(k=>k.startsWith('compendio5e:workspace:')).map(k=>localStorage.getItem(k)));
    expect(layouts.length).toBeGreaterThan(0);
    expect(JSON.stringify(layouts)).not.toContain('Sociedade do Véu Negro');
    expect(JSON.stringify(layouts)).not.toContain('Lydia');
  }
});
