import type {CharacterDraft} from '../rules/character-domain';
import {CAMPOS_HISTORIA,CAMPOS_ORIGEM,LOCAIS_DA_HISTORIA} from '../ficha/campos';
import {useConhecimento} from '../compendio/conhecimento';
import {ESTABELECIMENTOS} from '../compendio/relacoes';
import {SecaoNarrativa} from './SecaoNarrativa';
import {ComboboxRegistro} from './ComboboxRegistro';
type Historia=NonNullable<CharacterDraft['story']>;
/** Adaptador da narrativa canônica da ficha; não copia raça, classe, nível ou identidade pública. */
export function CamposHistoria({value,onChange}:{value:Historia;onChange:(h:Historia)=>void}){
 // só os locais que a projeção já entrega a este usuário: escolher um não revela nada a ninguém
 const locais=useConhecimento().items.filter(e=>e.category==='location').sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
 const campo=(id:keyof Historia,label:string,longo=false)=><label key={id}>{label}{longo?<textarea aria-label={label} rows={id==='historia'?6:3} maxLength={id==='historia'?8000:1500} value={value[id]??''} onChange={e=>onChange({...value,[id]:e.target.value})}/>:<input aria-label={label} maxLength={120} value={value[id]??''} onChange={e=>onChange({...value,[id]:e.target.value})}/>}</label>;
 const origem=(id:keyof Historia,label:string)=>{
  const ligacao=LOCAIS_DA_HISTORIA[id];
  if(!ligacao)return campo(id,label);
  const escolhidoId=value[ligacao]??'',visivel=locais.find(l=>l.id===escolhidoId);
  // naturalidade não aceita estabelecimentos; só aparecem locais que a projeção já entrega a este usuário
  const opcoes=locais.filter(l=>id!=='naturalidade'||!ESTABELECIMENTOS.includes(l.fields?.type??'')).map(l=>({id:l.id,title:l.title,detalhe:l.fields?.type}));
  return <div key={id} className="vinculo-campo"><ComboboxRegistro rotulo={label} grupo="Locais cadastrados" texto={value[id]??''} opcoes={opcoes}
   escolhido={escolhidoId?{id:escolhidoId,title:visivel?.title??(value[id]||'Local indisponível')}:null}
   onEscolher={o=>onChange({...value,[ligacao]:o.id,[id]:o.title})}
   onTexto={t=>onChange({...value,[ligacao]:'',[id]:t})}/></div>;
 };
 return <><SecaoNarrativa titulo="Origem e residência">{CAMPOS_ORIGEM.map(([id,label])=>origem(id,label))}</SecaoNarrativa><SecaoNarrativa titulo="História e vínculos pessoais"><div className="etapa-historia">{CAMPOS_HISTORIA.map(([id,label])=>campo(id,label,true))}{campo('observacoes','Observações',true)}</div></SecaoNarrativa></>;
}
