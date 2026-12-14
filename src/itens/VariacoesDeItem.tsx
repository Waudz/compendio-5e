import type { VariacaoDeItem } from "../catalogue/item-schema";
import { EscolherImagemDoExemplar } from "./GaleriaDoItem";

export function VariacoesDeItem({ itemId, variacoes, onChange }: {
  itemId: string;
  variacoes: VariacaoDeItem[];
  onChange: (variacoes: VariacaoDeItem[]) => void;
}) {
  const alterar = (id: string, valores: Partial<VariacaoDeItem>) =>
    onChange(variacoes.map(v => v.id === id ? { ...v, ...valores } : v));
  return <details className="entrega-secao">
    <summary>Variações do item</summary>
    {variacoes.map((v, i) => <fieldset key={v.id}>
      <legend>{v.nome || `Variação ${i + 1}`}</legend>
      <label>Nome<input value={v.nome} maxLength={120} onChange={e => alterar(v.id, { nome: e.target.value })}/></label>
      <label>Descrição<textarea value={v.descricao ?? ""} maxLength={499} onChange={e => alterar(v.id, { descricao: e.target.value || undefined })}/></label>
      <EscolherImagemDoExemplar galeria={itemId} nome={v.nome || "variação"} valor={v.imagemId} onChange={imagemId => alterar(v.id, { imagemId })}/>
      <button type="button" className="btn-link" onClick={() => onChange(variacoes.filter(x => x.id !== v.id))}>Remover variação</button>
    </fieldset>)}
    <button type="button" className="btn-secondary" disabled={variacoes.length >= 50} onClick={() => onChange([...variacoes, { id: crypto.randomUUID(), nome: "" }])}>Adicionar variação</button>
  </details>;
}
