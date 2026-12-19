import { AdotarRetratosDosNpcs } from "./npc/RetratoDoNpc";
import { convitePendente } from "./convite";
import { nomeDoRegistro } from "./rules/nome-exibicao";
import {retornoLocal,passosLocais,useVersaoRetornoLocal} from "./retornoLocal";
import {useIdentidades} from "./compendio/consulta";
import { CICLO_ACESSO, type DetalheAcesso } from "./CicloPersonagens";
import {tituloCategoria} from "./Compendio";
import { PageViewport } from "./PageViewport";
import { VoltarPaginaContext } from "./voltarPagina";
import { currentPage, historyOf, visitPage, stepHistory } from "./tabHistory";
import { SincronizadorDeFixados } from "./compendio/fixados";
import { NotificacoesProvider, SinoNotificacoes } from "./compendio/Notificacoes";
import { secaoDaConsulta } from "./compendio/secaoDaConsulta";
import { ehCategoriaDeRegra } from "./Compendio";
import { CatalogoDaCampanha } from "./compendio/CatalogoDaCampanha";
import { useVersaoCatalogo } from "./catalogue/campanha";
import { useConhecimento, itemConhecido } from "./compendio/conhecimento";
import { jogadorPodeAdicionar } from "./catalogue/disponibilidade";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Action, Actions, Layout, type Model, TabNode, TabSetNode } from "flexlayout-react";
import { Maximize, ArrowLeft, ArrowRight, House as HomeIcon, UserRound } from "lucide-react";
import "flexlayout-react/style/dark.css";
import { useAuth } from "./AuthContext";
import { Carregando } from "./ui/Carregando";
import { ModoJogadorProvider,  useCampaigns } from "./CampaignsContext";
import {useModoJogador} from "./modoJogador";
import { ContextMenu, type MenuItem, type MenuState } from "./ContextMenu";
import { useChromeHidden } from "./chromeHide";
import { Mobile } from "./Mobile";
import { NavItem } from "./NavItem";
import { closeTabs, colapsarEmUmaAba, isPinned, navigate, openContentLink as openContent, otherNormalTabs, setPinned, type NavMode, abaDoRegistro, definirFichaDoJogador } from "./navigation";
import { lerFichaAtiva } from "./ficha/fichaAtiva";
import { UnsavedContext, useUnsavedRegistry } from "./unsaved";
import { findTab } from "./workspace";
import { consumirVoltar, EVENTO_FECHAR_TELA, pedirFicha, registrarAliasPersonagem } from "./voltarInterno";
import { lerMapaAba } from "./criador/recuperacao";
import { registrarTitulo, tituloDe, useVersaoRegistros } from "./registrosStore";
import { tituloDoRegistro } from "./registros";
import { useRegistros } from "./RegistrosContext";
import { Panel } from "./Panel";
import { AbrirEmAbaContext, OrigemAbaContext } from "./abrirEmAba";
import { AnfitriaoDeConfirmacao } from "./ui/ConfirmarGlobal";
import { BarraDePwa } from "./BarraDePwa";
import { MenuSuperior } from "./MenuSuperior";
import { abrirEmNovaAbaDoNavegador, entradaNova, fragmentoDaPagina, lerEndereco } from "./enderecoDaPagina";
import { AnotacoesRapidas, BotaoAnotacoesRapidas } from "./AnotacoesRapidas";
import { AbrirCartaContext } from "./compendio/ConsultaCarta";
import { PainelConsulta, usePainelConsulta } from "./PainelConsulta";
import { EVENTO_REVER_REGISTRO } from "./ui/pedidoDeRegistro";
import { tituloPrevia, useVersaoTituloPrevia } from "./compendio/tituloPrevia";
import { tituloDaAba, useVersaoTituloDaAba } from "./ui/tituloDaAba";
import { hasSavedLayout, loadLayout, saveLayout, type Scope } from "./persistence";
import { srdItem } from "./catalogue/srd-2014-items";
import { defaultTitle, campaignsHub, firstVisitModel, tabId, closeTab, createModel, isColumnsOnly, normalizeEmptyPanels, prepareMove, visibleSections, type TabSpec } from "./workspace";

// Só estas ações do FlexLayout são aceitas: sem popout, janela flutuante, maximizar, bordas ou subgrupos.
const allowedActions = new Set([Actions.GROUP, Actions.ADD_TAB, Actions.DELETE_TAB, Actions.SELECT_TAB, Actions.MOVE_NODE, Actions.DELETE_TABSET, Actions.SET_ACTIVE_TABSET, Actions.ADJUST_WEIGHTS]);
const mobileQuery = "(max-width:700px)";

function useMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(mobileQuery).matches);
  useEffect(() => {
    const q = window.matchMedia(mobileQuery), on = () => setMobile(q.matches);
    q.addEventListener("change", on); return () => q.removeEventListener("change", on);
  }, []);
  return mobile;
}

/** Só existe com sessão. `key` por usuário: trocar de conta descarta TODO o estado do espaço de trabalho (nada vaza entre contas). */
/** Botão de abas ocultas: sem texto no DOM (a quantidade e o símbolo vêm do CSS), para o nome acessível do botão ("Hidden tabs") não divergir do texto visível (WCAG 2.5.3). */
const ICONES = { more: (_n: unknown, ocultas: readonly unknown[]) => <span className="aba-mais" aria-hidden="true" data-n={ocultas.length || ""}/> };

export default function App() {
  const { status, user } = useAuth();
  const { loading, active, error } = useCampaigns();
  const readyFor = useRef<string | null>(null);
  if (status !== "authenticated" || !user) { readyFor.current = null; return null; }
  // Não monte o workspace provisório antes de resolver a primeira campanha.
  if (!loading && !error) readyFor.current = user.id;
  if (readyFor.current !== user.id && !active) {
    if (error) return <CampaignLoadError/>;
    return <div className="esq-app"><div className="esq-app-barra" aria-hidden="true"><span className="esq-imagem esq-app-logo"/><span className="esq-barra esq-app-campanha"/><span className="esq-app-abas">{Array.from({ length: 5 }, (_, i) => <span key={i} className="esq-barra"/>)}</span></div>
      <div className="content"><Carregando texto="Carregando suas campanhas…" forma="pagina"/></div></div>;
  }
  return <ModoJogadorProvider key={user.id}><EspacoComPrevia userId={user.id}/></ModoJogadorProvider>;
}

function EspacoComPrevia({userId}:{userId:string}) {
 return <Workspace userId={userId}/>;
}

function CampaignLoadError() {
  const { refresh } = useCampaigns();
  return <div role="alert">Não foi possível carregar suas campanhas. <button type="button" onClick={() => void refresh()}>Tentar novamente</button></div>;
}

function Workspace({ userId }: { userId: string }) {
  // Espaço de trabalho por usuário + campanha ativa + dispositivo: ao trocar, carrega o layout daquele escopo.
  const { status } = useAuth();
  const retornoVersao=useVersaoRetornoLocal();
  const visao = useModoJogador(), previa = visao.ativa;
  const {items:identidadesPublicas}=useIdentidades();
  const { active, activeId: campaignId, memberships, setActive } = useCampaigns();
  const {items: conhecidosCatalogo}=useConhecimento();
  const scope: Scope = { user: userId, campaign: campaignId ?? "nenhuma", device: "navegador" };
  const scopeKey = `${scope.user}|${scope.campaign}|${scope.device}`;
  const scopeRef = useRef(scope); scopeRef.current = scope;
  const mobile = useMobile();
  const [model, setModel] = useState<Model>(() => {
    // Primeira vez nesta campanha (também no primeiro carregamento): só o Início. Layout salvo nunca é alterado.
    if (!hasSavedLayout(scope) && scope.campaign !== "nenhuma") return firstVisitModel(scope.campaign, memberships.find(x => x.campaign.id === scope.campaign)?.campaign.name);
    const m = createModel(loadLayout(scope)); if (!mobile) colapsarEmUmaAba(m);   // computador: uma área principal, sem abas
    return m;
  });
  const modelRef = useRef(model); modelRef.current = model;
  const [modelKey, setModelKey] = useState(scopeKey);
  const [, redraw] = useState(0);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const registrosApi = useRegistros(), pedidos = useRef(new Set<string>());
  const registrosV = useVersaoRegistros();   // títulos de registros abertos mudam o rótulo das abas
  const painel = usePainelConsulta();
  // outra campanha, outra conta ou o modo jogador: o painel não leva consultas de um contexto para outro
  useEffect(() => { painel.fechar(); }, [scopeKey, previa]); // eslint-disable-line react-hooks/exhaustive-deps
  const chromeHidden = useChromeHidden(mobile);
  const good = useRef(model.toJson());
  const positions = useRef(new Map<string,number>());
  const closed = useRef<ReturnType<TabNode["toJson"]>[]>([]);
  const historySelection = useRef<string | null>(null);
  const refresh = useCallback(() => redraw(n => n + 1), []);
  const labelRef = useRef<(id: string) => string>(id => id);
  const unsaved = useUnsavedRegistry(id => labelRef.current(id));   // alterações não salvas por aba (editores registram)
  if (modelKey !== scopeKey) {
    // Primeira vez nesta campanha: abre o Início (ex.: logo após entrar por convite).
    const m = !hasSavedLayout(scope) && scope.campaign !== "nenhuma" ? firstVisitModel(scope.campaign, memberships.find(x => x.campaign.id === scope.campaign)?.campaign.name) : createModel(loadLayout(scope));
    if (!mobile) colapsarEmUmaAba(m);
    modelRef.current = m; good.current = m.toJson(); closed.current=[]; positions.current.clear(); setMenu(null); setModelKey(scopeKey); setModel(m); } // troca de escopo: outro espaço de trabalho

  // Toda mudança passa por aqui: valida a restrição de colunas (reverte se violada) e persiste.
  const onModelChange = useCallback((m: Model) => {
    // Um callback atrasado do layout anterior não pode gravar no escopo atual.
    if (m !== modelRef.current) return;
    if (normalizeEmptyPanels(m)) return;   // painel que recebeu aba deixa de ser "vazio intencional"; a ação de correção volta aqui
    const json = m.toJson();
    if (!isColumnsOnly(json)) { const restored = createModel(good.current); modelRef.current = restored; setModel(restored); return; }
    const existing = new Set((json.layout.children??[]).flatMap(g=>(g.children??[]).map(t=>t.id)));
    const removed=(good.current.layout.children??[]).flatMap(g=>g.children??[]).filter(t=>t.type==="tab"&&!existing.has(t.id));
    closed.current=[...closed.current,...removed as ReturnType<TabNode["toJson"]>[]].slice(-20);
    good.current = json; saveLayout(json, scopeRef.current);
    const selected = m.getActiveTabset()?.getSelectedNode();
    const selectedId = selected instanceof TabNode ? `${selected.getId()}@${historyOf(selected).index}` : null;
    if (selectedId && selectedId !== historySelection.current) {
      historySelection.current = selectedId;
    }
    refresh();
  }, [refresh, scopeKey]);
  // Fechar aba/coluna pelos botões do FlexLayout também respeita alterações não salvas.
  const onAction = useCallback((a: Action) => {
    if (!allowedActions.has(a.type)) return undefined;
    if (a.type === Actions.DELETE_TAB && unsaved.api.isDirty(a.data.node as string)) { unsaved.api.guard([a.data.node as string], () => { model.doAction(a); }); return undefined; }
    if (a.type === Actions.DELETE_TABSET) {
      const g = model.getNodeById(a.data.node as string), ids = g instanceof TabSetNode ? g.getChildren().map(c => c.getId()) : [];
      if (ids.some(unsaved.api.isDirty)) { unsaved.api.guard(ids, () => { model.doAction(a); }); return undefined; }
    }
    return prepareMove(model, a);   // recusa/ajusta movimentos (divisão com aba única)
  }, [model, unsaved.api]);
  // Navegação: o menu seleciona uma aba existente ou cria outra, sem substituir conteúdo aberto.
  // o menu "Ficha" e as abas do mesmo personagem são um registro só (uma instância montada)
  definirFichaDoJogador({ ficha: () => (active?.role === "jogador" && campaignId ? lerFichaAtiva(userId, campaignId) : null), modelo: () => modelRef.current });
  // O menu preserva abas; visit navega localmente; openContentLink só abre consultas explicitamente.
  // Depois de recarregar, a aba de um personagem criado nela (`criador:novo-…`) continua sendo a aba dele.
  const lembrarCriados = useCallback(() => model.visitNodes(n => {
    const c = n instanceof TabNode ? currentPage(n) : null;
    if (c?.kind !== "criador" || !c.ref || !campaignId) return;
    const real = lerMapaAba(userId, campaignId, c.ref); if (real) registrarAliasPersonagem(real, c.ref);
  }), [model, userId, campaignId]);
  const abrindo = useCallback((s: TabSpec) => { if (s.kind === "ficha" || s.kind === "criador") { lembrarCriados(); pedirFicha(s.ref); } }, [lembrarCriados]);
  // Consulta ao lado (ficha de monstro pela Iniciativa, "Abrir no painel lateral"): painel de consulta no computador;
  // no celular, na própria tela, para Voltar devolver ao combate.
  const aoLado = useCallback((s: TabSpec, origem?: string) => {
    if (!mobile) { abrindo(s); painel.iniciar(s); return; }
    const id = origem ?? model.getActiveTabset()?.getSelectedNode()?.getId();
    if (id) unsaved.api.guard([id], () => { abrindo(s); visitPage(model, id, s); onModelChange(model); });
  }, [model, mobile, abrindo, onModelChange, unsaved.api, painel.iniciar]);
  const openMenu = useCallback((s: TabSpec, mode: NavMode = "reuse") => {
    // Computador: a área principal é uma só. Ctrl+clique (modo "new") abre no painel lateral; o clique normal troca a página
    // depois de resolver alterações não salvas.
    if (!mobile) {
      if (mode !== "reuse") { aoLado(s); return; }
      const atual = modelRef.current.getActiveTabset()?.getSelectedNode()?.getId();
      const ir = () => { abrindo(s); navigate(modelRef.current, s, "reuse"); onModelChange(modelRef.current); };
      if (atual) unsaved.api.guard([atual], ir); else ir();
      return;
    }
    abrindo(s); navigate(model, s, mode, unsaved.api.isDirty); onModelChange(model);
  }, [model, mobile, onModelChange, unsaved.api, abrindo, aoLado]);
  const openContentLink = useCallback((s: TabSpec, originTabId?: string, noGrupoDaOrigem?: boolean) => {
    if (!mobile) { aoLado(s, originTabId); return; }
    abrindo(s); openContent(model, s, originTabId, mobile, noGrupoDaOrigem); onModelChange(model);
  }, [model, onModelChange, mobile, abrindo, aoLado]);
  useEffect(() => {
    const fechar = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (!findTab(modelRef.current, id)) return; closeTab(modelRef.current, id); onModelChange(modelRef.current); };
    window.addEventListener(EVENTO_FECHAR_TELA, fechar); return () => window.removeEventListener(EVENTO_FECHAR_TELA, fechar);
  }, [onModelChange]);
  // o ciclo de vida tirou o acesso: fecha as páginas daquele personagem, inclusive as guardadas para reabrir
  useEffect(() => {
    const perder = (event: Event) => {
      const d = (event as CustomEvent<DetalheAcesso>).detail;
      if (d.campaignId !== campaignId) return;
      const alvo = (kind: string, ref: string) => (d.kinds as string[]).includes(kind) && (d.ids.includes(ref) || d.ids.includes(lerMapaAba(userId, d.campaignId, ref) ?? ""));
      const fechar: string[] = [];
      modelRef.current.visitNodes(n => { if (n instanceof TabNode) { const p = currentPage(n); if (alvo(p.kind, p.ref)) fechar.push(n.getId()); } });
      closed.current = closed.current.filter(t => { const [kind, ref] = (t.id ?? "").split(":"); return !alvo(kind, ref ?? ""); });
      if (!fechar.length) return;
      fechar.forEach(id => { unsaved.api.register(id, null); closeTab(modelRef.current, id); });
      onModelChange(modelRef.current);
    };
    window.addEventListener(CICLO_ACESSO, perder); return () => window.removeEventListener(CICLO_ACESSO, perder);
  }, [userId, campaignId, onModelChange, unsaved.api]);
  // O histórico do navegador acompanha a seleção, não recria nem apaga abas.
  useEffect(() => {
    const selected = modelRef.current.getActiveTabset()?.getSelectedNode();
    const initial = selected instanceof TabNode ? selected.getId() : null;
    const indice = selected instanceof TabNode ? historyOf(selected).index : 0;
    historySelection.current = initial && `${initial}@${indice}`;
    // No celular quem cuida do histórico do navegador é Mobile.tsx (entrada-base própria); aqui só o computador.
    if(mobile)return;
    // Voltar do navegador (e o botão do mouse) usa só o histórico da ABA ATUAL: duas entradas fixas (base e atual) e nenhuma por troca de aba.
    if (initial) { window.history.replaceState({ ...window.history.state, compendioTab: initial, compendioIndex: indice, compendioScope: scopeKey, compendioBase: true }, ""); window.history.pushState({ ...window.history.state, compendioTab: initial, compendioIndex: indice, compendioScope: scopeKey, compendioBase: false }, ""); }
    const onPop = (event: PopStateEvent) => {
      if (consumirVoltar(event)) return;   // ex.: sair da edição da ficha antes de trocar de aba
      const state = event.state as { compendioScope?: string; compendioBase?: boolean } | null;
      if (state?.compendioScope !== scopeKey || !state.compendioBase) return;
      // chegou à entrada-base: recua a aba atual (se houver passo) e recria a entrada atual
      const aba = modelRef.current.getActiveTabset()?.getSelectedNode();
      window.history.pushState({ ...state, compendioBase: false }, "");
      if (!(aba instanceof TabNode)) return;
      const local = retornoLocal(aba.getId()) ?? passosLocais(aba.getId())?.voltar, indiceAtual = historyOf(aba).index;
      if (local) unsaved.api.guard([aba.getId()], local);
      else if (indiceAtual > 0) unsaved.api.guard([aba.getId()], () => { stepHistory(modelRef.current, aba.getId(), indiceAtual - 1); onModelChange(modelRef.current); });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [scopeKey, modelKey, mobile]);
  const inviteOpenedScope = useRef<string | null>(null);
  useEffect(() => {
    if (!convitePendente() || status === "loading") return;
    if (inviteOpenedScope.current === scopeKey) return;
    inviteOpenedScope.current = scopeKey;
    openMenu({ kind: "secao", ref: "campanhas" }, mobile ? "new" : "reuse");   // no celular a abertura pelo convite nunca substitui a aba em uso
  }, [openMenu, status, scopeKey]);
  const run = (fn: () => void) => () => { fn(); onModelChange(model); };
  const closeMenu = useCallback(() => setMenu(null), []);
  const guarded = (ids: string[], fn: () => void) => () => unsaved.api.guard(ids, () => { fn(); onModelChange(model); });
  /** Menu dos itens de navegação (botão direito, tecla de menu ou toque prolongado). */
  const showNavMenu = (s:TabSpec,x:number,y:number) => setMenu({x,y,items:[
    {label:"Abrir",onSelect:()=>visit(s)},
    ...(mobile?[{label:"Abrir em nova guia",onSelect:()=>openContentLink(s,undefined,true)}]:[{label:"Abrir no painel lateral",onSelect:()=>aoLado(s)},{label:"Abrir em nova guia",onSelect:()=>abrirEmNovaAbaDoNavegador(s,campaignId)}]),
  ]});

  const homeSpec: TabSpec = active ? { kind: "campanha", ref: active.campaign.id, title: active.campaign.name } : { kind: "secao", ref: campaignsHub.page };
  /** Seletor discreto junto à campanha ativa: trocar (protegendo alterações não salvas) e acesso à gestão de campanhas. Cada campanha tem o seu layout. */
  const showCampaignMenu = (x: number, y: number) => setMenu({ x, y, items: [
    ...memberships.map(m => ({ label: m.campaign.id === active?.campaign.id ? `${m.campaign.name} (ativa)` : m.campaign.name, disabled: m.campaign.id === active?.campaign.id,
      onSelect: () => { void unsaved.api.confirmAll().then(ok => { if (ok) setActive(m.campaign.id); }); } })),
    ...(memberships.length ? ["-" as const] : []),
    ...(active?.role === "mestre" ? [{ label: "Configurações da campanha…", onSelect: () => openMenu({ kind: "secao", ref: "configuracoes" }) }] : []),
    { label: "Gerenciar campanhas…", onSelect: () => openMenu({ kind: "secao", ref: campaignsHub.page }) },
    ...(visao.permitida ? [{ label: visao.ativa ? "Voltar à visão de mestre" : "Ver como jogador", onSelect: () => { void unsaved.api.confirmAll().then(ok => { if (ok) visao.alternar(); }); } }] : []),
  ] });

  /** Celular: opções da aba (fixar, fechar), sem itens de colunas. */
  const showTabMenu = (t: TabNode, x: number, y: number) => {
    const id = t.getId();
    setMenu({ x, y, items: [
      { label: isPinned(t) ? "Desafixar aba" : "Fixar aba", onSelect: run(() => setPinned(model, id, !isPinned(t))) },
      "-",
      { label: "Fechar aba", onSelect: guarded([id], () => closeTab(model, id)) },
      { label: "Fechar outras abas normais", disabled: otherNormalTabs(model, id).length === 0, onSelect: guarded(otherNormalTabs(model, id), () => closeTabs(model, otherNormalTabs(model, id))) },
    ] });
  };

  const visit = useCallback((s: TabSpec, origin?: string) => {
    const id=origin??model.getActiveTabset()?.getSelectedNode()?.getId();
    if(!id)return;
    unsaved.api.guard([id],()=>{
      // registro ou identidade: o link substitui a página desta aba, mesmo que o registro já esteja aberto em outra
      const existing=s.kind==="registro"||s.kind==="identidade"?undefined:abaDoRegistro(model,s,id);
      const no=findTab(model,id),jaNaPagina=!!no&&tabId(currentPage(no))===tabId(s);
      abrindo(s);
      if(existing){model.doAction(Actions.selectTab(existing.getId()));const g=existing.getParent();if(g)model.doAction(Actions.setActiveTabset(g.getId()));}
      else visitPage(model,id,s);
      onModelChange(model);
      if(jaNaPagina)window.dispatchEvent(new CustomEvent(EVENTO_REVER_REGISTRO,{detail:{origem:id,ref:s.ref}}));
    });
  },[model,unsaved.api,abrindo,onModelChange]);
  const step = useCallback((id:string,index:number)=>unsaved.api.guard([id],()=>{stepHistory(model,id,index);onModelChange(model);}),[model,unsaved.api,onModelChange]);
  useEffect(()=>{
    if(mobile)return;
    const key=(e:KeyboardEvent)=>{if(!e.altKey||e.ctrlKey||e.metaKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
      const node=model.getActiveTabset()?.getSelectedNode();if(!(node instanceof TabNode))return;
      const h=historyOf(node),next=h.index+(e.key==="ArrowLeft"?-1:1);
      const passo=passosLocais(node.getId())?.[e.key==="ArrowLeft"?"voltar":"avancar"];
      if(passo){e.preventDefault();passo();return;}
      if(next>=0&&next<h.pages.length){e.preventDefault();step(node.getId(),next);}
    };
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[model,mobile,step]);
  const factory = useCallback((node: TabNode) => {
    const c = currentPage(node), h=historyOf(node);
    return <OrigemAbaContext.Provider value={node.getId()}><VoltarPaginaContext.Provider value={h.index>0?()=>step(node.getId(),h.index-1):undefined}><PageViewport key={tabId(c)+":"+previa} pageKey={`${scopeKey}:${node.getId()}:${tabId(c)}`} positions={positions.current}><AbrirCartaContext.Provider value={painel.abrir}><Panel kind={c.kind} entity={c.ref} onOpen={openMenu} onOpenContent={s => visit(s, node.getId())}/></AbrirCartaContext.Provider></PageViewport></VoltarPaginaContext.Provider></OrigemAbaContext.Provider>;
  }, [openMenu, visit, step, scopeKey, previa, painel.abrir]);

  const versaoCatalogo = useVersaoCatalogo(), versaoPrevia = useVersaoTituloPrevia(), versaoAba = useVersaoTituloDaAba();
  // Títulos nunca são persistidos: o nome da campanha vem da lista carregada (ou do rótulo genérico).
  const tituloDaPagina = useCallback((c: TabSpec, n?: TabNode) => {
    if(previa&&c.kind==="identidade")return identidadesPublicas.find(p=>p.id===c.ref)?.nome??"Personagem";
    if(previa && ["ficha","criador","npc","criatura","identidade"].includes(c.kind))return "Visão de jogador";
    // um explorador (Locais, Personagens…) dá à aba o nome do que mostra no painel
    const doExplorador = n && !previa && (c.kind === "registro" || c.kind === "categoria") ? tituloDaAba(n.getId()) : undefined;
    if (doExplorador) return doExplorador;
    const fallback = !n || (n.getConfig() as {history?:unknown}).history ? defaultTitle(c) : n.getName();
    if(c.kind==="categoria")return tituloCategoria(c.ref);
    if ((c?.kind === "documento" || c?.kind === "ficha" || c?.kind === "magia") && c.ref) return tituloDe(c.ref) ?? fallback;
    if (c?.kind === "criador" && c.ref) return tituloDe(c.ref) ?? "Personagem guiado";   // o título não é persistido no layout
    if (c?.kind === "registro" && c.ref) return tituloPrevia(c.ref)??conhecidosCatalogo.find(x=>x.id===c.ref)?.title??"Registro";
    if (c?.kind === "npc" && c.ref) { const n=conhecidosCatalogo.find(x=>x.id===c.ref); return n?nomeDoRegistro(n):"NPC"; }
    if (c?.kind === "monstro" && c.ref) return active?.role === "mestre" ? tituloDe(c.ref)??"Criatura" : conhecidosCatalogo.find(x=>x.category==="monster"&&x.definitionId===c.ref)?.title??"Criatura";
    if (c?.kind === "criatura" && c.ref) return tituloDe(c.ref) ?? fallback;
    if (c?.kind === "regra" && c.ref) return tituloDe(c.ref)??"Regra";
    if (c?.kind === "item" && c.ref) return active?.role === "mestre" || jogadorPodeAdicionar(c.ref) || itemConhecido(conhecidosCatalogo,c.ref) ? (active?.role === "mestre" ? tituloDe(c.ref) : undefined) ?? srdItem(c.ref)?.nome ?? fallback : "Item";
    return c?.kind === "campanha" ? memberships.find(m => m.campaign.id === c.ref)?.campaign.name ?? fallback : fallback;
  }, [memberships, registrosV, active?.role, conhecidosCatalogo, versaoCatalogo, versaoPrevia, versaoAba, previa, identidadesPublicas]);
  const titleOf = useCallback((n: TabNode) => tituloDaPagina(currentPage(n), n), [tituloDaPagina]);
  // abas ainda não abertas na sessão (layout restaurado) resolvem o nome do registro, sem mostrar identificadores
  useEffect(() => {
    if (!registrosApi) return;
    model.visitNodes(node => {
      if (!(node instanceof TabNode)) return;
      const c = currentPage(node);
      if ((c.kind === "ficha" || c.kind === "documento") && c.ref && !tituloDe(c.ref) && !pedidos.current.has(c.ref)) {
        pedidos.current.add(c.ref);
        void registrosApi.get(c.ref).then(r => { if (r.ok && r.data) registrarTitulo(c.ref, tituloDoRegistro(r.data)); });
      }
    });
  });
  // FlexLayout usa o nome do modelo para ARIA e o conteúdo renderizado para a tela.
  // Manter ambos iguais em memória; minimalLayout continua removendo nomes ao persistir.
  useLayoutEffect(() => {
    let changed = false;
    model.visitNodes(node => {
      if (!(node instanceof TabNode)) return;
      const title = titleOf(node);
      if (node.getName() !== title) { model.doAction(Actions.renameTab(node.getId(), title)); changed = true; }
    });
    if (changed) refresh();
  });
  labelRef.current = id => { const t = findTab(model, id); return t ? titleOf(t) : id; };
  const activeTab = model.getActiveTabset()?.getSelectedNode();
  const activePage=activeTab instanceof TabNode?currentPage(activeTab):null;
  const activeId=activePage?tabId(activePage):"";
  const sectionId=activePage&&["registro","identidade","monstro","npc","regra","item","magia"].includes(activePage.kind)?secaoDaConsulta(activePage)
    :activePage&&["ficha","criador"].includes(activePage.kind)?(active?.role==="jogador"?"secao:meus-personagens":"secao:personagens"):activeId;
  // as páginas de regra pertencem ao item "Regras" do menu
  const itemDoMenu=sectionId.startsWith("categoria:")&&ehCategoriaDeRegra(sectionId.slice(10))?"secao:regras":sectionId;
  // Painel vazio (criado por divisão): clicar nele o torna o painel ativo, para onde vai a próxima seção aberta pelo menu.
  const placeholder = useCallback((g: TabSetNode) => <div className="empty" onPointerDown={() => { model.doAction(Actions.setActiveTabset(g.getId())); refresh(); }}>
    <h1>Painel vazio</h1><p>Escolha uma seção no menu lateral ou arraste uma aba para cá.</p></div>, [model, refresh]);
  /** Cabeçalho da área principal (computador): Voltar/Avançar da página aberta, título e tela cheia. Não há abas. */
  const cabecalho = (() => {
    const tab = activeTab instanceof TabNode ? activeTab : null; if (!tab) return null;
    const h = historyOf(tab), id = tab.getId(), local = retornoLocal(id) ?? passosLocais(id)?.voltar;
    return <div className="workspace-cabecalho" data-retorno={retornoVersao}>
      <span className="workspace-history oculto-visualmente"><button type="button" tabIndex={-1} title="Voltar na aba" aria-label="Voltar na aba" disabled={h.index === 0 && !local} onClick={() => { if (local) unsaved.api.guard([id], local); else step(id, h.index - 1); }}><ArrowLeft size={14}/></button>
        <button type="button" tabIndex={-1} title="Avançar na aba" aria-label="Avançar na aba" disabled={h.index === h.pages.length - 1 && !passosLocais(id)?.avancar} onClick={() => { const l = passosLocais(id)?.avancar; if (l) l(); else step(id, h.index + 1); }}><ArrowRight size={14}/></button></span>
      <span className="workspace-titulo" title={titleOf(tab)}>{titleOf(tab)}</span>
      <button type="button" className="grp-close" title="Alternar tela cheia" aria-label="Alternar tela cheia" onClick={() => { const app = document.querySelector<HTMLElement>(".app"); void (document.fullscreenElement ? document.exitFullscreen?.() : app?.requestFullscreen?.())?.catch(() => {}); }}><Maximize size={14}/></button>
    </div>;
  })();
  // Título da aba do navegador: a tela aberta (ou o registro) + "Compêndio".
  const tituloAtual = activeTab instanceof TabNode ? titleOf(activeTab) : "";
  useEffect(() => { document.title = tituloAtual ? `${tituloAtual} · Compêndio` : "Compêndio"; }, [tituloAtual]);
  useEffect(() => () => { document.title = "Compêndio"; }, []);
  // Endereço próprio de cada tela (computador): colar numa nova guia abre direto nela. A primeira leitura vale só uma vez.
  // Sem endereço de tela e entrada nova (favorito, link do app): abre o Início. Recarregar (F5) mantém a tela pelo endereço.
  const enderecoInicial = useRef<ReturnType<typeof lerEndereco> | "inicio">(lerEndereco() ?? (entradaNova() ? "inicio" : null));
  useEffect(() => {
    const e = enderecoInicial.current;
    if (!e || mobile || !campaignId) return;
    enderecoInicial.current = null;
    if (e === "inicio") { openMenu(homeSpec, "reuse"); return; }
    if (e.campanha && e.campanha !== campaignId) return;
    openMenu(e.spec, "reuse");
  }, [mobile, campaignId, openMenu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mobile || enderecoInicial.current || !activePage || !campaignId) return;
    const f = fragmentoDaPagina(activePage, campaignId);
    if (f && window.location.hash !== f) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + f);
  }, [mobile, activeId, campaignId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Quem foi mexido por último (painel ou página principal): o Voltar do navegador age nele.
  const ultimoMexido = useRef<"painel" | "principal">("principal");
  useEffect(() => { ultimoMexido.current = "painel"; }, [painel.historico]);
  const posicaoPrincipal = `${activeId}@${activeTab instanceof TabNode ? historyOf(activeTab).index : 0}`;
  useEffect(() => { ultimoMexido.current = "principal"; }, [posicaoPrincipal]);
  const abrirEmAba = useMemo(() => ({
    aoLado,
    navegar: (s:TabSpec,origem?:string)=>visit(s,origem),
    abrir: (s: TabSpec, origem?: string) => openContentLink(s, origem, true),
    mostrar: (x: number, y: number, s: TabSpec, origem?: string,extras:MenuItem[]=[], consultar?: () => void) => setMenu({ x, y, items: [{ label: "Abrir", onSelect: () => { if (consultar) consultar(); else if (mobile) openContentLink(s, origem, true); else visit(s, origem); } }, ...(mobile ? [{ label: "Abrir em nova guia", onSelect: () => openContentLink(s, origem, true) }] : [{ label: "Abrir no painel lateral", onSelect: () => aoLado(s, origem) }, { label: "Abrir em nova guia", onSelect: () => abrirEmNovaAbaDoNavegador(s, campaignId) }]),...extras] }),
  }), [openContentLink, mobile, model, visit, aoLado, campaignId]);

  // Painel de consulta: o que se abre dentro dele continua nele; seções do menu vão para a área principal.
  const PAINEL = "painel-consulta";
  const noPainel = useCallback((fn: () => void) => unsaved.api.guard([PAINEL], fn), [unsaved.api]);
  const abrirNoPainel = useCallback((s: TabSpec) => noPainel(() => { abrindo(s); painel.abrir(s); }), [noPainel, abrindo, painel.abrir]);
  const expandirPainel = useCallback(() => { const s = painel.atual; if (!s) return; noPainel(() => { painel.fechar(); visit(s); }); }, [painel, noPainel, visit]);
  const abrirEmAbaDoPainel = useMemo(() => ({
    aoLado: abrirNoPainel, navegar: abrirNoPainel,
    abrir: (s: TabSpec) => noPainel(() => { painel.fechar(); visit(s); }),
    mostrar: (x: number, y: number, s: TabSpec, _origem?: string, extras: MenuItem[] = []) => setMenu({ x, y, items: [
      { label: "Abrir", onSelect: () => abrirNoPainel(s) },
      { label: "Abrir na área principal", onSelect: () => noPainel(() => { painel.fechar(); visit(s); }) },
      { label: "Abrir em nova guia", onSelect: () => abrirEmNovaAbaDoNavegador(s, campaignId) }, ...extras] }),
  }), [abrirNoPainel, noPainel, painel, visit, campaignId]);
  const conteudoDoPainel = !mobile && painel.atual ? <PainelConsulta atual={painel.atual} historico={painel.historico} titulo={tituloDaPagina(painel.atual)}
    ultimoFoiPainel={() => ultimoMexido.current === "painel"} onIr={pos => noPainel(() => painel.ir(pos))} onFechar={() => noPainel(painel.fechar)} onExpandir={expandirPainel}>
    <OrigemAbaContext.Provider value={PAINEL}><AbrirEmAbaContext.Provider value={abrirEmAbaDoPainel}><AbrirCartaContext.Provider value={abrirNoPainel}>
      <VoltarPaginaContext.Provider value={painel.historico.pos > 0 ? () => noPainel(() => painel.ir(painel.historico.pos - 1)) : undefined}>
        <Panel kind={painel.atual.kind} entity={painel.atual.ref} onOpen={openMenu} onOpenContent={s => s.kind === "secao" ? openMenu(s) : abrirNoPainel(s)}/>
      </VoltarPaginaContext.Provider>
    </AbrirCartaContext.Provider></AbrirEmAbaContext.Provider></OrigemAbaContext.Provider>
  </PainelConsulta> : null;

  return <NotificacoesProvider><CatalogoDaCampanha/><SincronizadorDeFixados/><AdotarRetratosDosNpcs/><AbrirEmAbaContext.Provider value={abrirEmAba}><UnsavedContext.Provider value={unsaved.api}><div className={chromeHidden ? "app chrome-hidden" : "app"}>
    {!mobile && <MenuSuperior role={active?.role ?? null} inicio={!!active || !mobile} homeSpec={homeSpec} perfilSelecionado={activeId === "conta:perfil"}
      selecionado={spec => activeId === tabId(spec) || itemDoMenu === tabId(spec)}
      campanha={{ nome: active?.campaign.name, aoClicar: e => { const r = e.currentTarget.getBoundingClientRect(); showCampaignMenu(r.left, r.bottom); } }}
      onNavigate={openMenu} onMenu={showNavMenu} abrirPesquisa={() => openMenu({ kind: "secao", ref: "pesquisa" })}
      acoes={<SinoNotificacoes onOpenContent={s => model.getActiveTabset()?.getSelectedNode() ? visit(s) : openContentLink(s, undefined, true)}/>}/>}
    {mobile && <aside className="sidebar">
      <div className="campaign"><button type="button" className="topbar-campanha" aria-haspopup="menu" aria-label={active ? `Campanha ativa: ${active.campaign.name}. Trocar ou gerenciar campanhas` : "Nenhuma campanha ativa: escolher ou criar"}
        onClick={e => { const r = e.currentTarget.getBoundingClientRect(); showCampaignMenu(r.left, r.bottom); }}><span>{active?.campaign.name ?? "Escolher campanha"}</span></button></div>
      <nav aria-label="Menu principal">
        {active && <NavItem spec={homeSpec} className={activeId === tabId(homeSpec) ? "nav-item selected" : "nav-item"} title="Início" onNavigate={openMenu} onMenu={showNavMenu}><HomeIcon size={19}/><span>Início</span></NavItem>}
        {[campaignsHub, ...visibleSections(active?.role === "mestre")].map(({ page, title, icon: Icon }) => <NavItem key={page} spec={{ kind: "secao", ref: page }} className={sectionId === `secao:${page}` ? "nav-item selected" : "nav-item"} title={title} onNavigate={openMenu} onMenu={showNavMenu}><Icon size={19}/><span>{title}</span></NavItem>)}
        <NavItem spec={{ kind: "conta", ref: "perfil" }} className={activeId === "conta:perfil" ? "nav-item account selected" : "nav-item account"} title="Perfil" onNavigate={openMenu} onMenu={showNavMenu}><UserRound size={19}/><span>Perfil</span></NavItem>
      </nav>
    </aside>}
    <div className="app-corpo">
    {!mobile && active && <><BotaoAnotacoesRapidas/><AnotacoesRapidas onOpenContent={s => visit(s)} painel={abrirEmAbaDoPainel}/></>}
    <main className="workspace">
      {mobile
        ? <Mobile model={model} onOpen={openMenu} onOpenContent={openContentLink} onChange={() => onModelChange(model)} titleOf={titleOf}
            onClose={id => guarded([id], () => closeTab(model, id))()} onTabMenu={(t, x, y) => showTabMenu(t, x, y)}
            onNewTab={(x, y) => setMenu({ x, y, items: [...(active ? [{ label: "Início", onSelect: () => openMenu(homeSpec, "new") }] : []), ...[campaignsHub, ...visibleSections(active?.role === "mestre")].map(({ page, title }) => ({ label: title, onSelect: () => openMenu({ kind: "secao", ref: page }, "new") }))] })}/>
        : <div className="workspace-linha"><div className="workspace-principal">{cabecalho}<div className="workspace-layout"><Layout model={model} factory={factory} onAction={onAction} onModelChange={onModelChange}
            onRenderTab={(n, v) => { v.content = <span className="workspace-tab-title">{titleOf(n)}</span>; }} onTabSetPlaceHolder={placeholder} supportsPopout={false} realtimeResize
            icons={ICONES}/></div></div>{conteudoDoPainel}</div>}
    </main>
    </div>
    {menu && <ContextMenu menu={menu} onClose={closeMenu}/>}
    <BarraDePwa/><AnfitriaoDeConfirmacao/>
    {unsaved.dialog}
  </div></UnsavedContext.Provider></AbrirEmAbaContext.Provider></NotificacoesProvider>;
}
