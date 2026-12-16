/** Linhas do cartão de personagem/NPC na grade: as mesmas em Personagens e nas listas do Compêndio. */
/** Cartão de NPC: alcunha, Função e o resto (raça, classe, nível) cada um na sua linha. */
export const linhasDoNpc = (e: { fields?: Record<string, string> }, alcunha: string | undefined, resto: string) =>
  [alcunha?.trim(), e.fields?.occupation?.trim(), resto].filter((v): v is string => !!v);
/** A Função é a linha que pode quebrar em 2 linhas quando for comprida. */
export const funcaoQuebra = (e: { fields?: Record<string, string> }, alcunha: string | undefined) => {
  const f = e.fields?.occupation?.trim();
  return f ? (alcunha?.trim() ? 1 : 0) : undefined;
};
