// Menu superior do computador: marca, campanha, alguns favoritos e o botão "Módulos" (todo o resto), mais sino e perfil.
// Sem faixa de abas: a página fica na área principal e as consultas no painel lateral. O celular mantém o menu inferior.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, House, LayoutGrid, Pin, PinOff, UserRound } from "lucide-react";
import { NavItem } from "./NavItem";
import { itensDoMenu, type ItemDoMenu } from "./MenuAgrupado";
import { useFecharMenu } from "./useFecharMenu";
import { configuracoesCampanha, desktopSections, tabId, type TabSpec } from "./workspace";
import type { NavMode } from "./navigation";
import logo from "../compendio-logo.svg";

/** Favoritos por papel (na ordem da barra); o resto vive em "Módulos". */
export const FAVORITOS: Record<"mestre" | "jogador", string[]> = {
  mestre: ["secao:iniciativa", "secao:encontros", "secao:personagens", "categoria:monstros", "categoria:itens"],
  jogador: ["secao:planejamento", "secao:meus-personagens", "secao:diario", "secao:pesquisa"],
};

/** Quantos itens o usuário pode deixar fixos na barra (fora o Início). */
export const MAX_FIXOS_NA_BARRA = 7;
const chaveFixos = (role: string) => `compendio5e:menu-fixos:${role}`;
const lerFixos = (role: "mestre" | "jogador" | null): string[] | null => {
  if (!role) return null;
  try { const v = JSON.parse(localStorage.getItem(chaveFixos(role)) ?? "null"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX_FIXOS_NA_BARRA) : null; } catch { return null; }
};
/** Itens fixos na barra, escolhidos por quem usa e guardados neste aparelho (sem escolha, vale o padrão do papel). */
export function useFixosDoMenu(role: "mestre" | "jogador" | null) {
  const [escolha, setEscolha] = useState<string[] | null>(() => lerFixos(role));
  useEffect(() => { setEscolha(lerFixos(role)); }, [role]);
  const atuais = escolha ?? (role ? FAVORITOS[role] : []);
  const alternar = (id: string) => {
    if (!role) return false;
    const novo = atuais.includes(id) ? atuais.filter(x => x !== id) : atuais.length < MAX_FIXOS_NA_BARRA ? [...atuais, id] : null;
    if (!novo) return false;
    setEscolha(novo); try { localStorage.setItem(chaveFixos(role), JSON.stringify(novo)); } catch { /* vale nesta sessão */ }
    return true;
  };
  return { fixos: atuais, alternar, cheio: atuais.length >= MAX_FIXOS_NA_BARRA };
}

/** Separa os itens do menu em favoritos (na ordem escolhida) e os grupos de "Módulos" (todos os itens, fixos marcados). Sem campanha ativa, só as seções comuns. */
export function dividirMenu(role: "mestre" | "jogador" | null, fixos?: string[]) {
  if (!role) return { favoritos: desktopSections(null).map(s => ({ spec: { kind: "secao", ref: s.page } as TabSpec, titulo: s.title, icone: s.icon })), modulos: [] };
  const grupos = itensDoMenu(role).map(g => g.titulo === "Campanha" && role === "mestre"
    ? { ...g, itens: [...g.itens, { spec: { kind: "secao", ref: configuracoesCampanha.page } as TabSpec, titulo: "Configurações", icone: configuracoesCampanha.icon }] } : g);
  const todos = grupos.flatMap(g => g.itens), id = (i: ItemDoMenu) => tabId(i.spec);
  const favoritos = (fixos ?? FAVORITOS[role]).flatMap(f => { const i = todos.find(x => id(x) === f); return i ? [i] : []; });
  return { favoritos, modulos: grupos.filter(g => g.itens.length) };
}

export function MenuSuperior({ role, inicio, homeSpec, selecionado, campanha, onNavigate, onMenu, abrirPesquisa, perfilSelecionado, acoes }: {
  role: "mestre" | "jogador" | null; inicio: boolean; homeSpec: TabSpec;
  selecionado: (spec: TabSpec) => boolean;
  campanha: { nome?: string; aoClicar: (e: React.MouseEvent<HTMLButtonElement>) => void };
  onNavigate: (s: TabSpec, mode: NavMode) => void; onMenu: (s: TabSpec, x: number, y: number) => void;
  abrirPesquisa: () => void; perfilSelecionado: boolean;
  /** Sino de notificações (fica ao lado do perfil). */ acoes?: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null);
  useFecharMenu(aberto, caixa, botao, () => setAberto(false));
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirPesquisa(); } };
    window.addEventListener("keydown", tecla); return () => window.removeEventListener("keydown", tecla);
  }, [abrirPesquisa]);
  const { fixos, alternar, cheio } = useFixosDoMenu(role), { favoritos, modulos } = dividirMenu(role, fixos);
  const naModulos = modulos.some(g => g.itens.some(i => selecionado(i.spec)));
  const item = (i: ItemDoMenu, dentro = false) => <NavItem key={tabId(i.spec)} spec={i.spec} title={i.titulo}
    className={selecionado(i.spec) ? "nav-item selected" : "nav-item"} onNavigate={(s, m) => { setAberto(false); onNavigate(s, m); }} onMenu={onMenu}>
    <i.icone size={dentro ? 17 : 18} aria-hidden="true"/><span>{i.titulo}</span></NavItem>;
  /** Linha de "Módulos": abre o item e, ao lado, o alfinete que fixa/solta da barra. */
  const linhaDeModulo = (i: ItemDoMenu) => {
    const id = tabId(i.spec), fixo = fixos.includes(id), travado = !fixo && cheio;
    return <div key={id} className="topbar-modulo-linha">{fixo ? <span className="nav-item na-barra"><i.icone size={17} aria-hidden="true"/><span>{i.titulo}</span></span> : item(i, true)}
      <button type="button" className={fixo ? "topbar-fixar fixo" : "topbar-fixar"} aria-pressed={fixo} disabled={travado}
        aria-label={fixo ? `Tirar ${i.titulo} da barra` : `Fixar ${i.titulo} na barra`} title={fixo ? "Tirar da barra" : travado ? `A barra aceita até ${MAX_FIXOS_NA_BARRA} itens` : "Fixar na barra"}
        onClick={() => alternar(id)}>{fixo ? <PinOff size={14} aria-hidden="true"/> : <Pin size={14} aria-hidden="true"/>}</button></div>;
  };
  return <header className="topbar">
    <div className="topbar-marca"><img src={logo} width={24} height={24} alt=""/><strong>Compêndio</strong></div>
    <button type="button" className="topbar-campanha" aria-haspopup="menu" title="Trocar ou gerenciar campanhas"
      aria-label={campanha.nome ? `Campanha ativa: ${campanha.nome}. Trocar ou gerenciar campanhas` : "Nenhuma campanha ativa: escolher ou criar"} onClick={campanha.aoClicar}>
      <BookOpen size={17} aria-hidden="true"/><span>{campanha.nome ?? "Escolher campanha"}</span><ChevronDown size={15} aria-hidden="true"/>
    </button>
    <nav aria-label="Menu principal" className="topbar-nav">
      <span aria-hidden="true"/>
      <div className="topbar-itens">
      {inicio && <NavItem spec={homeSpec} className={selecionado(homeSpec) ? "nav-item selected" : "nav-item"} title="Início" onNavigate={onNavigate} onMenu={onMenu}>
        <House size={18} aria-hidden="true"/><span>Início</span></NavItem>}
      {favoritos.map(i => item(i))}
      </div>
      {modulos.length > 0 && <div className="topbar-modulos">
        <button ref={botao} type="button" className={naModulos ? "nav-item selected" : "nav-item"} aria-haspopup="true" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>
          <LayoutGrid size={18} aria-hidden="true"/><span>Módulos</span><ChevronDown size={14} aria-hidden="true"/></button>
        <div ref={caixa} className={aberto ? "topbar-modulos-painel aberto" : "topbar-modulos-painel"}>
          {modulos.map(g => <div key={g.titulo} role="group" aria-label={g.titulo} className="nav-grupo"><span className="nav-grupo-titulo-fixo">{g.titulo}</span>{g.itens.map(linhaDeModulo)}</div>)}
        </div>
      </div>}
    <div className="topbar-fim">
      {acoes}
      <NavItem spec={{ kind: "conta", ref: "perfil" }} className={perfilSelecionado ? "nav-item account selected" : "nav-item account"} title="Perfil" ariaLabel="Perfil" onNavigate={onNavigate} onMenu={onMenu}>
        <UserRound size={18} aria-hidden="true"/><span>Perfil</span></NavItem>
    </div>
    </nav>
  </header>;
}
