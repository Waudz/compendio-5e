/** Adaptadores de consulta: nenhuma cópia das regras do criador ou do combate. */
import type { CategoriaDef } from "../../nucleo/tipos";
import dados from "../../../criador/data/character-2014.json";
import { ORIGENS_2014 } from "../../../criador/origens-2014";
import { CONDICOES_5E, CONDICOES_TEXTO } from "../../../rules/condicoes-5e";
import { rotuloPericia } from "./rotulos";
import { origemDaHabilidade } from "./origens-habilidades";
import { textoEditorial } from "../../editorial";
export type ConsultaRegra = {
  id: string;
  nome: string;
  texto: string;
  fonte: string;
  /** Habilidades: classe, subclasse e nível em que são recebidas. */
  origem?: { texto: string; classes: string[]; niveis: number[] };
};
function categoria(
  id: string,
  rotulo: string,
  itens: readonly ConsultaRegra[],
): CategoriaDef<ConsultaRegra> {
  return {
    id,
    rotulo,
    rotuloItem: rotulo,
    carregar: async () => itens,
    dadosEmMemoria: () => itens,
    idDe: (x) => x.id,
    nomeDe: (x) => x.nome,
    subtituloDe: (x) => x.origem?.texto ?? x.fonte,
    corpoDe: (x) => x.texto,
    resumoDe: (x) => x.texto.slice(0, 160),
    filtros: [],
    ordenacoes: [
      {
        id: "nome",
        rotulo: "Nome",
        comparar: (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
      },
    ],
  };
}
const periciasDaOrigem = (pericias: readonly string[]) => pericias.map((p) => rotuloPericia(p.replaceAll("-", "_"))).join(", ") || "à escolha";
export const categoriaOrigens = categoria(
  "origens",
  "Origens",
  ORIGENS_2014.map((o) => ({
    id: o.id,
    nome: o.nome,
    texto: [
      textoEditorial("origens", o.id),
      o.resumo,
      `Característica: ${o.caracteristica}. Perícias: ${periciasDaOrigem(o.pericias)}. Idiomas adicionais: ${o.idiomas}. Ouro inicial: ${o.ouro} PO.`,
      o.fonte === "compendio" ? "Resumo próprio do Compêndio, não o texto do livro: confirme os detalhes com o mestre." : o.fonte === "personalizada" ? "Origem personalizada: combine com o mestre." : "",
    ].filter(Boolean).join("\n\n"),
    fonte: "",
    // na lista, o que distingue uma origem da outra
    origem: { texto: `${o.caracteristica} · ${periciasDaOrigem(o.pericias)}`, classes: [], niveis: [] },
  })),
);
const habilidades = dados.features.map((f) => ({
  id: f.id,
  nome: f.nome,
  texto: textoEditorial("habilidades", f.id) ?? f.descricao,
  fonte: "",
  origem: origemDaHabilidade(f.id),
}));
const classesDasHabilidades = [...new Set(habilidades.flatMap((h) => h.origem?.classes ?? []))].sort((a, b) => a.localeCompare(b, "pt-BR"));
const niveisDasHabilidades = [...new Set(habilidades.flatMap((h) => h.origem?.niveis ?? []))].sort((a, b) => a - b);
export const categoriaTalentos: CategoriaDef<ConsultaRegra> = {
  ...categoria("talentos", "Talentos e habilidades", habilidades),
  filtros: [
    { id: "classe", rotulo: "Classe", tipo: "selecao", opcoes: classesDasHabilidades.map((c) => ({ valor: c, rotulo: c })), extrair: (x) => x.origem?.classes },
    { id: "nivel", rotulo: "Nível", tipo: "selecao", opcoes: niveisDasHabilidades.map((n) => ({ valor: String(n), rotulo: `Nível ${n}` })), extrair: (x) => x.origem?.niveis.map(String) },
  ],
};
export const categoriaRegras = categoria(
  "regras",
  "Regras e condições",
  CONDICOES_5E.map((nome) => ({
    id: nome,
    nome,
    texto: CONDICOES_TEXTO[nome],
    fonte: "",
  })),
);
