/** Textos narrativos do Bestiário. São complementos escritos para este aplicativo com apoio de IA, em cima dos dados do SRD 5.1
 *  (2014): não são lore oficial e não alteram nenhuma regra. O texto que o mestre escreve ou ajusta sempre prevalece. */
export type Narrativa = {
  descricao?: string; habitat?: string; comportamento?: string; alimentacao?: string; sociedade?: string; origem?: string;
  /** Capacidade (nome em português, como na ficha) → descrição sem números nem regras. */
  habilidades?: Record<string, string>;
};
type Lote = Record<string, Narrativa>;
/** Um arquivo por lote (`lote-*.ts`): acrescentar conteúdo não reescreve o que já foi feito. */
const LOTES = import.meta.glob<{ default: Lote }>('./lote-*.ts');

let carregados: Promise<Lote> | undefined;
export function carregarNarrativas(): Promise<Lote> {
  carregados ??= Promise.all(Object.values(LOTES).map(l => l())).then(ms => Object.assign({}, ...ms.map(m => m.default)) as Lote);
  return carregados;
}
export const carregarNarrativa = (id: string): Promise<Narrativa> => carregarNarrativas().then(n => n[id] ?? {});
