/** Editor único de características e ações de uma criatura: usado pelo editor da definição (Bestiário da campanha) e pela personalização
 *  de uma criatura de encontro. O texto de cada ação é a fonte das rolagens, então o assistente de ataque só escreve nesse mesmo formato. */
import { useMemo, useState } from 'react';
import { Plus, Swords, Trash2 } from 'lucide-react';
import { itensDoCatalogo } from '../catalogue/srd-2014-items';
import type { Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import { rotuloGrupoAcao } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import { ataqueDaArma, textoDoAtaque, type CamposDeAtaque } from './ataqueDeArma';

const GRUPOS = ['ACTION', 'BONUS_ACTION', 'REACTION', 'LEGENDARY_ACTION', 'LAIR_ACTION'] as const;
type Lista = Monstro['acoes'];
export type ConteudoDeHabilidades = { tracos: Monstro['tracos']; acoes: Lista };

function AssistenteDeAtaque({ criatura, aoAdicionar }: { criatura: Pick<Monstro, 'atributos' | 'nd'>; aoAdicionar: (a: Lista[number]) => void }) {
  const armas = useMemo(() => itensDoCatalogo().filter(i => i.categoria === 'arma' && i.arma?.dano).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  const [arma, setArma] = useState('');
  const [c, setC] = useState<CamposDeAtaque & { nome: string; bonusTexto: string }>({ nome: '', tipo: 'corpo', bonus: 0, bonusTexto: '', alcance: '1,5 m', dano: '', tipoDeDano: '', descricao: '' });
  const escolher = (id: string) => { setArma(id); const a = armas.find(x => x.id === id); const gerado = a && ataqueDaArma(a, criatura); if (gerado) aoAdicionar(gerado); setArma(''); };
  const adicionarManual = () => { if (!c.nome.trim()) return; aoAdicionar({ n: c.nome.trim(), en: 'Custom', t: textoDoAtaque({ ...c, bonus: Number(c.bonusTexto) || 0 }), tr: true, grupo: 'ACTION' }); setC({ ...c, nome: '', dano: '', descricao: '' }); };
  return <details className="cd-assistente-ataque"><summary><Swords size={14} aria-hidden="true"/> Adicionar ataque</summary>
    <label>Arma do catálogo (gera o ataque com os atributos e a proficiência da criatura)
      <select value={arma} onChange={e => escolher(e.target.value)}><option value="">Escolher arma…</option>{armas.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
    <p className="muted">Ou monte à mão (o ataque não adiciona item algum ao tesouro):</p>
    <div className="cd-grade-campos">
      <label>Nome do ataque<input value={c.nome} maxLength={80} onChange={e => setC({ ...c, nome: e.target.value })}/></label>
      <label>Tipo<select value={c.tipo} onChange={e => setC({ ...c, tipo: e.target.value as CamposDeAtaque['tipo'] })}><option value="corpo">Corpo a corpo</option><option value="distancia">À distância</option><option value="ambos">Corpo a corpo ou à distância</option></select></label>
      <label>Bônus de acerto<input inputMode="numeric" value={c.bonusTexto} onChange={e => setC({ ...c, bonusTexto: e.target.value })}/></label>
      <label>Alcance ou distância<input value={c.alcance} placeholder="1,5 m ou 6/18 m" onChange={e => setC({ ...c, alcance: e.target.value })}/></label>
      <label>Dano (fórmula)<input value={c.dano} placeholder="1d6 + 2" onChange={e => setC({ ...c, dano: e.target.value })}/></label>
      <label>Tipo de dano<input value={c.tipoDeDano} placeholder="perfurante" onChange={e => setC({ ...c, tipoDeDano: e.target.value })}/></label>
    </div>
    <label>Descrição adicional<textarea value={c.descricao} maxLength={1000} onChange={e => setC({ ...c, descricao: e.target.value })}/></label>
    <button type="button" className="btn-secondary" disabled={!c.nome.trim()} onClick={adicionarManual}><Plus size={14}/> Adicionar ataque montado</button>
  </details>;
}

export function EditorDeHabilidades({ tracos, acoes, criatura, onChange }: { tracos: Monstro['tracos']; acoes: Lista; criatura: Pick<Monstro, 'atributos' | 'nd'>; onChange: (patch: Partial<ConteudoDeHabilidades>) => void }) {
  const lista = (rotulo: string, chave: 'tracos' | 'acoes') => {
    const itens: Lista = chave === 'tracos' ? tracos : acoes;
    return <fieldset className="cd-lista-editor"><legend>{rotulo}</legend>
      {itens.map((x, n) => <div key={n}>
        <label>Nome<input value={x.n} maxLength={120} onChange={e => onChange({ [chave]: itens.map((y, k) => k === n ? { ...y, n: e.target.value, en: e.target.value || y.en, tr: true, orig: undefined } : y) })}/></label>
        <label>Texto<textarea value={x.t} maxLength={3000} onChange={e => onChange({ [chave]: itens.map((y, k) => k === n ? { ...y, t: e.target.value, tr: true, orig: undefined, magias: undefined } : y) })}/></label>
        {chave === 'acoes' && <label>Grupo<select value={x.grupo ?? 'ACTION'} onChange={e => onChange({ acoes: acoes.map((y, k) => k === n ? { ...y, grupo: e.target.value as typeof GRUPOS[number] } : y) })}>{GRUPOS.map(g => <option key={g} value={g}>{rotuloGrupoAcao(g)}</option>)}</select></label>}
        <button type="button" className="btn-link" onClick={() => onChange({ [chave]: itens.filter((_, k) => k !== n) })}><Trash2 size={14}/> Remover</button>
      </div>)}
      <button type="button" className="btn-link" onClick={() => onChange({ [chave]: [...itens, { n: '', en: 'Custom', t: '', tr: true, ...(chave === 'acoes' ? { grupo: 'ACTION' as const } : {}) }] })}><Plus size={14}/> Adicionar</button>
      {chave === 'acoes' && <AssistenteDeAtaque criatura={criatura} aoAdicionar={a => onChange({ acoes: [...acoes, a] })}/>}
    </fieldset>;
  };
  return <>{lista('Características', 'tracos')}{lista('Ações', 'acoes')}</>;
}
