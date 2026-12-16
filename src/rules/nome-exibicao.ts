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

/** Destaque e linha secundária de cartões e listas. A alcunha só aparece à parte quando o mestre ou o dono escolheu "nome e alcunha". */
export function apresentarNome(nome: string, alcunha: string | null | undefined, preferencia?: unknown): { nome: string; alcunha: string | null } {
  const apelido = alcunha?.trim();
  // listas e cartões: nome em destaque e alcunha numa linha própria (nunca "Nome, alcunha" numa linha só, que trunca)
  if (exibicaoValida(preferencia) === 'both' && apelido && apelido !== nome) return { nome, alcunha: apelido };
  return { nome: nomeDeExibicao(nome, alcunha, preferencia), alcunha: null };
}

/** Quem lê a ficha (dono e mestre) vê o nome real em destaque; "só a alcunha" vale para os demais, que veem a apresentação pública. */
export function apresentarNomeDaFicha(nome: string, alcunha: string | null | undefined, preferencia?: unknown): { nome: string; alcunha: string | null } {
  return apresentarNome(nome, alcunha, exibicaoValida(preferencia) === 'alias' ? 'both' : preferencia);
}

/** Registro do Compêndio (NPC): a preferência fica nos campos do próprio registro. */
export const nomeDoRegistro = (e: { title: string; category?: string; fields?: Record<string, string> }): string =>
  e.category === 'npc' ? nomeDeExibicao(e.title, e.fields?.nickname, e.fields?.nameDisplay) : e.title;

/** NPC: a alcunha gravada ou, na falta dela, o "Nome para jogadores" (0082), para o mestre ver os dois. */
export const alcunhaDoNpc = (f?: Record<string, string>): string | undefined => f?.nickname?.trim() || f?.publicName?.trim() || undefined;
/** NPC com "Nome para jogadores" e sem alcunha mostra nome e apelido juntos, salvo escolha explícita. */
export const exibicaoDoNpc = (f?: Record<string, string>): string | undefined => f?.nameDisplay || (f?.publicName?.trim() && !f?.nickname?.trim() ? 'both' : undefined);
