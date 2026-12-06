/** Como um personagem ou NPC aparece. É a ÚNICA regra de nome ou alcunha do aplicativo: nada altera o nome gravado, só a apresentação.
 *  O banco usa a mesma regra no título público (`private.nome_exibido`, migração 0030). */
export type ExibicaoNome = 'name' | 'alias' | 'both';
export const exibicaoValida = (v: unknown): ExibicaoNome => (v === 'alias' || v === 'both' ? v : 'name');

/** O nome mostrado onde cabe um texto só (seletores, notificações, combate). Sem alcunha, é sempre o nome. */
export function nomeDeExibicao(nome: string, alcunha: string | null | undefined, preferencia?: unknown): string {
  const apelido = alcunha?.trim(), modo = exibicaoValida(preferencia);
  if (!apelido || apelido === nome || modo === 'name') return nome;
  return modo === 'alias' ? apelido : `${nome}, ${apelido}`;
}

/** Destaque e linha secundária de cartões e listas. A alcunha só vai à parte quando o nome é o destaque e ainda não a contém. */
export function apresentarNome(nome: string, alcunha: string | null | undefined, preferencia?: unknown): { nome: string; alcunha: string | null } {
  const exibido = nomeDeExibicao(nome, alcunha, preferencia), apelido = alcunha?.trim(), modo = exibicaoValida(preferencia);
  // listas e cartões: nome em destaque e alcunha numa linha própria (nunca "Nome, alcunha" numa linha só, que trunca)
  if (modo === 'both' && apelido && apelido !== nome) return { nome, alcunha: apelido };
  return { nome: exibido, alcunha: apelido && modo === 'name' && !exibido.includes(apelido) ? apelido : null };
}

/** Registro do Compêndio (NPC): a preferência fica nos campos do próprio registro. */
export const nomeDoRegistro = (e: { title: string; category?: string; fields?: Record<string, string> }): string =>
  e.category === 'npc' ? nomeDeExibicao(e.title, e.fields?.nickname, e.fields?.nameDisplay) : e.title;
