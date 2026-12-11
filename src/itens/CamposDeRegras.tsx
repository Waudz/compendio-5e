// Campos mecânicos do item, os mesmos para criar e para editar na campanha. Cada categoria mostra os seus; o que fica vazio
// sai do item. Nada aqui mexe no catálogo original: o resultado é a definição da campanha.
import { Plus, Trash2 } from 'lucide-react';
import { alvosDeModificador, propriedadesDeArma, recargasDeCarga, type SrdItem } from '../catalogue/item-schema';
import { ehArmaDeMonge, rotuloAlvoDeModificador, rotuloPropriedade, rotuloRecarga } from '../catalogue/srd-2014-items';

type Arma = NonNullable<SrdItem['arma']>;
type Armadura = NonNullable<SrdItem['armadura']>;
const TIPOS = [['bludgeoning', 'contundente'], ['piercing', 'perfurante'], ['slashing', 'cortante']] as const;
/** 'monk' não é escolha: "arma de monge" é calculada pelas regras. */
const ESCOLHIVEIS = propriedadesDeArma.filter(p => p !== 'monk');
const numeroDe = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')));

function Numero({ rotulo, valor, onValor, min, passo }: { rotulo: string; valor: number | undefined; onValor: (n: number | undefined) => void; min?: number; passo?: number }) {
  return <label>{rotulo}<input type="number" inputMode="decimal" min={min} step={passo} value={valor ?? ''} onChange={e => onValor(numeroDe(e.target.value))}/></label>;
}

export function CamposDeArma({ id, arma, onChange }: { id: string; arma: Arma; onChange: (a: Arma) => void }) {
  const mudar = (patch: Partial<Arma>) => onChange({ ...arma, ...patch });
  const tem = (p: Arma['propriedades'][number]) => arma.propriedades.includes(p);
  const alternar = (p: Arma['propriedades'][number], marcado: boolean) => {
    const propriedades = marcado ? [...arma.propriedades, p] : arma.propriedades.filter(x => x !== p);
    mudar({ propriedades,
      ...(p === 'versatile' && !marcado ? { danoDuasMaos: undefined } : {}),
      ...(p === 'thrown' && !marcado ? { arremessoM: undefined } : {}),
      ...(p === 'reach' ? { alcanceCorpoM: undefined } : {}) });
  };
  const faixa = (chave: 'alcanceM' | 'arremessoM', normal: number | undefined, longo: number | undefined) => mudar({ [chave]: normal ? { normal, ...(longo ? { longo } : {}) } : undefined });
  const dano = (chave: 'dano' | 'danoDuasMaos', rotulo: string) => <>
    <label>{rotulo}<input value={arma[chave]?.dado ?? ''} maxLength={12} placeholder="1d8" onChange={e => mudar({ [chave]: e.target.value ? { ...arma[chave], dado: e.target.value } : undefined })}/></label>
    <label>Tipo de {rotulo.toLocaleLowerCase('pt-BR')}<select value={arma[chave]?.tipo ?? ''} disabled={!arma[chave]} onChange={e => mudar({ [chave]: { dado: arma[chave]!.dado, tipo: (e.target.value || undefined) as 'slashing' | undefined } })}>
      <option value="">Não definido</option>{TIPOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
  </>;
  const podeSerEspadaCurta = arma.categoria === 'martial' && arma.alcance === 'melee' && !tem('two-handed') && !tem('heavy');
  return <fieldset className="cd-lista-editor"><legend>Arma</legend>
    <div className="cd-grade-campos">
      <label>Classificação<select value={arma.categoria} onChange={e => mudar({ categoria: e.target.value as Arma['categoria'] })}><option value="simple">Simples</option><option value="martial">Marcial</option></select></label>
      <label>Tipo<select value={arma.alcance} onChange={e => mudar({ alcance: e.target.value as Arma['alcance'] })}><option value="melee">Corpo a corpo</option><option value="ranged">À distância</option></select></label>
      {dano('dano', 'Dano')}
      {tem('versatile') && dano('danoDuasMaos', 'Dano com duas mãos')}
      {arma.alcance === 'melee' && <Numero rotulo={`Alcance corpo a corpo (m; vazio = ${tem('reach') ? '3' : '1,5'})`} min={0} passo={0.5} valor={arma.alcanceCorpoM} onValor={n => mudar({ alcanceCorpoM: n || undefined })}/>}
      {arma.alcance === 'ranged' && <>
        <Numero rotulo="Alcance normal de disparo (m)" min={0} passo={0.5} valor={arma.alcanceM?.normal} onValor={n => faixa('alcanceM', n, arma.alcanceM?.longo)}/>
        <Numero rotulo="Alcance máximo de disparo (m)" min={0} passo={0.5} valor={arma.alcanceM?.longo} onValor={n => faixa('alcanceM', arma.alcanceM?.normal, n)}/>
      </>}
      {tem('thrown') && <>
        <Numero rotulo="Alcance normal de arremesso (m)" min={0} passo={0.5} valor={arma.arremessoM?.normal} onValor={n => faixa('arremessoM', n, arma.arremessoM?.longo)}/>
        <Numero rotulo="Alcance máximo de arremesso (m)" min={0} passo={0.5} valor={arma.arremessoM?.longo} onValor={n => faixa('arremessoM', arma.arremessoM?.normal, n)}/>
      </>}
      <Numero rotulo="Bônus mágico de ataque e dano" passo={1} valor={arma.bonus} onValor={n => mudar({ bonus: n || undefined })}/>
    </div>
    <div className="cd-grade-campos" role="group" aria-label="Propriedades da arma">
      {ESCOLHIVEIS.map(p => <label key={p} className="cd-check"><input type="checkbox" checked={tem(p)} onChange={e => alternar(p, e.target.checked)}/> {rotuloPropriedade[p]}</label>)}
    </div>
    {podeSerEspadaCurta && <label className="cd-check"><input type="checkbox" checked={tem('monk')} onChange={e => alternar('monk', e.target.checked)}/> Tratar como espada curta (arma de monge)</label>}
    <p className="muted">Arma de monge pelas regras de 2014: {ehArmaDeMonge(id, arma) ? 'sim' : 'não'} (espada curta ou arma simples corpo a corpo, sem as propriedades pesada e duas mãos).</p>
  </fieldset>;
}

export function CamposDeArmadura({ armadura, escudo, onChange }: { armadura: Armadura; escudo: boolean; onChange: (a: Armadura) => void }) {
  const mudar = (patch: Partial<Armadura>) => onChange({ ...armadura, ...patch });
  return <fieldset className="cd-lista-editor"><legend>{escudo ? 'Escudo' : 'Armadura'}</legend>
    <div className="cd-grade-campos">
      {!escudo && <label>Tipo de armadura<select value={armadura.categoria} onChange={e => {
        const categoria = e.target.value as Armadura['categoria'];
        mudar({ categoria, somaDes: categoria !== 'heavy', maxDes: categoria === 'medium' ? 2 : null });
      }}><option value="light">Leve</option><option value="medium">Média</option><option value="heavy">Pesada</option></select></label>}
      <Numero rotulo={escudo ? 'Bônus de CA' : 'Classe de Armadura'} min={0} passo={1} valor={Number.isNaN(armadura.ca) ? undefined : armadura.ca} onValor={n => mudar({ ca: n ?? NaN })}/>
      {!escudo && armadura.somaDes && <Numero rotulo="Limite de Destreza (vazio = sem limite)" passo={1} valor={armadura.maxDes ?? undefined} onValor={n => mudar({ maxDes: n ?? null })}/>}
      {!escudo && <Numero rotulo="Força mínima" min={0} passo={1} valor={armadura.forMin || undefined} onValor={n => mudar({ forMin: n ?? 0 })}/>}
      <Numero rotulo="Bônus mágico de CA" passo={1} valor={armadura.bonus} onValor={n => mudar({ bonus: n || undefined })}/>
    </div>
    {!escudo && <label className="cd-check"><input type="checkbox" checked={armadura.somaDes} onChange={e => mudar({ somaDes: e.target.checked, maxDes: e.target.checked ? armadura.maxDes : null })}/> Soma o modificador de Destreza</label>}
    <label className="cd-check"><input type="checkbox" checked={armadura.furtividade} onChange={e => mudar({ furtividade: e.target.checked })}/> Desvantagem em Furtividade</label>
  </fieldset>;
}

/** Sintonização, cargas, consumo, modificadores e propriedades especiais: valem para qualquer categoria. */
export function CamposGerais({ item, onChange }: { item: SrdItem; onChange: (patch: Partial<SrdItem>) => void }) {
  const mods = item.modificadores ?? [], cargas = item.cargas;
  const trocar = (lista: NonNullable<SrdItem['modificadores']>) => onChange({ modificadores: lista.length ? lista : undefined });
  const consumivelPadrao = item.categoria === 'pocao' || item.categoria === 'pergaminho' || !!item.cura;
  return <>
    <label className="cd-check"><input type="checkbox" checked={!!item.sintonia} onChange={e => onChange({ sintonia: e.target.checked || undefined, ...(e.target.checked ? {} : { sintoniaRequisito: undefined }) })}/> Requer sintonização</label>
    {item.sintonia && <label>Requisitos de sintonização<input value={item.sintoniaRequisito ?? ''} maxLength={200} placeholder="por um clérigo ou paladino" onChange={e => onChange({ sintoniaRequisito: e.target.value || undefined })}/></label>}
    <label className="cd-check"><input type="checkbox" checked={item.consumivel ?? consumivelPadrao} onChange={e => onChange({ consumivel: e.target.checked === consumivelPadrao ? undefined : e.target.checked })}/> Consumível (usar gasta uma unidade)</label>
    <label className="cd-check"><input type="checkbox" checked={!!cargas} onChange={e => onChange({ cargas: e.target.checked ? { maximo: 3, recarga: 'amanhecer' } : undefined })}/> Tem cargas</label>
    {cargas && <div className="cd-grade-campos">
      <Numero rotulo="Máximo de cargas" min={1} passo={1} valor={Number.isNaN(cargas.maximo) ? undefined : cargas.maximo} onValor={n => onChange({ cargas: { ...cargas, maximo: n ?? NaN } })}/>
      <label>Recuperação<select value={cargas.recarga} onChange={e => onChange({ cargas: { ...cargas, recarga: e.target.value as typeof cargas.recarga } })}>{recargasDeCarga.map(r => <option key={r} value={r}>{rotuloRecarga[r]}</option>)}</select></label>
      <label>Quanto recupera (vazio = tudo)<input value={cargas.recupera ?? ''} maxLength={20} placeholder="1d6+1" onChange={e => onChange({ cargas: { ...cargas, recupera: e.target.value || undefined } })}/></label>
    </div>}
    <fieldset className="cd-lista-editor"><legend>Efeitos e modificadores (equipado e, se exigir, sintonizado)</legend>
      {mods.map((m, n) => <div key={n} className="cd-grade-campos">
        <label>Modifica<select aria-label={`Alvo do modificador ${n + 1}`} value={m.alvo} onChange={e => trocar(mods.map((x, k) => k === n ? { ...x, alvo: e.target.value as typeof m.alvo } : x))}>{alvosDeModificador.map(a => <option key={a} value={a}>{rotuloAlvoDeModificador[a]}</option>)}</select></label>
        <label>Valor<input type="number" aria-label={`Valor do modificador ${n + 1}`} value={Number.isNaN(m.valor) ? '' : m.valor} onChange={e => trocar(mods.map((x, k) => k === n ? { ...x, valor: e.target.value === '' ? NaN : Number(e.target.value) } : x))}/></label>
        <button type="button" className="btn-link" onClick={() => trocar(mods.filter((_, k) => k !== n))}><Trash2 size={14} aria-hidden="true"/> Remover modificador {n + 1}</button>
      </div>)}
      <button type="button" className="btn-link" disabled={mods.length >= 12} onClick={() => trocar([...mods, { alvo: 'ac', valor: 1 }])}><Plus size={14} aria-hidden="true"/> Adicionar modificador</button>
    </fieldset>
    <label>Propriedades especiais<textarea value={item.propriedadesEspeciais ?? ''} maxLength={2000} onChange={e => onChange({ propriedadesEspeciais: e.target.value || undefined })}/></label>
  </>;
}
