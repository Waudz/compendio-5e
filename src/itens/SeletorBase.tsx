/** Seletor único da base mundana de um item genérico (+1, +2, +3 e similares). Nada aparece quando o item não pede escolha. */
import { basesEscolhiveis } from './identificacao';

export function SeletorBase({ itemId, valor, onChange, rotulo = 'Base mundana', vazio = 'Escolher…' }: { itemId: string; valor: string; onChange: (base: string) => void; rotulo?: string; vazio?: string }) {
  const bases = basesEscolhiveis(itemId);
  if (!bases.length) return null;
  return <select aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value)}><option value="">{vazio}</option>{bases.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}</select>;
}
