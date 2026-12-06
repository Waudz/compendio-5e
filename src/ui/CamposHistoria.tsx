import type {ReactNode} from 'react';
import type {CharacterDraft} from '../rules/character-domain';
import {CAMPOS_ORIGEM,LOCAIS_DA_HISTORIA} from '../ficha/campos';
import {useConhecimento} from '../compendio/conhecimento';
import {ESTABELECIMENTOS} from '../compendio/relacoes';
import {ComboboxRegistro} from './ComboboxRegistro';
type Historia=NonNullable<CharacterDraft['story']>;
/** Ocupação, naturalidade e residência: um campo cada; os dois últimos aceitam um local existente ou texto livre. */
export function CamposDeOrigem({value,onChange,marca}:{value:Historia;onChange:(h:Historia)=>void;/** Indicador de visibilidade de cada campo. */marca?:(id:'ocupacao'|'naturalidade'|'residencia')=>ReactNode}){
 // só os locais que a projeção já entrega a este usuário: escolher um não revela nada a ninguém
 const locais=useConhecimento().items.filter(e=>e.category==='location').sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
 const com=(id:(typeof CAMPOS_ORIGEM)[number][0],campo:ReactNode)=>marca?<div key={id} className="campo-visivel">{campo}{marca(id)}</div>:campo;
 return <>{CAMPOS_ORIGEM.map(([id,label])=>{
  const ligacao=LOCAIS_DA_HISTORIA[id];
  if(!ligacao)return com(id,<label key={id}>{label}<input aria-label={label} maxLength={120} value={value[id]??''} onChange={e=>onChange({...value,[id]:e.target.value})}/></label>);
  const escolhidoId=value[ligacao]??'',visivel=locais.find(l=>l.id===escolhidoId);
  // naturalidade não aceita estabelecimentos
  const opcoes=locais.filter(l=>id!=='naturalidade'||!ESTABELECIMENTOS.includes(l.fields?.type??'')).map(l=>({id:l.id,title:l.title,detalhe:l.fields?.type}));
  return com(id,<div key={id} className="vinculo-campo"><ComboboxRegistro rotulo={label} grupo="Locais cadastrados" texto={value[id]??''} opcoes={opcoes}
   escolhido={escolhidoId?{id:escolhidoId,title:visivel?.title??(value[id]||'Local indisponível')}:null}
   onEscolher={o=>onChange({...value,[ligacao]:o.id,[id]:o.title})}
   onTexto={t=>onChange({...value,[ligacao]:'',[id]:t})}/></div>);
 })}</>;
}
