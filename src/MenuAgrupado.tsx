// Menu do desktop: Mesa, Campanha e Regras, direto nas categorias (sem página intermediária).
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import { grupos } from "./Compendio";
import { desktopSections, type TabSpec } from "./workspace";

const CHAVE = "dnd5e_menu_grupos_fechados";
/** Pesquisa global: um campo só para todos os registros que o usuário pode ver. */
const pesquisa: ItemDoMenu = { spec: { kind: "secao", ref: "compendio" }, titulo: "Pesquisar", icone: Search };
const lidos = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CHAVE) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export type ItemDoMenu = { spec: TabSpec; titulo: string; icone: typeof ChevronDown };

export function itensDoMenu(role: "mestre" | "jogador"): { titulo: string; itens: ItemDoMenu[] }[] {
  const secoes = desktopSections(role).filter(s => s.page !== "compendio" && s.page !== "personagens");
  const personagens = desktopSections("mestre").find(s => s.page === "personagens")!;
  const categoria = (c: (typeof grupos)["Regras"][number]): ItemDoMenu => ({ spec: { kind: "categoria", ref: c.id, title: c.nome }, titulo: c.id === "classes" ? "Classes e subclasses" : c.nome, icone: c.Icon });
  return [
    { titulo: "Mesa", itens: secoes.map(s => ({ spec: { kind: "secao" as const, ref: s.page }, titulo: s.title, icone: s.icon })) },
    { titulo: "Campanha", itens: grupos.Campanha.map(c => role === "mestre" && c.id === "personagens" ? { spec: { kind: "secao" as const, ref: "personagens" }, titulo: personagens.title, icone: personagens.icon } : categoria(c)) },
    { titulo: "Regras", itens: grupos.Regras.map(categoria) },
  ];
}

export function MenuAgrupado({ role, recolhido, inicio, item, abrirPesquisa }: { role: "mestre" | "jogador"; recolhido: boolean; inicio: ReactNode; abrirPesquisa: () => void; item: (i: ItemDoMenu) => ReactNode }) {
  const [fechados, setFechados] = useState(lidos);
  const alternar = (g: string) => setFechados(v => { const n = v.includes(g) ? v.filter(x => x !== g) : [...v, g]; try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch { /* preferência opcional */ } return n; });
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirPesquisa(); } };
    window.addEventListener("keydown", tecla); return () => window.removeEventListener("keydown", tecla);
  }, [abrirPesquisa]);
  return <>{itensDoMenu(role).map(g => {
    const aberto = recolhido || !fechados.includes(g.titulo);
    return <div className="nav-grupo" role="group" aria-label={g.titulo} key={g.titulo}>
      {!recolhido && <button type="button" className="nav-grupo-titulo" aria-expanded={aberto} onClick={() => alternar(g.titulo)}>{g.titulo}<ChevronDown size={13} aria-hidden="true"/></button>}
      {aberto && <>{g.titulo === "Mesa" && inicio}{g.itens.map(item)}</>}
    </div>;
  })}{item(pesquisa)}</>;
}
