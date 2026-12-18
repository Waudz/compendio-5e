// A escolha "em lista" ou "em grade" de cada tela fica no aparelho, por tela, e volta ao reabrir ou recarregar.
export type VisaoSalva = "lista" | "grade";
const chave = (tela: string) => `compendio5e:visao:${tela}`;
export function lerVisaoSalva(tela: string, padrao: VisaoSalva): VisaoSalva {
  try { const v = localStorage.getItem(chave(tela)); return v === "lista" || v === "grade" ? v : padrao; } catch { return padrao; }
}
export function gravarVisaoSalva(tela: string, visao: VisaoSalva) {
  try { localStorage.setItem(chave(tela), visao); } catch { /* armazenamento indisponível: vale só nesta sessão */ }
}
