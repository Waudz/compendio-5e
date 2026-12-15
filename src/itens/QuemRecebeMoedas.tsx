/** Quem recebe moedas numa distribuição (tesouro do encontro e "Distribuir itens" da página Itens): a mesma escolha nos dois lugares.
 *  Um único escolhido recebe o total; "Selecionar todos" marca exatamente os personagens listados; dividir igualmente recalcula a cada mudança. */
import { useState } from "react";

export type Alvo = { id: string; nome: string };

export function useQuemRecebeMoedas(personagens: readonly Alvo[]) {
  const [escolhidos, setEscolhidos] = useState<string[] | null>(null), [dividir, setDividir] = useState(true);
  // sem escolha feita: com um só personagem, ele recebe; com vários, o mestre escolhe
  const alvos = (escolhidos ?? (personagens.length === 1 ? [personagens[0].id] : [])).filter(id => personagens.some(p => p.id === id));
  // na ordem da lista, para a divisão e o resumo não dependerem da ordem dos cliques
  const ordenados = personagens.filter(p => alvos.includes(p.id)).map(p => p.id);
  const todos = personagens.length > 0 && ordenados.length === personagens.length;
  return {
    alvos: ordenados, todos,
    /** Um só destinatário recebe tudo, sem pedir nada. */
    dividirAutomaticamente: dividir || ordenados.length === 1,
    setDividir,
    alternar: (id: string) => setEscolhidos(ordenados.includes(id) ? ordenados.filter(x => x !== id) : [...ordenados, id]),
    alternarTodos: () => setEscolhidos(todos ? [] : personagens.map(p => p.id)),
  };
}

export function QuemRecebeMoedas({ personagens, estado }: { personagens: readonly Alvo[]; estado: ReturnType<typeof useQuemRecebeMoedas> }) {
  const { alvos, todos, dividirAutomaticamente, setDividir, alternar, alternarTodos } = estado;
  return <>
    <label className="mov-pagar"><input type="checkbox" checked={dividirAutomaticamente} disabled={alvos.length <= 1} onChange={e => setDividir(e.target.checked)}/> Dividir igualmente entre {alvos.length} {alvos.length === 1 ? "personagem" : "personagens"}</label>
    {personagens.length > 1 && <button type="button" className="btn-link" aria-pressed={todos} onClick={alternarTodos}>{todos ? "Limpar destinatários" : "Selecionar todos os destinatários"}</button>}
    <div className="dist-destinatarios" role="group" aria-label="Quem recebe moedas">{personagens.map(p => <label key={p.id} className={alvos.includes(p.id) ? "ativo" : ""}>
      <input type="checkbox" checked={alvos.includes(p.id)} onChange={() => alternar(p.id)}/> {p.nome}</label>)}</div>
  </>;
}
