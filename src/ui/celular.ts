/** Mesma fronteira do aplicativo entre a casca móvel e a de computador. */
export const ehCelular = () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width:700px)").matches;
/** Ações que só fazem sentido com abas e grupos (computador). */
export const acaoDeAbas = (rotulo: string) => /aba própria|nova aba|outro grupo|outra aba/i.test(rotulo);
