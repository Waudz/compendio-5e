import AxeBuilder from "@axe-core/playwright";
import {
  test,
  expect,
  openDemo,
  navigate,
  expectNoHorizontalOverflow, alternarPrevia } from './fixtures';
import type { Page } from "@playwright/test";

const celular = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 700;
/** Mostra a área pedida: em painel largo as duas já estão lado a lado; no estreito há as abas. */
async function area(page: Page, nome: "Campanha" | "Regras") {
  await expect(page.locator(".cd-home")).toBeVisible();
  const aba = page.getByRole("group", { name: "Áreas do Compêndio" }).getByRole("button", { name: nome, exact: true });
  if (await aba.count()) await aba.click();
  await expect(page.getByRole("region", { name: nome, exact: true })).toBeVisible();
}
/** Voltar: no celular é o botão da barra; no computador o controle "Voltar na aba" fica só para leitores de tela (o clique visual é Alt+Seta), então aciona-se direto. */
async function voltar(page: Page) {
  if (celular(page)) await page.getByRole("button", { name: "Voltar", exact: true }).click();
  else await page.getByRole("button", { name: "Voltar na aba", exact: true }).dispatchEvent("click");
}
/** Do catálogo (ou de uma página aberta por ele) de volta à página inicial do Compêndio. */
async function inicio(page: Page) {
  // no celular a página aberta ocupa a tela; no computador a carta fecha sobre a lista
  if (!celular(page) && await page.getByRole("button", { name: "Fechar consulta", exact: true }).count()) await page.getByRole("button", { name: "Fechar consulta", exact: true }).click();
  else await voltar(page);
  await voltar(page);
}

test("Compêndio: cartões panorâmicos, regras compartilhadas, filtros persistentes e imagens quadradas", async ({
  page,
}, info) => {
  await openDemo(page, "mestre");
  await navigate(page, "Compêndio");
  // cada área é uma coluna de cartões panorâmicos de mesma altura
  for (const [nome, total] of [["Campanha", 5], ["Regras", 8]] as const) {
    await area(page, nome);
    const portais = page.getByRole("region", { name: nome, exact: true }).locator(".compendio-portal");
    await expect(portais).toHaveCount(total);
    const cards = await portais.evaluateAll((xs) => xs.map((x) => { const r = x.getBoundingClientRect(); return { x: Math.round(r.x), h: Math.round(r.height), w: r.width }; }));
    expect(new Set(cards.map((x) => x.x)).size).toBe(1);
    expect(new Set(cards.map((x) => x.h)).size).toBe(1);
    expect(cards.every((x) => x.w > x.h * 2)).toBe(true);
  }
  await page.getByRole("button", { name: /^Origens / }).click();
  await page.getByRole("searchbox").fill("acólito");
  await page.getByRole("button", { name: /^Acólito/ }).click();
  await expect(page.getByRole("article", { name: "Regra: Acólito" })).toBeVisible();
  await expect(page.locator(".cd-rule-page")).not.toContainText("SRD");
  await inicio(page);
  await area(page, "Regras");
  await page.getByRole("button", { name: /^Itens / }).click();
  const search = page.getByRole("searchbox", {
    name: "Pesquisar no Compêndio",
    exact: true,
  });
  await search.fill("adaga");
  await page.getByRole("button", { name: "Visualizar em grade", exact: true }).click();
  const portrait = page.locator(".ficha-itens.grade .item-imagem").first();
  const box = await portrait.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.width - box!.height * 4 / 3)).toBeLessThan(2);
  await voltar(page);
  await area(page, "Regras");
  await page.getByRole("button", { name: /^Itens / }).click();
  await expect(search).toHaveValue("adaga");
  await expect(
    page.getByRole("button", { name: "Visualizar em lista", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  // espera as transições de entrada terminarem: o contraste medido no meio de um fade engana o axe
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await info.attach("compendio-grade", {
    body: await page.screenshot({ path: info.outputPath("compendio.png") }),
    contentType: "image/png",
  });
});

test("Compêndio: mestre cria local e revela somente a descrição autorizada ao jogador", async ({
  page,
}, info) => {
  await openDemo(page, "mestre");
  await navigate(page, "Compêndio");
  await area(page, "Campanha");
  await page.getByRole("button", { name: /^Locais / }).click();
  await page
    .getByRole("button", { name: "Criar local", exact: true })
    .click();
  const editor = page.getByRole("dialog", {
    name: "Novo registro",
    exact: true,
  });
  await editor
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Porto E2E");
  await editor
    .getByRole("group", { name: "Descrição compartilhada", exact: true }).getByRole("textbox")
    .fill("Um porto autorizado.");
  await editor
    .getByRole("group", { name: "Notas do mestre", exact: true }).getByRole("textbox")
    .fill("SEGREDO NÃO PUBLICÁVEL");
  // o registro nasce oculto; o mestre o torna visível e libera só a descrição (as notas não têm interruptor)
  const aparece = editor.getByRole("switch", { name: /Aparece para os jogadores/ });
  await expect(aparece).toHaveAttribute("aria-checked", "false");
  await aparece.click();
  const verDescricao = editor.getByRole("switch", { name: "Jogadores veem Descrição", exact: true });
  await expect(verDescricao).toHaveAttribute("aria-checked", "false");
  await verDescricao.click();
  await expect(editor.getByRole("switch", { name: /Jogadores veem .*Notas/ })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  const manageAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(manageAxe.violations).toEqual([]);
  await info.attach("editor-conhecimento", { body: await page.screenshot({ path: info.outputPath("editor.png") }), contentType: "image/png" });
  await editor.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole("heading", { name: "Porto E2E", exact: true })).toBeVisible();
  await alternarPrevia(page);
  await navigate(page,'Compêndio');await area(page,'Campanha');await page.getByRole('button',{name:/^Locais /}).click();
  if(await page.getByRole('button',{name:'Todos os locais',exact:true}).isVisible())await page.getByRole('button',{name:'Todos os locais',exact:true}).click();
  await page.locator('.cd-card-main').filter({hasText:'Porto E2E',visible:true}).click();
  const preview=page.getByRole('article',{name:'Detalhes de Porto E2E'});
  await expect(preview).toContainText('Um porto autorizado.');await expect(preview).not.toContainText('SEGREDO NÃO PUBLICÁVEL');
  // no celular, com a página do registro aberta, a barra de cima some: a saída da visão de jogador é o aviso da própria página
  if (celular(page)) await page.getByRole("button", { name: "Voltar ao modo mestre", exact: true }).click();
  else await alternarPrevia(page);
  await expectNoHorizontalOverflow(page);
  const masterAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(masterAxe.violations).toEqual([]);
  await info.attach("conhecimento-mestre", { body: await page.screenshot({ path: info.outputPath("mestre.png") }), contentType: "image/png" });
  await openDemo(page, "jogador");
  await navigate(page, "Compêndio");
  await area(page, "Campanha");
  await page.getByRole("button", { name: /^Locais / }).click();
  if(await page.getByRole('button',{name:'Todos os locais',exact:true}).isVisible())await page.getByRole('button',{name:'Todos os locais',exact:true}).click();
  await page.locator(".cd-card-main").filter({ hasText: "Porto E2E", visible: true }).click();
  await expect(
    page.getByText("Um porto autorizado.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("SEGREDO NÃO PUBLICÁVEL", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Criar local", exact: true }),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await info.attach("conhecimento-jogador", {
    body: await page.screenshot({ path: info.outputPath("compendio.png") }),
    contentType: "image/png",
  });
});

test("Compêndio: jogador não recebe catálogo completo de criaturas; gesto vertical preserva a área", async ({
  page,
}) => {
  await openDemo(page, "jogador");
  await navigate(page, "Compêndio");
  await page.locator(".compendio-inicio").dispatchEvent("touchstart", {
    touches: [{ identifier: 0, clientX: 150, clientY: 100 }],
  });
  await page.locator(".compendio-inicio").dispatchEvent("touchend", {
    changedTouches: [{ identifier: 0, clientX: 155, clientY: 250 }],
  });
  // o gesto vertical é rolagem: não troca de área (no painel largo as duas ficam visíveis)
  const abas = page.getByRole("group", { name: "Áreas do Compêndio" });
  if (await abas.count()) await expect(abas.getByRole("button", { name: "Campanha", exact: true })).toHaveAttribute("aria-pressed", "true");
  else await expect(page.getByRole("region", { name: "Campanha", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Bestiário / }).click();
  await expect(
    page.getByText("Nada desta categoria foi revelado a você ainda.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Goblin / })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});
