import { test as base, expect, type Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';
import { origin } from './environment';

export type DemoRole = 'mestre' | 'jogador';
export const campaignName = 'Sociedade do Véu Negro';

/** Imagens cadastradas no Compêndio 1.0: o teste as responde localmente (nada sai da máquina). Qualquer outro endereço continua bloqueado. */
const IMAGENS_DO_1_0 = /^(https:\/\/pdjzahpxjrlbqqtzkfdr\.supabase\.co\/storage\/v1\/object\/public\/catalogos\/(itens|monstros)\/[0-9a-f-]{36}\.(jpg|png|webp)|https:\/\/waudz\.github\.io\/rastreador-dnd\/fotos\/srd_[a-z-]+\.jpg)$/;
/** Imagem de teste GRANDE (800×800, gradiente): se algum componente não limitar o tamanho da imagem, o problema aparece na captura. */
function pngDeTeste(lado = 800): Buffer {
  const crcTabela = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTabela[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bloco = (tipo: string, dados: Buffer) => { const n = Buffer.alloc(4); n.writeUInt32BE(dados.length); const corpo = Buffer.concat([Buffer.from(tipo), dados]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(corpo)); return Buffer.concat([n, corpo, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab[8] = 8; cab[9] = 2;
  const linhas = Buffer.alloc((lado * 3 + 1) * lado);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) { const o = y * (lado * 3 + 1) + 1 + x * 3; linhas[o] = 60 + (x * 120) / lado; linhas[o + 1] = 90 + (y * 100) / lado; linhas[o + 2] = 170; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}
const PIXEL = pngDeTeste();

/** Contexto descartável por teste; qualquer saída para outra origem falha fechada.
 * Não usar request/APIRequestContext, contas, tokens ou storageState de usuários aqui.
 */
export const test = base.extend<{ safety: void }>({
  safety: [async ({ context }, use) => {
    const external: string[] = [];
    const errors: string[] = [];
    context.on('weberror', event => errors.push(event.error().message));
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) {
        await route.continue();
      } else if (route.request().method() === 'GET' && route.request().resourceType() === 'image' && IMAGENS_DO_1_0.test(url.href)) {
        await route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
      } else {
        external.push(url.origin + url.pathname); // sem query strings/tokens nos relatórios
        await route.abort('blockedbyclient');
      }
    });
    await context.routeWebSocket(/.*/, socket => {
      const url = new URL(socket.url());
      if (url.host === new URL(origin).host && url.protocol === 'ws:') socket.connectToServer();
      else { external.push(url.origin + url.pathname); socket.close(); }
    });
    await use();
    expect(external, 'O teste tentou acessar uma origem externa (requisição bloqueada)').toEqual([]);
    expect(errors, 'Exceções não tratadas no navegador').toEqual([]);
  }, { auto: true }],
});

export { expect };

export async function openDemo(page: Page, role: DemoRole = 'mestre') {
  await page.goto(`?demo=${role}`);
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Diário', exact: true }).getByRole('button', { name: 'Ver registro completo', exact: true })).toBeVisible();
}

export async function navigate(page: Page, name: string) {
  const mobile = (page.viewportSize()?.width ?? 1440) <= 700;
  if (mobile) {
    if (await page.locator('.app.chrome-hidden').count()) {
      await page.locator('.mobile-screen').evaluate(tela => { tela.scrollTop = Math.max(0, tela.scrollTop - 80); });
      await expect(page.locator('.app.chrome-hidden')).toHaveCount(0);
    }
    const nav = page.getByRole('navigation', {name:'Navegação mobile'});
    // Após F5/auth, a barra e o papel da campanha ainda podem estar carregando.
    // Não escolher outro caminho por uma contagem instantânea de elementos.
    await expect(nav).toBeVisible();
    if (['Início','Anotações','Iniciativa','Compêndio','Ficha'].includes(name)) {
      await nav.getByRole('button', {name, exact:true}).click(); return;
    }
    await nav.getByRole('button', {name:'Menu', exact:true}).click();
    const menu = page.getByRole('region', {name:'Menu de navegação'});
    const label = name === 'Personagens' ? /^(Meus personagens|Personagens)$/ : name === 'Campanhas' || name === 'Gerenciar campanhas' ? /^(Minhas|Gerenciar) campanhas$/ : name;
    await menu.getByRole('button', {name:label, exact:true}).click();
    await expect(menu).toHaveCount(0);
  } else {
    // No computador o menu superior tem os favoritos e o botão Módulos; o índice com a pesquisa global é o item Pesquisar; o índice com a pesquisa global é o item Pesquisar.
    const nav = page.getByRole('navigation', { name: 'Menu principal' });
    const botao = nav.getByRole('button', { name: name === 'Compêndio' ? 'Pesquisar' : name, exact: true });
    // favoritos ficam na barra; o resto abre em "Módulos"
    if (!(await botao.isVisible())) await nav.getByRole('button', { name: 'Módulos', exact: true }).click();
    await botao.click();
    if (name === 'Compêndio') await page.getByRole('button', { name: 'Ver o Compêndio completo', exact: true }).filter({ visible: true }).click();
  }
}

export async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
  }), { message: 'A página não deve ultrapassar horizontalmente a janela' }).toBeLessThanOrEqual(1);
}

/** A janela de combatentes fecha ao confirmar a inclusão: abre quando preciso. */
export async function abrirBusca(page: Page) {
  const abrir = page.getByRole('button', { name: 'Adicionar combatentes', exact: true });
  const painel = page.getByRole('dialog', { name: 'Adicionar combatentes', exact: true });
  await expect(abrir.or(painel).first()).toBeVisible();
  if (!(await painel.isVisible())) await abrir.click();
  await expect(painel).toBeVisible();
}

/** Escolhe uma categoria de combatentes: direto se estiver na barra; pelo menu "Mais categorias" quando o painel é estreito. */
export async function escolherCategoria(page: Page, nome: string) {
  await abrirBusca(page);
  const barra = page.getByRole('group', { name: 'Fontes de combatentes', exact: true });
  const direto = barra.locator(':scope > .barra-item', { hasText: nome });
  const mais = barra.getByRole('button', { name: /^Mais categorias/ });
  await expect(direto.or(mais).first()).toBeVisible();
  if (await direto.count()) { await direto.click(); return; }
  await mais.click();
  await barra.getByRole('group', { name: 'Categorias restantes' }).getByRole('button', { name: nome, exact: true }).click();
}

/** Cria um encontro: "Criar encontro" abre a página do encontro já criado, com o nome pronto para editar. */
export async function criarEncontro(page: Page, nome: string) {
  await page.getByRole('button', { name: 'Criar encontro', exact: true }).first().click();
  await page.getByLabel('Novo nome', { exact: true }).fill(nome);
  await page.getByRole('button', { name: 'Salvar nome', exact: true }).click();
  return page.getByRole('region', { name: `Página do encontro ${nome}` });
}

/** Adiciona criaturas avulsas pela janela "Adicionar criatura" da página do encontro. */
export async function adicionarCriaturaAvulsa(page: Page, nomeDoEncontro: string, c: { nome: string; quantidade?: string; pv?: string; ca?: string }) {
  const encontro = page.getByRole('region', { name: `Página do encontro ${nomeDoEncontro}` });
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const janela = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await janela.getByRole('tab', { name: 'Criatura avulsa', exact: true }).click();
  const form = janela.getByRole('form', { name: `Adicionar participante a ${nomeDoEncontro}` });
  await form.getByLabel('Nome', { exact: true }).fill(c.nome);
  if (c.quantidade) await form.getByLabel('Quantidade', { exact: true }).fill(c.quantidade);
  if (c.pv) await form.getByLabel('PV de cada (opcional)', { exact: true }).fill(c.pv);
  if (c.ca) await form.getByLabel('CA (opcional)', { exact: true }).fill(c.ca);
  await form.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
}

/** Volta da página do encontro: no celular a única seta é a do cabeçalho. */
export async function voltarAosEncontros(page: Page) {
  const celular = (page.viewportSize()?.width ?? 1440) <= 700;
  await page.getByRole('button', { name: celular ? 'Voltar' : 'Voltar à lista de encontros', exact: true }).click();
}

export async function fecharBusca(page: Page) {
  const janela = page.getByRole('dialog', { name: 'Adicionar combatentes', exact: true });
  if (await janela.isVisible()) await janela.locator('.modal-fechar').click();
  await expect(janela).toHaveCount(0);
}

/** "Ver como jogador" / "Voltar à visão de mestre": no celular fica no Menu; no computador, no seletor da campanha. */
export async function alternarPrevia(page: Page) {
  const mobile = (page.viewportSize()?.width ?? 1440) <= 700;
  await page.getByRole('button', mobile ? { name: 'Menu', exact: true } : { name: /gerenciar campanhas/i }).click();
  await page.getByRole(mobile ? 'button' : 'menuitem', { name: /^(Ver como jogador|Voltar à visão de mestre)$/ }).click();
}

export const imagemDeTeste = PIXEL.toString("base64");

/** Sai da preparação: informa 10 em quem ainda não tem iniciativa e inicia o combate. */
export async function comecarCombate(page: import('@playwright/test').Page) {
  // quem está fora do combate tem o campo desativado (as linhas não mudam de forma ao marcar); só os ativos formam uma lista estável
  const campos = page.getByLabel(/^(d20|Iniciativa) de /).and(page.locator(':enabled'));
  for (let i = 0, n = await campos.count(); i < n; i++) if (!(await campos.nth(i).inputValue())) await campos.nth(i).fill('10');
  await page.getByRole('button', { name: 'Iniciar combate', exact: true }).click();
}

/** Consulta aberta: no computador, o painel lateral; no celular, a própria tela (com Voltar). */
export const consultaAberta = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 700 ? page.locator('.mobile-screen') : page.getByRole('complementary', { name: 'Painel de consulta' });
export async function fecharConsulta(page: Page) {
  if ((page.viewportSize()?.width ?? 1440) <= 700) await page.locator('.mobile-topbar').getByRole('button', { name: 'Voltar', exact: true }).click();
  else await consultaAberta(page).getByRole('button', { name: 'Fechar consulta', exact: true }).click();
}
