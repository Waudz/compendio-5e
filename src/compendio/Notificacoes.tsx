import {useVersaoCatalogo} from '../catalogue/campanha';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Bell} from 'lucide-react';
import {useFichas} from '../RegistrosContext';
import {nomesRecebidos,pedirInventario} from '../ficha/recebidos';
import {PainelDeNotificacoes,type Acontecimento} from './PainelDeNotificacoes';
import {useAuth} from '../AuthContext';
import {useCampaigns} from '../CampaignsContext';
import {useModoJogador} from '../modoJogador';
import {CicloProvider,useCiclo} from '../CicloPersonagens';
import type {AvisoPersonagem} from '../cicloPersonagem';
import {identidadeSpec} from './navegacao';
import {useCodexApi,useConhecimento,EVENTO_CODEX,type NotificationFeed} from './conhecimento';
import {registroSpec} from './navegacao';
import type {TabSpec} from '../workspace';
const EMPTY:NotificationFeed={items:[],unread:0,discoveries:0};
const Ctx=createContext<{feed:NotificationFeed;error?:string;refresh:()=>void;scope:string;busy:boolean;seenAll:()=>Promise<void>;seen:(id:number)=>Promise<void>}>({scope:"",busy:false,feed:EMPTY,refresh(){},async seenAll(){},async seen(){}});
export const useNotificacoes=()=>useContext(Ctx);
export function NotificacoesProvider({children}:{children:ReactNode}){
 const api=useCodexApi(),{active}=useCampaigns(),{user}=useAuth();const scope=`${user?.id}:${active?.campaign.id}:${active?.role}`;
 const [version,setVersion]=useState(0),[state,setState]=useState<{scope:string;feed:NotificationFeed;error?:string}>();
 const current=useRef(scope);current.current=scope;
 const operation=useRef<AbortController>();const [pending,setPending]=useState<string>();
 useEffect(()=>()=>{operation.current?.abort();},[scope,api]);
 const refresh=()=>setVersion(v=>v+1);
 const seenAll=async()=>{
   if(!api||!active||operation.current&&!operation.current.signal.aborted)return;
   const snapshot=state?.scope===scope?state.feed:EMPTY,through=Math.max(0,...snapshot.items.map(n=>n.id));
   if(!snapshot.unread||!through)return;
   const controller=new AbortController();operation.current=controller;setPending(scope);
   try{
     await api.seenAll(active.campaign.id,through,controller.signal);
     controller.signal.throwIfAborted();
     const feed=await api.feed(active.campaign.id);
     if(current.current===scope&&!controller.signal.aborted)setState({scope,feed});
   }finally{
     if(current.current===scope){setPending(undefined);refresh();}
     if(operation.current===controller)operation.current=undefined;
   }
 };

 useEffect(()=>api&&active?api.assinarMudancas?.(active.campaign.id,()=>window.dispatchEvent(new Event(EVENTO_CODEX))):undefined,[api,active?.campaign.id]);
 useEffect(()=>{const handler=()=>{if(document.visibilityState!=='hidden')refresh();};window.addEventListener(EVENTO_CODEX,handler);window.addEventListener('focus',handler);return()=>{window.removeEventListener(EVENTO_CODEX,handler);window.removeEventListener('focus',handler);};},[]);
 // Sem relógio próprio: um aviso novo nasce de uma revelação, que muda o Compêndio. Quando a lista do Compêndio é relida
 // (o carimbo mudou, ou a cada minuto em bancos sem a 0071), as notificações são relidas junto.
 const conhecimento=useConhecimento().items,primeira=useRef(true);
 useEffect(()=>{if(primeira.current){primeira.current=false;return;}refresh();},[conhecimento]);
 useEffect(()=>{let alive=true;if(pending===scope)return;if(api&&active)void api.feed(active.campaign.id).then(feed=>{if(alive)setState({scope,feed});},()=>{if(alive)setState({scope,feed:EMPTY,error:'Não foi possível carregar as notificações. Tente novamente.'});});return()=>{alive=false;};},[api,scope,version,pending]);
 return <Ctx.Provider value={{scope,busy:pending===scope,seenAll,feed:state?.scope===scope?state.feed:EMPTY,error:state?.scope===scope?state.error:undefined,refresh,seen:async id=>{if(!api)return;await api.seen(id);refresh();}}}><CicloProvider>{children}</CicloProvider></Ctx.Provider>;
}
const ROTULO_DA_CATEGORIA:Record<string,string>={monster:'Bestiário',npc:'Personagens',location:'Locais',organization:'Organizações',discovery:'Documentos',item:'Documentos'};
const TEXTO_AVISO:Record<AvisoPersonagem['kind'],string>={'renuncia':'O jogador deixou o personagem. Decida o destino','oferta':'Transferência para você aguardando resposta','item-recebido':'Item novo no inventário','oferta-aceita':'Transferência aceita','oferta-recusada':'Transferência recusada'};
/** O aviso não leva o nome do item: com o painel aberto, ele sai do histórico da própria ficha. */
function useNomesRecebidos(avisos:{id:number;characterId:string;kind:string;createdAt:string}[],aberto:boolean){
 const fichas=useFichas(),[drafts,setDrafts]=useState<Map<string,Parameters<typeof nomesRecebidos>[0]>>(new Map());
 useVersaoCatalogo();   // o nome aparente de um item não identificado vem do catálogo da campanha, que pode chegar depois
 const itens=avisos.filter(a=>a.kind==='item-recebido'),chave=itens.map(a=>a.id).join();
 useEffect(()=>{
  if(!aberto||!fichas||!chave)return;let vivo=true;
  void Promise.all([...new Set(itens.map(a=>a.characterId))].map(async id=>[id,await fichas.carregar(id)] as const)).then(lidas=>{
   if(vivo)setDrafts(new Map(lidas.flatMap(([id,r])=>r.ok&&r.data?[[id,r.data.ficha.draft]]:[])));
  },()=>{});
  return()=>{vivo=false;};
 },[aberto,fichas,chave]);
 return Object.fromEntries(itens.flatMap(a=>{const d=drafts.get(a.characterId),n=d?nomesRecebidos(d,a.createdAt).join(', '):'';return n?[[a.id,n]]:[];})) as Record<number,string>;
}
export function SinoNotificacoes({onOpenContent}:{onOpenContent:(s:TabSpec)=>void}){
 const previa=useModoJogador().ativa;
 const data=useNotificacoes(),ciclo=useCiclo(),{active}=useCampaigns(),[open,setOpen]=useState(false),[error,setError]=useState(''),sino=useRef<HTMLButtonElement>(null);
 const {user}=useAuth(),nomes=useNomesRecebidos(ciclo.avisos,open);
 const current=useRef(data.scope);current.current=data.scope;useEffect(()=>{setOpen(false);setError('');},[data.scope]);
 const pendentes=ciclo.avisos.filter(a=>!a.readAt),naoLidas=data.feed.unread+pendentes.length;
 const markAll=async()=>{const scope=data.scope;setError('');const ids=pendentes.map(a=>a.id);try{await data.seenAll();if(!(await ciclo.lerAvisos(ids)))throw Error('avisos');}catch{if(current.current===scope)setError('Não foi possível marcar todas como lidas. Confira sua conexão e tente novamente.');}};
 const ler=(id:number)=>void ciclo.lerAvisos([id]).then(ok=>{if(!ok)setError('Não foi possível marcar como lida.');});
 const abrirAviso=(a:AvisoPersonagem)=>{
  if(!a.readAt)ler(a.id);setOpen(false);
  const oferta=ciclo.ofertas.find(o=>o.characterId===a.characterId);
  if(a.kind==='item-recebido'){if(user&&active)pedirInventario(`${user.id}:${active.campaign.id}:${a.characterId}`);onOpenContent({kind:'ficha',ref:a.characterId,title:`Ficha: ${a.title}`});}
  else if(a.kind==='oferta'&&oferta)ciclo.abrirOferta(oferta);
  // a janela de decisão só serve enquanto o personagem aguarda o mestre; depois disso o aviso leva à página do personagem
  else if(a.kind==='renuncia'&&active?.role==='mestre'&&ciclo.situacaoDe(a.characterId)==='aguardando')ciclo.gerenciar(a.characterId);
  else abrirPagina(identidadeSpec(a.characterId,a.title));
 };
 // uma só lista, da mais recente para a mais antiga; ler não troca a descrição original
 const marcar=(id:number)=>void data.seen(id).catch(()=>setError('Não foi possível marcar como lida.'));
 // a pagina completa, pela navegacao normal: entra no historico e o Voltar retorna de onde a pessoa estava
 const abrirPagina=(s:TabSpec)=>{setOpen(false);onOpenContent(s);};
 const itens:Acontecimento[]=[...data.feed.items.map(n=>({chave:'c'+n.id,quando:n.created_at,titulo:n.title,categoria:n.category,lida:!!n.read_at,
   texto:`${n.is_new?'Nova descoberta':'Novas informações'} · ${ROTULO_DA_CATEGORIA[n.category]??'Compêndio'}`,
   abrir:()=>{abrirPagina(registroSpec(n.entry_id,n.title));if(!n.read_at)marcar(n.id);},ler:()=>marcar(n.id)})),
  ...ciclo.avisos.map(a=>({chave:'p'+a.id,quando:a.createdAt,titulo:a.title,categoria:'character',lida:!!a.readAt,texto:nomes[a.id]?`${TEXTO_AVISO[a.kind]}: ${nomes[a.id]}`:TEXTO_AVISO[a.kind],abrir:()=>abrirAviso(a),ler:()=>ler(a.id)}))].sort((x,y)=>y.quando.localeCompare(x.quando));
 if(previa)return null;
 return <><button type="button" ref={sino} className="cd-bell" aria-label={`Notificações${naoLidas?', '+naoLidas+' não lidas':''}`} aria-expanded={open} onClick={()=>{setOpen(v=>!v);data.refresh();}}><Bell size={18}/>{naoLidas>0&&<span className="cd-badge">{naoLidas>99?'99+':naoLidas}</span>}</button>
 {open&&<PainelDeNotificacoes ancora={sino} itens={itens} naoLidas={naoLidas} ocupado={data.busy} erro={error||data.error} onTodas={()=>void markAll()} onFechar={()=>setOpen(false)}/>}</>;
}
