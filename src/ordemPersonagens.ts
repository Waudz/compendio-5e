/** Ordem única das listas de personagens: os do usuário primeiro (também quando ele é o mestre); a ordem escolhida vale dentro de cada grupo.
 *  NPC conduzido pelo mestre não é "personagem próprio": quem monta a lista só marca `meu` em aventureiros. */
export const compararPersonagens = (a: { meu?: boolean; nome: string }, b: { meu?: boolean; nome: string }, inverso = false) =>
  Number(!!b.meu) - Number(!!a.meu) || a.nome.localeCompare(b.nome, "pt-BR") * (inverso ? -1 : 1);
