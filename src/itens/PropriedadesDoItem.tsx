/** Natureza mágica, raridade, sintonização e efeitos mecânicos de UM item: o mesmo formulário ao criar, editar, personalizar e entregar.
 *  Só o mestre define; a descrição narrativa fica em campo próprio. */
import { useEffect, useState } from 'react';
import type { SrdItem } from '../catalogue/item-schema';
import { raridadeRotulo, srdItem } from '../catalogue/srd-2014-items';
import { useCodexApi } from '../compendio/conhecimento';
import { LIMITE_ANTIGO, LIMITE_DE_DESCRICAO, type PropriedadesDoExemplar } from './personalizacao';

const RARIDADES = ['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact'] as const;

/** O banco só guarda estas propriedades (e descrições longas) depois da migração 0054; sem banco, vale o rascunho local. */
export function useItemComPropriedades(): boolean {
  const api = useCodexApi(), [ok, setOk] = useState(!api);
  useEffect(() => { let vivo = true; if (!api) { setOk(true); return; } void api.propriedadesDoExemplar?.().then(v => { if (vivo) setOk(v); }, () => {}); return () => { vivo = false; }; }, [api]);
  return ok;
}
export const useLimiteDeDescricao = (): number => (useItemComPropriedades() ? LIMITE_DE_DESCRICAO : LIMITE_ANTIGO);

/** `itemId`: definição de origem, cujos valores são o padrão; sem ele, item criado do zero. Só o que difere do padrão é gravado. */
export function PropriedadesDoItem({ itemId, valor, onChange }: { itemId?: string; valor: PropriedadesDoExemplar; onChange: (v: PropriedadesDoExemplar) => void }) {
  const def = itemId ? srdItem(itemId) : undefined;
  const padrao = def && def.raridade !== 'mundano' ? def.raridade : undefined, sintoniaPadrao = !!def?.sintonia;
  const raridade = valor.raridade ?? padrao;
  const mudarRaridade = (r: string | undefined) => onChange({ ...valor, raridade: r === padrao ? undefined : r as SrdItem['raridade'] | undefined });
  return <>
    <label className="cd-check"><input type="checkbox" checked={!!raridade} disabled={!!padrao} onChange={e => mudarRaridade(e.target.checked ? 'common' : undefined)}/> Item mágico</label>
    {raridade && <label>Raridade<select value={raridade} onChange={e => mudarRaridade(e.target.value)}>{RARIDADES.map(r => <option key={r} value={r}>{raridadeRotulo(r)}</option>)}</select></label>}
    {(raridade || sintoniaPadrao) && <label className="cd-check"><input type="checkbox" checked={valor.sintonia ?? sintoniaPadrao} onChange={e => onChange({ ...valor, sintonia: e.target.checked === sintoniaPadrao ? undefined : e.target.checked })}/> Requer sintonização</label>}
    <details className="entrega-secao" open={!!valor.efeitos || undefined}><summary>Atributos e propriedades</summary>
      <label>Efeitos mecânicos<textarea className="campo-longo" rows={3} maxLength={LIMITE_DE_DESCRICAO} placeholder="Bônus, cargas, uso e outras regras" value={valor.efeitos ?? ''} onChange={e => onChange({ ...valor, efeitos: e.target.value || undefined })}/></label>
    </details>
  </>;
}
