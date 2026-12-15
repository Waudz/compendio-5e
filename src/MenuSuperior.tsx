// Menu superior do computador: marca, campanha, alguns favoritos e o botão "Módulos" (todo o resto), mais sino e perfil.
// Sem faixa de abas: a página fica na área principal e as consultas no painel lateral. O celular mantém o menu inferior.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, House, LayoutGrid, UserRound } from "lucide-react";
import { NavItem } from "./NavItem";
import { itensDoMenu, type ItemDoMenu } from "./MenuAgrupado";
import { useFecharMenu } from "./useFecharMenu";
import { configuracoesCampanha, desktopSections, tabId, type TabSpec } from "./workspace";
import type { NavMode } from "./navigation";
import logo from "../compendio-logo.svg";

/** Favoritos por papel (na ordem da barra); o resto vive em "Módulos". */
export const FAVORITOS: Record<"mestre" | "jogador", string[]> = {
  mestre: ["secao:planejamento", "secao:diario", "secao:iniciativa", "secao:encontros", "secao:personagens"],
  jogador: ["secao:planejamento", "secao:meus-personagens", "secao:diario", "secao:pesquisa"],
};

/** Separa os itens do menu em favoritos (ordem fixa) e grupos de "Módulos". Sem campanha ativa, só as seções comuns. */
export function dividirMenu(role: "mestre" | "jogador" | null) {
  if (!role) return { favoritos: desktopSections(null).map(s => ({ spec: { kind: "secao", ref: s.page } as TabSpec, titulo: s.title, icone: s.icon })), modulos: [] };
  const grupos = itensDoMenu(role).map(g => g.titulo === "Campanha" && role === "mestre"
    ? { ...g, itens: [...g.itens, { spec: { kind: "secao", ref: configuracoesCampanha.page } as TabSpec, titulo: "Configurações", icone: configuracoesCampanha.icon }] } : g);
  const todos = grupos.flatMap(g => g.itens), id = (i: ItemDoMenu) => tabId(i.spec);
  const favoritos = FAVORITOS[role].flatMap(f => { const i = todos.find(x => id(x) === f); return i ? [i] : []; });
  const usados = new Set(favoritos.map(id));
  return { favoritos, modulos: grupos.map(g => ({ titulo: g.titulo, itens: g.itens.filter(i => !usados.has(id(i))) })).filter(g => g.itens.length) };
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
  const { favoritos, modulos } = dividirMenu(role);
  const naModulos = modulos.some(g => g.itens.some(i => selecionado(i.spec)));
  const item = (i: ItemDoMenu, dentro = false) => <NavItem key={tabId(i.spec)} spec={i.spec} title={i.titulo}
    className={selecionado(i.spec) ? "nav-item selected" : "nav-item"} onNavigate={(s, m) => { setAberto(false); onNavigate(s, m); }} onMenu={onMenu}>
    <i.icone size={dentro ? 17 : 18} aria-hidden="true"/><span>{i.titulo}</span></NavItem>;
  return <header className="topbar">
    <div className="topbar-marca"><img src={logo} width={24} height={24} alt=""/><strong>Compêndio</strong></div>
    <button type="button" className="topbar-campanha" aria-haspopup="menu" title="Trocar ou gerenciar campanhas"
      aria-label={campanha.nome ? `Campanha ativa: ${campanha.nome}. Trocar ou gerenciar campanhas` : "Nenhuma campanha ativa: escolher ou criar"} onClick={campanha.aoClicar}>
      <BookOpen size={17} aria-hidden="true"/><span>{campanha.nome ?? "Escolher campanha"}</span><ChevronDown size={15} aria-hidden="true"/>
    </button>
    <nav aria-label="Menu principal" className="topbar-nav">
      {inicio && <NavItem spec={homeSpec} className={selecionado(homeSpec) ? "nav-item selected" : "nav-item"} title="Início" onNavigate={onNavigate} onMenu={onMenu}>
        <House size={18} aria-hidden="true"/><span>Início</span></NavItem>}
      {favoritos.map(i => item(i))}
      {modulos.length > 0 && <div className="topbar-modulos">
        <button ref={botao} type="button" className={naModulos ? "nav-item selected" : "nav-item"} aria-haspopup="true" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>
          <LayoutGrid size={18} aria-hidden="true"/><span>Módulos</span><ChevronDown size={14} aria-hidden="true"/></button>
        <div ref={caixa} className={aberto ? "topbar-modulos-painel aberto" : "topbar-modulos-painel"}>
          {modulos.map(g => <div key={g.titulo} role="group" aria-label={g.titulo} className="nav-grupo"><span className="nav-grupo-titulo-fixo">{g.titulo}</span>{g.itens.map(i => item(i, true))}</div>)}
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
