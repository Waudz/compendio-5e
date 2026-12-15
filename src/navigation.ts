import { currentPage, visitPage } from "./tabHistory";
// Navegação por abas (puro, sem React): preservar abas, abrir consultas em grupos e fixar/desafixar.
// Fixação é propriedade da própria aba (`config.pinned`), não o atributo nativo do FlexLayout: o nativo agrupa as fixadas no
// início, impede fechá-las pela interface e impede arrastá-las para fora do painel, o que contraria as decisões aprovadas.
import { Actions, DockLocation, type Model, TabNode, TabSetNode } from "flexlayout-react";
import { aliasDoPersonagem } from "./voltarInterno";
import { activeGroup, findTab, groupCount, groups, tabId, tabJson, type TabSpec } from "./workspace";

export type NavMode = "reuse" | "new" | "newPinned";
export type NavResult = { action: "selected" | "replaced" | "created"; tabId: string };

export const isPinned = (t: TabNode) => (t.getConfig() as { pinned?: boolean } | undefined)?.pinned === true;

export function setPinned(m: Model, id: string, pinned: boolean): void {
  const t = findTab(m, id);
  if (!t || isPinned(t) === pinned) return;
  const config = { ...(t.getConfig() as Record<string, unknown>) };
  if (pinned) config.pinned = true; else delete config.pinned;
  m.doAction(Actions.updateNodeAttributes(id, { config }));
}

const tabsOf = (g: TabSetNode) => g.getChildren().filter((c): c is TabNode => c instanceof TabNode);

/** O menu "Ficha" do jogador mostra o personagem ativo dele: para a navegação, é o mesmo registro que `ficha:<id>`. O espaço de
 *  trabalho informa qual é esse personagem (nulo para o mestre e fora de uma campanha) e qual layout está aberto. */
let jogador: { ficha: () => string | null; modelo: () => Model | null } = { ficha: () => null, modelo: () => null };
export function definirFichaDoJogador(contexto: typeof jogador): void { jogador = contexto; }

const ehMinhaFicha = (s: Pick<TabSpec, "kind" | "ref">) => s.kind === "secao" && s.ref === "meus-personagens";
const ehDoPersonagem = (p: Pick<TabSpec, "kind" | "ref">, id: string) => (p.kind === "ficha" || p.kind === "criador") && (p.ref === id || p.ref === aliasDoPersonagem(id));
function abaCom(m: Model, serve: (p: TabSpec) => boolean, excluir?: string): TabNode | undefined {
  let achada: TabNode | undefined;
  m.visitNodes(n => { if (n instanceof TabNode && n.getId() !== excluir && serve(currentPage(n))) achada = n; });
  return achada;
}

/** Um personagem tem uma aba só, venha ele da lista (`ficha:`), do rascunho local, da criação (`criador:novo-…`) ou do menu "Ficha". */
export function abaDoRegistro(m: Model, spec: TabSpec, excluir?: string): TabNode | undefined {
  const exata = abaCom(m, p => tabId(p) === tabId(spec), excluir);
  if (exata) return exata;
  const ativa = jogador.ficha();
  if (ehMinhaFicha(spec)) return ativa ? abaCom(m, p => ehDoPersonagem(p, ativa), excluir) : undefined;
  if (spec.kind !== "ficha" && spec.kind !== "criador") return undefined;
  return abaCom(m, p => ehDoPersonagem(p, spec.ref), excluir)
    ?? (ativa && (spec.ref === ativa || spec.ref === aliasDoPersonagem(ativa)) ? abaCom(m, ehMinhaFicha, excluir) : undefined);
}

/** O personagem já está numa aba própria (fora do menu "Ficha")? Quem troca o personagem ativo foca essa aba em vez de montá-lo de novo. */
export function personagemEmOutraAba(id: string): boolean {
  const m = jogador.modelo();
  return !!m && !!abaCom(m, p => ehDoPersonagem(p, id));
}

/** Seleciona a aba que já representa o registro (e atualiza o título, ex.: campanha renomeada). Não altera a fixação.
 *  A aba "Ficha" que já mostra o personagem só é selecionada; uma aba do personagem com alteração pendente também. */
function focusExisting(m: Model, existing: TabNode, spec: TabSpec, isDirty: (id: string) => boolean = () => false): void {
  const atual = currentPage(existing);
  const manter = (spec.kind === "ficha" && ehMinhaFicha(atual)) || (ehMinhaFicha(spec) && !ehMinhaFicha(atual) && (isDirty(existing.getId()) || isDirty(tabId(atual))));
  if (!manter) {
    visitPage(m, existing.getId(), spec);
    const title = spec.title?.trim().slice(0, 40);
    if (title && title !== existing.getName()) m.doAction(Actions.renameTab(existing.getId(), title));
  }
  m.doAction(Actions.selectTab(existing.getId()));
  const g = existing.getParent(); if (g) m.doAction(Actions.setActiveTabset(g.getId()));
}

/** Aba que o clique normal substitui: a selecionada do grupo ativo ou, se ela estiver fixada, outra não fixada do mesmo grupo. */
export function alvoDaNavegacao(m: Model): TabNode | undefined {
  const group = activeGroup(m);
  if (!group) return undefined;
  const selecionada = group.getSelectedNode();
  return selecionada instanceof TabNode && !isPinned(selecionada) ? selecionada : tabsOf(group).reverse().find(t => !isPinned(t));
}

/** Navegação pelo menu: foca a aba que já mostra o destino; senão substitui o conteúdo da aba atual. Aba nova só quando pedida. */
export function navigate(m: Model, spec: TabSpec, mode: NavMode = "reuse", isDirty: (id: string) => boolean = () => false): NavResult {
  // Anotações: cada comando "nova aba" deve criar uma instância independente,
  // mesmo quando a seção já está aberta em outro grupo.
  if (spec.kind === "secao" && spec.ref === "planejamento" && mode !== "reuse") {
    let instance = 2;
    while (findTab(m, tabId({ ...spec, instance }))) instance++;
    spec = { ...spec, instance };
  }
  const existing = abaDoRegistro(m, spec);
  if (existing) {
    focusExisting(m, existing, spec, isDirty);
    if (mode === "newPinned") setPinned(m, existing.getId(), true);
    return { action: "selected", tabId: existing.getId() };
  }
  const atual = mode === "reuse" ? alvoDaNavegacao(m) : undefined;
  // com alterações pendentes a aba é preservada: o destino abre ao lado
  if (atual && !isDirty(atual.getId()) && !isDirty(tabId(currentPage(atual)))) {
    visitPage(m, atual.getId(), spec);
    m.doAction(Actions.selectTab(atual.getId()));
    const g = atual.getParent(); if (g) m.doAction(Actions.setActiveTabset(g.getId()));
    return { action: "replaced", tabId: atual.getId() };
  }
  let instance=spec.instance??1;while(findTab(m,tabId({...spec,instance})))instance++;
  spec={...spec,instance};
  const id=tabId(spec);
  const group = activeGroup(m);
  if (!group) return { action: "selected", tabId: id };
  const pinned = mode === "newPinned";
  const json = tabJson({ ...spec, pinned });
  m.doAction(Actions.addTab(json, group.getId(), DockLocation.CENTER, -1, true));
  m.doAction(Actions.setActiveTabset(group.getId()));
  return { action: "created", tabId: id };
}

/** Ids das outras abas NORMAIS (não fixadas) do mesmo painel: alvo de "Fechar outras abas normais". */
export function otherNormalTabs(m: Model, id: string): string[] {
  const g = findTab(m, id)?.getParent();
  return g instanceof TabSetNode ? tabsOf(g).filter(t => t.getId() !== id && !isPinned(t)).map(t => t.getId()) : [];
}

export function closeTabs(m: Model, ids: string[]): void {
  ids.forEach(i => { if (findTab(m, i)) m.doAction(Actions.deleteTab(i)); });
}

/** Abertura explícita: foca registro existente ou abre no grupo escolhido.
 * Há no máximo dois grupos. No celular, usam o grupo atual; "neste grupo" abre como aba ao lado da origem.
 */
export function openContentLink(m: Model, spec: TabSpec, originTabId?: string, mobile = false, noGrupoDaOrigem = false): NavResult {
  const existing = abaDoRegistro(m, spec);
  if (existing) { focusExisting(m, existing, spec); return { action: "selected", tabId: existing.getId() }; }
  let instance=spec.instance??1;while(findTab(m,tabId({...spec,instance})))instance++;
  spec={...spec,instance};const id=tabId(spec);
  const colunas = groups(m);
  const origem = originTabId ? findTab(m, originTabId)?.getParent() : activeGroup(m);
  const source = origem instanceof TabSetNode ? origem : activeGroup(m);
  const same = mobile || noGrupoDaOrigem;
  const target = same ? source : colunas.find(g => g !== source) ?? source;
  if (!target) return { action: "selected", tabId: id };
  const split = !same && groupCount(m) < 2;
  m.doAction(Actions.addTab(tabJson(spec), target.getId(), split ? DockLocation.RIGHT : DockLocation.CENTER, -1, true));
  const parent = findTab(m, id)?.getParent();
  if (parent instanceof TabSetNode) m.doAction(Actions.setActiveTabset(parent.getId()));
  return { action: "created", tabId: id };
}

/** Abre no outro grupo, criando-o se preciso. Se o registro já estiver aberto no grupo de origem, a aba passa para o outro. */
export function openAoLado(m: Model, spec: TabSpec, originTabId?: string): NavResult {
  const origem = originTabId ? findTab(m, originTabId)?.getParent() : activeGroup(m);
  const existing = abaDoRegistro(m, spec);
  if (existing && origem && existing.getParent() === origem && existing.getId() !== originTabId) {
    const outro = groups(m).find(g => g !== origem);
    m.doAction(Actions.moveNode(existing.getId(), (outro ?? (origem as TabSetNode)).getId(), outro ? DockLocation.CENTER : DockLocation.RIGHT, -1, true));
  }
  return openContentLink(m, spec, originTabId, false, false);
}

/** Computador: uma área principal só, sem abas nem colunas. Mantém a página aberta (aba selecionada do grupo ativo, ou a primeira),
 *  descarta as outras e a fixação. O celular não usa isto: lá as abas seguem como estão. Devolve true se mudou algo. */
export function colapsarEmUmaAba(m: Model): boolean {
  const todas: TabNode[] = [];
  m.visitNodes(n => { if (n instanceof TabNode) todas.push(n); });
  const gs = groups(m);
  if (todas.length === 0) return false;
  const selecionada = m.getActiveTabset()?.getSelectedNode();
  const manter = selecionada instanceof TabNode ? selecionada : todas[0];
  const pinned = isPinned(manter);
  if (todas.length === 1 && gs.length <= 1 && !pinned) return false;
  todas.filter(t => t !== manter).forEach(t => { if (findTab(m, t.getId())) m.doAction(Actions.deleteTab(t.getId())); });
  const g = findTab(m, manter.getId())?.getParent();
  groups(m).filter(x => x !== g).forEach(x => { if (m.getNodeById(x.getId())) m.doAction(Actions.deleteTabset(x.getId())); });
  if (pinned) setPinned(m, manter.getId(), false);
  if (g instanceof TabSetNode) m.doAction(Actions.setActiveTabset(g.getId()));
  return true;
}
