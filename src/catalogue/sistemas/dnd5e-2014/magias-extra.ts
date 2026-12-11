// Magias do Livro do Jogador (2014) fora do SRD que o criador e a ficha concedem. Dados de regra; os textos são próprios do Compêndio
// (a mesma descrição do criador, em `dominios-extra`). Entram na lista de magias sem alterar o arquivo do SRD.
import { MAGIAS_EXTRA } from "../../../criador/dominios-extra";
import type { Magia } from "./esquemas";

const dados: Record<string, Omit<Magia, "id" | "en" | "nome" | "nivel" | "descricao" | "classes">> = {
  "destructive-wave": { escola: "evocation", ritual: false, concentracao: false, tempo: { tipo: "action", qtd: 1 }, alcance: { tipo: "self" }, duracao: { tipo: "instant" }, componentes: { v: true, s: false, m: false }, area: { tipo: "sphere", pes: 30 }, salvaguarda: { atributo: "con", efeito: "half" }, dano: ["thunder", "radiant", "necrotic"] },
  "grasping-vine": { escola: "conjuration", ritual: false, concentracao: true, tempo: { tipo: "bonus-action", qtd: 1 }, alcance: { tipo: "distance", pes: 30 }, duracao: { tipo: "timed", qtd: 1, unidade: "minute", ate: true }, componentes: { v: true, s: true, m: false }, salvaguarda: { atributo: "dex", efeito: "other" } },
  "crusaders-mantle": { escola: "evocation", ritual: false, concentracao: true, tempo: { tipo: "action", qtd: 1 }, alcance: { tipo: "self" }, duracao: { tipo: "timed", qtd: 1, unidade: "minute", ate: true }, componentes: { v: true, s: false, m: false }, area: { tipo: "sphere", pes: 30 }, dano: ["radiant"] },
};

export const MAGIAS_DO_LIVRO: Magia[] = MAGIAS_EXTRA.map(m => ({ id: m.id, en: m.en, nome: m.name, nivel: m.level, classes: m.classes as Magia["classes"], descricao: [m.description], ...dados[m.id] }));
