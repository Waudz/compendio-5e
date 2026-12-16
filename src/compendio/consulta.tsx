import {apresentarNome, alcunhaDoNpc, exibicaoDoNpc} from '../rules/nome-exibicao';
import {useEffect,useMemo,useState} from 'react';
import {useCampaigns} from '../CampaignsContext';
import {useModoJogador} from '../modoJogador';
import {useAuth} from '../AuthContext';
import {useAventureiros} from '../AventureirosContext';
import type {Aventureiro} from '../inicio';
import {deBlocos} from '../registros';
import {useVersaoRegistros} from '../registrosStore';
import type {TabSpec} from '../workspace';
import {imagemDoMonstro} from '../ficha/imagensCatalogo';
import {useConhecimento,type Conhecimento} from './conhecimento';
import {rotuloDoTipo,grupoDaDescoberta,tipoDaDescoberta} from './tiposDescoberta';
import {aplicarDaCampanha,useDefinicoes} from './definicoes';
import {identidadeSpec,monstroSpec,npcSpec,regraSpec,registroSpec} from './navegacao';
import {normalizar} from '../catalogue/nucleo/busca';
import {semReferencias} from './referencias';
import {rotuloTipoCriatura,tamanhoDoTipo} from '../catalogue/sistemas/dnd5e-2014/rotulos';
import {formatarND} from '../catalogue/sistemas/dnd5e-2014/formatar';
import {linhasDoNpc,funcaoQuebra} from './linhasDoCartao';
export const nomesCategoria:Record<string,string>={npc:'Personagens',character:'Personagens',monster:'Bestiário',location:'Locais',organization:'Organizações',discovery:'Documentos',item:'Documentos','catalog-item':'Itens'};
export const nomesRegistro:Record<string,string>={npc:'NPC',character:'Aventureiro',monster:'Criatura',location:'Local',organization:'Organização',discovery:'Documento',item:'Item descoberto','catalog-item':'Item do catálogo'};
export type LinhaCompendio={/** Cartão de personagem na grade: uma informação por linha (alcunha, raça · classe · nível, responsável…). */linhasDoCartao?:string[];/** Índice da linha do cartão que pode quebrar em 2 linhas (a Função do NPC, quando comprida). */linhaQuebravel?:number;/** Selos de personagem (Comerciante, Companheiro): só um ícone pequeno ao lado do nome, com o rótulo na dica. */selos?:('comerciante'|'companheiro'|'inicio')[];/** Olho de visibilidade de quem não tem registro próprio (personagem que virou NPC). */seloManual?:{visivel:boolean;texto:string};/** Personagem morto: o cartão ganha a caveira no canto, sem texto. */morto?:boolean;/** Identificação curta mostrada sobre o retrato, na grade. */legenda?:string;/** Linha extra mostrada na grade (e na lista com resumoNaLista). */resumo?:string;resumoNaLista?:boolean;/** Mostrada em linha própria sob o nome; nunca entra no subtítulo. */alcunha?:string|null;/** Personagem de quem está olhando: destacado na lista. */meu?:boolean;/** Substitui o rótulo do rodapé do cartão. */rodape?:string;/** Estado do personagem (PV, condições): espaço reservado para as próximas etapas. */estado?:import('react').ReactNode;id:string;title:string;subtitle:string;category:string;body:string;image?:string|null;spec:TabSpec;entry?:Conhecimento;pc?:Aventureiro;filter?:string;/** Ficha técnica acessível direto da lista (só o mestre). */ficha?:TabSpec};
/** O que o clique abre: a ficha de criatura, quando quem olha a recebe (só o mestre); senão, o registro. */
export const alvoDaLinha=(r:Pick<LinhaCompendio,'spec'|'ficha'>):TabSpec=>r.ficha??r.spec;
export function useIdentidades(){const source=useAventureiros(),{active}=useCampaigns(),{user}=useAuth(),version=useVersaoRegistros(),previa=useModoJogador().ativa;
 const scope=`${user?.id}:${active?.campaign.id}:${previa}`;
 const [state,setState]=useState<{scope:string;items:Aventureiro[];error?:string}>();
 useEffect(()=>{let alive=true;if(source&&active)void (previa?source.listar:(source.listarTodos??source.listar))(active.campaign.id).then(r=>{if(alive)setState({scope,items:r.ok?r.data:[],error:r.ok?undefined:r.error});},()=>{if(alive)setState({scope,items:[],error:'Não foi possível carregar os personagens.'});});return()=>{alive=false;};},[source,scope,version]);
 return {items:state?.scope===scope?state.items:[],loading:!!source&&state?.scope!==scope,error:state?.scope===scope?state.error:undefined};
}
export function useLinhasCampanha(includeMonsters=false){
 const known=useConhecimento(),pcs=useIdentidades(),{active}=useCampaigns(),definicoes=useDefinicoes(),previa=useModoJogador().ativa;
 // fichas e números só para o mestre fora da prévia: a prévia é a visão do jogador, mesmo com a sessão do mestre
 const mestre=active?.role==='mestre'&&!previa;
 const [padrao,setMonsters]=useState<Awaited<ReturnType<typeof import('../catalogue/contratos').todosOsMonstros>>>([]);
 useEffect(()=>{let alive=true;if(!includeMonsters)return;void import('../catalogue/contratos').then(c=>c.todosOsMonstros()).then(ms=>{if(alive)setMonsters(ms);},()=>{});return()=>{alive=false;};},[includeMonsters]);
 const monsters=useMemo(()=>padrao.length?aplicarDaCampanha('monster',padrao,definicoes.lista):padrao,[padrao,definicoes.lista]);
 const rows=useMemo<LinhaCompendio[]>(()=>{
  const entries=known.items.map((e):LinhaCompendio=>{
   const m=mestre&&e.systemId==='dnd5e-2014'&&e.category==='monster'?monsters.find(x=>x.id===e.definitionId):undefined;
   const visto=e.category==='npc'?apresentarNome(e.title,alcunhaDoNpc(e.fields),exibicaoDoNpc(e.fields)):{nome:e.title,alcunha:null};
   return {id:e.id,title:visto.nome,alcunha:visto.alcunha??undefined,category:e.category,...(e.category==='npc'?{linhasDoCartao:linhasDoNpc(e,visto.alcunha??undefined,e.fields?.race?.trim()??''),linhaQuebravel:funcaoQuebra(e,visto.alcunha??undefined)}:{}),legenda:e.category==='npc'?[e.fields?.companion==='sim'?'Companheiro':null,e.fields?.occupation,e.fields?.residence].filter(Boolean).join(' · '):e.category==='monster'?(m?`${rotuloTipoCriatura(m.tipo)} · ${tamanhoDoTipo(m.tipo, m.tamanho)} · ND ${formatarND(m.nd)}`:''):e.category==='item'||e.category==='discovery'?rotuloDoTipo(tipoDaDescoberta(e)??'')||undefined:e.fields?.type,subtitle:e.category==='item'||e.category==='discovery'?rotuloDoTipo(tipoDaDescoberta(e)??'')||nomesRegistro[e.category]:e.category==='npc'?['NPC',e.fields?.occupation,e.fields?.residence].filter(Boolean).join(' · '):e.category==='monster'&&m?`${rotuloTipoCriatura(m.tipo)} · ${tamanhoDoTipo(m.tipo, m.tamanho)} · ND ${formatarND(m.nd)}`:(e.category==='location'||e.category==='organization')&&e.fields?.type?e.fields.type:nomesRegistro[e.category],body:[e.category==='npc'?e.title:'',deBlocos(e.description??[]),...Object.entries(e.fields??{}).filter(([k])=>k!=='nameDisplay').map(([,v])=>v),...(e.sheet??[]).map(s=>s.v),...(e.relatedTerms??[]),...(m?[m.en,...m.tracos.map(t=>t.n+' '+t.t),...m.acoes.map(a=>a.n+' '+a.t)]:[])].map(semReferencias).join(' '),spec:registroSpec(e.id,visto.nome),entry:e,ficha:!mestre?undefined:e.category==='monster'&&e.definitionId?monstroSpec(e.definitionId,e.title):e.characterSheet?{kind:'ficha' as const,ref:e.id,title:visto.nome}:e.combatDefinitionId?npcSpec(e.id,visto.nome):undefined,filter:e.category==='npc'?'NPCs':e.category==='monster'?m?.tipo:e.category==='item'||e.category==='discovery'?grupoDaDescoberta(tipoDaDescoberta(e)):e.fields?.type};
  });
  // UMA entidade por id: a ficha de personagem de um NPC do Compêndio tem o MESMO id do registro (character_sheets.character_id = campaign_codex.id).
  // Se a fonte de personagens a devolver (ex.: a marca de NPC da ficha não resolvida), ela se funde ao registro, que é a identidade canônica, em vez de virar outra linha.
  const doRegistro=new Map<string,LinhaCompendio>(entries.map(e=>[e.id,e])),chars=pcs.items.filter(p=>{const e=doRegistro.get(p.id);if(e)e.pc=p;return !e;}).map(p=>({id:p.id,title:p.nome,alcunha:p.alcunha,linhasDoCartao:[p.alcunha?.trim(),[p.raca,p.classe,p.nivel!=null?`nível ${p.nivel}`:null].filter(Boolean).join(' · ')].filter((v):v is string=>!!v),subtitle:[p.situacao==='npc'?'NPC':null,p.classe].filter(Boolean).join(' · '),category:'character',legenda:[p.classe,p.nivel!=null?`nível ${p.nivel}`:null].filter(Boolean).join(' · '),body:[p.nome,p.classe,p.alcunha,p.busca,p.descricao].filter(Boolean).join(' '),image:p.retratoUrl,pc:p,spec:identidadeSpec(p.id,p.nome),ficha:mestre&&p.situacao!=='compendio'?{kind:'ficha' as const,ref:p.id,title:p.nome}:undefined,filter:p.situacao==='npc'?'NPCs':p.situacao?'Outros personagens':'Aventureiros'}));
  const full=mestre?monsters.filter(m=>!known.items.some(e=>e.category==='monster'&&e.definitionId===m.id&&e.systemId==='dnd5e-2014')).map(m=>({id:'monster-'+m.id,title:m.nome,subtitle:`${rotuloTipoCriatura(m.tipo)} · ${tamanhoDoTipo(m.tipo, m.tamanho)} · ND ${formatarND(m.nd)}`,category:'monster',legenda:`${rotuloTipoCriatura(m.tipo)} · ${tamanhoDoTipo(m.tipo, m.tamanho)} · ND ${formatarND(m.nd)}`,body:[m.en,...m.tracos.map(t=>t.n+' '+t.t),...m.acoes.map(a=>a.n+' '+a.t)].join(' '),image:imagemDoMonstro(m.id),spec:regraSpec('bestiario',m.id,m.nome),ficha:monstroSpec(m.id,m.nome),filter:m.tipo})):[];
  return [...chars,...entries,...full];
 },[known.items,pcs.items,monsters,mestre]);
 return {...known,rows,pcLoading:pcs.loading,pcError:pcs.error};
}
export function pesquisarLinhas(rows:readonly LinhaCompendio[],query:string){const terms=normalizar(query).split(/\s+/).filter(Boolean);return rows.filter(r=>terms.every(t=>normalizar(r.title+' '+r.subtitle+' '+r.body).includes(t)));}
