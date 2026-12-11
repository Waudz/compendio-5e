/** Opções do seletor de relação, por grupo; a personalizada fica sempre ao fim. */
import { GRUPOS_DE_RELACAO, PERSONALIZADA, type GrupoDeRelacao } from './relacoes';

export function OpcoesDeRelacao({ opcoes }: { opcoes: readonly { valor: string; rotulo: string; grupo: GrupoDeRelacao }[] }) {
  return <>{GRUPOS_DE_RELACAO.map(g => { const doGrupo = opcoes.filter(o => o.grupo === g);
    return doGrupo.length ? <optgroup key={g} label={g}>{doGrupo.map(o => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</optgroup> : null; })}
    <option value={PERSONALIZADA}>Personalizada…</option></>;
}
