/** Nome, descrição e imagem de UM exemplar. Só mudam a apresentação: as regras continuam vindo do item e da base. */
export type Personalizacao = { customName?: string; description?: string; imageId?: string; /** Ausente = o que a definição do catálogo diz. */ sintonia?: boolean };

/** Marca invisível no começo de `description`: o texto SUBSTITUI a descrição do catálogo (sem ela, é uma nota que se soma). */
export const MARCA_DE_DESCRICAO = "\u2063";
export const descricaoSubstituta = (texto: unknown): string | null => (typeof texto === "string" && texto.startsWith(MARCA_DE_DESCRICAO) ? texto.slice(1) : null);
export const LIMITE_DE_DESCRICAO = 299;

export const nomeGravado = (digitado: string, original: string) => { const n = digitado.trim().slice(0, 120); return n && n !== original ? n : undefined; };
export const descricaoGravada = (digitada: string, original: string) => { const d = digitada.trim(); return d && d !== original.trim() ? MARCA_DE_DESCRICAO + d.slice(0, LIMITE_DE_DESCRICAO) : undefined; };
