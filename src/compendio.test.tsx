// @vitest-environment jsdom
// Compêndio real (seção e página de item) na navegação do aplicativo: busca, filtros, lista/grade, detalhes, links entre itens.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CampaignApi, Membership } from './campaigns';
import { activeKey } from './CampaignsContext';
import { storageKey } from './persistence';
import { me, memoryStorage, renderApp } from './testUtils';

const camp = { id: 'ca', name: 'Mesa dos Dragões', description: 'Desc.', created_at: '' };
const mestre: Membership = { role: 'mestre', campaign: camp };
const apiC = (m: Membership) => ({ list: async () => ({ ok: true, data: [m] }) }) as unknown as CampaignApi;
let mobile = false;

beforeEach(() => {
  mobile = false;
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile && q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, '', '/'); localStorage.setItem(activeKey(me.id), 'ca');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const strip = '.flexlayout__tabset_tabbar_inner .flexlayout__tab_button_content';
const abas = () => [...document.querySelectorAll(strip)].map(e => e.textContent?.replace(/\s*\(fixada\)$/, ''));
const menu = () => within(screen.getByRole('navigation', { name: 'Menu principal' }));
const montar = () => renderApp({ api: apiC(mestre) });
const abrirCompendio = async () => { await waitFor(() => expect(menu().getByRole('button', { name: 'Pesquisar' })).toBeTruthy()); fireEvent.click(menu().getByRole('button', { name: 'Pesquisar' })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" })); await screen.findByRole('heading', { name: 'Compêndio' }); fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' })); fireEvent.click(screen.getByRole('button',{name:/^Itens /})); };
/** Cartão do Compêndio: o nome acessível é o texto visível (nome + subtítulo), sem aria-label (WCAG 2.5.3). */
const cartao = (nome: string, subtitulo?: string) => screen.getByRole('button', { name: n => (subtitulo ? n.startsWith(`${nome} ${subtitulo}`) : n === nome || n.startsWith(nome + ' ')) });
const pesquisar = (t: string) => fireEvent.change(screen.getByLabelText('Pesquisar no Compêndio'), { target: { value: t } });
const resultados = () => within(screen.getByRole('list', { name: 'Resultados do Compêndio' })).queryAllByRole('listitem');

describe('Compêndio na navegação real', () => {
  it('a seção deixa de ser placeholder: mostra o catálogo, pagina a lista e informa a fonte', async () => {
    await montar(); await abrirCompendio();
    expect(screen.queryByText(/ainda não foi desenvolvido/)).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('710 resultados (mostrando 60)');
    expect(resultados()).toHaveLength(60);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mais' }));
    expect(resultados()).toHaveLength(120);
    expect(screen.queryByText(/SRD/)).toBeNull();
  });

  it('pesquisa por nome em português (sem acento), em inglês e sem resultado', async () => {
    await montar(); await abrirCompendio();
    pesquisar('rapieira'); expect(resultados()).toHaveLength(1); expect(cartao('Rapieira')).toBeTruthy();
    pesquisar('longsword'); expect(cartao('Espada longa')).toBeTruthy();
    pesquisar('RAÇÕES'); expect(cartao('Rações')).toBeTruthy();
    pesquisar('zzzz-inexistente'); expect(resultados()).toHaveLength(0); expect(screen.getByTestId('compendio-vazio')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('0 resultados');
  });

  it('filtros por categoria e raridade combinam com a busca; mudar o filtro volta à primeira página', async () => {
    await montar(); await abrirCompendio();
    if (!document.querySelector('.cat-filtros')) fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
    fireEvent.change(screen.getByLabelText('Filtrar por categoria'), { target: { value: 'armadura' } });
    expect(screen.getByRole('status').textContent).toBe('12 resultados');
    fireEvent.change(screen.getByLabelText('Filtrar por categoria'), { target: { value: 'escudo' } });
    expect(resultados().map(l => l.textContent)).toEqual([expect.stringContaining('Escudo')]);
    fireEvent.change(screen.getByLabelText('Filtrar por categoria'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Filtrar por raridade'), { target: { value: 'legendary' } });
    expect(screen.getByRole('status').textContent).toBe('42 resultados');
    pesquisar('espada'); expect(resultados().length).toBeGreaterThan(0); expect(resultados().length).toBeLessThan(42);
  });

  it('alterna lista/grade mantendo o mesmo conteúdo', async () => {
    await montar(); await abrirCompendio();
    const lista = screen.getByRole('list', { name: 'Resultados do Compêndio' });
    expect(lista.getAttribute('data-view')).toBe('lista');
    fireEvent.click(screen.getByRole('button', { name: 'Visualizar em grade' }));
    expect(lista.getAttribute('data-view')).toBe('grade');
    expect(screen.getByRole('button', { name: 'Visualizar em lista' })).toBeTruthy();
    expect(resultados()).toHaveLength(60);
  });

  it('abrir um item cria a página dele, em aba com o nome do item, com os dados da definição compartilhada', async () => {
    await montar(); await abrirCompendio();
    pesquisar('espada longa'); fireEvent.click(cartao('Espada longa'));
    const detalhe = await screen.findByRole('article', { name: 'Detalhes de Espada longa' });
    const fatos = within(detalhe.querySelector('.item-fatos') as HTMLElement);
    expect(fatos.getByText('Dano').nextSibling?.textContent).toBe('1d8 cortante (1d10 com duas mãos)');
    expect(fatos.getByText('Custo').nextSibling?.textContent).toBe('15 PO');
    expect(fatos.getByText('Peso').nextSibling?.textContent).toBe('1,5 kg');
    expect(within(detalhe).getByText(/Atribuição/)).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Espada longa', level: 1 })).toBeTruthy();
    // a carta não troca de página; Expandir leva à apresentação completa na mesma aba
    expect(abas()).toEqual(['Itens']);
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Consulta do Compêndio' })).getByRole('button', { name: 'Expandir para página completa' }));
    await waitFor(() => expect(abas()).toEqual(['Espada longa']));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pacote lista os componentes como links para os itens; clicar abre o item', async () => {
    await montar(); await abrirCompendio();
    pesquisar('pacote de explorador'); fireEvent.click(cartao('Pacote de Explorador'));
    const pacote = within(await screen.findByRole('region', { name: 'Conteúdo do pacote' }));
    expect(pacote.getAllByRole('listitem')).toHaveLength(8);
    expect(pacote.getAllByRole('listitem').filter(l => l.textContent?.startsWith('10 ×'))).toHaveLength(2);   // 10 tochas e 10 rações
    fireEvent.click(pacote.getByRole('button', { name: 'Mochila' }));
    expect(await screen.findByRole('heading', { name: 'Mochila' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à carta anterior' }));
    expect(await screen.findByRole('region', { name: 'Conteúdo do pacote' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar consulta' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByLabelText('Pesquisar no Compêndio') as HTMLInputElement).value).toBe('pacote de explorador');
  });

  it('abas restauradas: item existente ganha o nome certo e item inexistente mostra erro claro (sem quebrar)', async () => {
    localStorage.setItem(storageKey({ user: me.id, campaign: 'ca', device: 'navegador' }), JSON.stringify({ version: 2, layout: { type: 'row', children: [{ type: 'tabset', id: 'grupo-1', weight: 100, active: true, selected: 1, children: [{ type: 'tab', id: 'item:longsword' }, { type: 'tab', id: 'item:nao-existe' }] }] } }));
    await montar();
    expect(await screen.findByText(/Item não encontrado no catálogo desta revisão/)).toBeTruthy();
    expect(abas()).toEqual(['Espada longa', 'Item nao-existe']);
  });

  it('inclui o Compêndio na navegação do jogador e do mestre (sem expor nada além do catálogo público de itens)', async () => {
    await montar(); await waitFor(() => expect(menu().getByRole('button', { name: 'Pesquisar' })).toBeTruthy());
    cleanup();
    await renderApp({ api: apiC({ role: 'jogador', campaign: camp }) });
    await waitFor(() => expect(menu().getByRole('button', { name: 'Pesquisar' })).toBeTruthy());
    expect(menu().queryByRole('button', { name: 'Iniciativa' })).toBeNull();
  });
});

describe('Compêndio no celular', () => {
  beforeEach(() => { mobile = true; });
  it('barra inferior abre o Compêndio, o item ocupa a tela e voltar retorna à busca', async () => {
    await montar();
    const barra = () => within(screen.getByRole('navigation', { name: 'Navegação mobile' }));
    await waitFor(() => expect(document.querySelector('.mobile-page-title')?.textContent).toBe(camp.name));
    fireEvent.click(barra().getByRole('button', { name: 'Compêndio' }));
    fireEvent.click(within(await screen.findByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' })); fireEvent.click(screen.getByRole('button',{name:/^Itens /}));
    await screen.findByLabelText('Pesquisar no Compêndio');
    pesquisar('escudo'); fireEvent.click(cartao('Escudo', 'Escudo'));
    expect(await screen.findByRole('article', { name: 'Detalhes de Escudo' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Voltar'}));
    expect(screen.queryByRole('article', { name: 'Detalhes de Escudo' })).toBeNull();
    expect(await screen.findByLabelText('Pesquisar no Compêndio')).toBeTruthy();
  });
});
