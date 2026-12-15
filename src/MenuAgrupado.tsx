// Itens do menu do computador (Mesa, Campanha e Referência), usados pelo menu superior: favoritos na barra, o resto em "Módulos".
import { BookOpen, ChevronDown, Search } from "lucide-react";
import { grupos } from "./Compendio";
import { desktopSections, type TabSpec } from "./workspace";

export type ItemDoMenu = { spec: TabSpec; titulo: string; icone: typeof ChevronDown };

export function itensDoMenu(role: "mestre" | "jogador"): { titulo: string; itens: ItemDoMenu[] }[] {
  const secoes = desktopSections(role).filter(s => s.page !== "compendio" && s.page !== "personagens");
  const personagens = desktopSections("mestre").find(s => s.page === "personagens")!;
  const categoria = (c: (typeof grupos)["Regras"][number]): ItemDoMenu => ({ spec: { kind: "categoria", ref: c.id, title: c.nome }, titulo: c.nome, icone: c.Icon });
  return [
    { titulo: "Mesa", itens: secoes.map(s => ({ spec: { kind: "secao" as const, ref: s.page }, titulo: s.title, icone: s.icon })) },
    { titulo: "Campanha", itens: grupos.Campanha.map(c => c.id === "personagens" ? { spec: { kind: "secao" as const, ref: "personagens" }, titulo: personagens.title, icone: personagens.icon } : categoria(c)) },
    { titulo: "Referência", itens: [
      ...["itens", "magias"].map(id => categoria(grupos.Regras.find(c => c.id === id)!)),
      { spec: { kind: "secao", ref: "regras" }, titulo: "Regras", icone: BookOpen },
      { spec: { kind: "secao", ref: "pesquisa" }, titulo: "Pesquisar", icone: Search },
    ] },
  ];
}
