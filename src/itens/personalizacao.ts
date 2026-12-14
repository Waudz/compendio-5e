/** Nome, descrição e imagem de UM exemplar. Só mudam a apresentação: as regras continuam vindo do item e da base. */
/** Propriedades de UM exemplar; ausente = o que a definição do catálogo diz. */
export type PropriedadesDoExemplar = { sintonia?: boolean; raridade?: import("../catalogue/item-schema").SrdItem["raridade"]; efeitos?: string };
export type Personalizacao = PropriedadesDoExemplar & { customName?: string; description?: string; imageId?: string };

/** Marca invisível no começo de `description`: o texto SUBSTITUI a descrição do catálogo (sem ela, é uma nota que se soma). */
export const MARCA_DE_DESCRICAO = "\u2063";
export const descricaoSubstituta = (texto: unknown): string | null => (typeof texto === "string" && texto.startsWith(MARCA_DE_DESCRICAO) ? texto.slice(1) : null);
export const LIMITE_DE_DESCRICAO = 10000;
/** O que o banco aceita sem a migração 0054: o campo nunca deixa digitar mais do que será guardado. */
export const LIMITE_ANTIGO = 499;

export const nomeGravado = (digitado: string, original: string) => { const n = digitado.trim().slice(0, 120); return n && n !== original ? n : undefined; };
export const descricaoGravada = (digitada: string, original: string) => { const d = digitada.trim(); return d && d !== original.trim() ? MARCA_DE_DESCRICAO + d.slice(0, LIMITE_DE_DESCRICAO) : undefined; };

/** Copia somente a aparência para que edições futuras do catálogo preservem exemplares entregues. */
export function comVariacao(v: Personalizacao, variacao?: import("../catalogue/item-schema").VariacaoDeItem): Personalizacao {
  return {
    ...v,
    customName: variacao?.nome,
    description: variacao?.descricao ? MARCA_DE_DESCRICAO + variacao.descricao : undefined,
    imageId: variacao?.imagemId,
  };
}
