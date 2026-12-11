import { LinhaDeInventario } from '../itens/CartaoDoExemplar';
import {MenuFlutuante} from '../ui/MenuFlutuante';
import { ImagemDoExemplar } from '../itens/ImagemDoExemplar';
import { raridadeVisivel } from '../itens/exemplar';
import {iconeDoLocal} from './campos';
import {iconeDeItem,iconeDeMagia,iconeDeCriatura,iconeDeRegra} from '../ui/iconesDeEntidade';
import {alternarPeloCartao} from '../ui/SelecaoMultipla';
import {LayoutGrid,List,ExternalLink,Map as MapIcon,Flag,ScrollText,Backpack,CircleHelp,ArrowUpDown,Check,Skull,Pin,Sparkles,Eye,EyeOff,type LucideIcon} from 'lucide-react';
import {useRef,useState} from 'react';
import {useFecharMenu} from '../useFecharMenu';
import {NomeComAlcunha} from '../ui/NomeComAlcunha';
import type {ReactNode} from 'react';
import {useAbrirEmAba} from '../abrirEmAba';
import {MenuDeAcoes,type AcaoDeMenu} from '../ui/MenuDeAcoes';
import {useEhFixado} from './fixados';
import type {MenuItem} from '../ContextMenu';
import {RetratoQuadrado} from '../RetratoCombate';
import {ImagemConhecida} from './RegistrosCampanha';
import {imagemDoMonstro,imagemDoItem} from '../ficha/imagensCatalogo';
import {alvoDaLinha,type LinhaCompendio} from './consulta';
import {useCapaPadrao} from './imagensDaCampanha';
import {tipoDaDescoberta} from './tiposDescoberta';
import {seloDoRegistro} from './niveis';
import {useCampaigns} from '../CampaignsContext';
import {useModoJogador} from '../modoJogador';
import type {TabSpec} from '../workspace';
export function CabecalhoCategoria({title,actions}:{title:string;onBack?:()=>void;actions?:ReactNode}){return <><header className="cd-heading"><h1>{title}</h1><div>{actions}</div></header></>;}
export function FerramentasCategoria({query,onQuery,view,onView,order,onOrder,filters,sortOptions,acoes,searchLabel="Pesquisar nesta categoria",placeholder="Pesquisar nesta categoria…",compacta=true}:{/** Em painel estreito a ordenação vira um ícone com menu e tudo cabe numa linha. */acoes?:ReactNode;compacta?:boolean;placeholder?:string;query:string;onQuery:(q:string)=>void;view:'lista'|'grade';onView:(v:'lista'|'grade')=>void;order:string;onOrder:(v:string)=>void;filters?:ReactNode;sortOptions?:{value:string;label:string}[];searchLabel?:string}){
 const opcoes=sortOptions??[{value:"nome",label:"Nome A–Z"},{value:"inverso",label:"Nome Z–A"}];
 return <><label className="cd-search"><span className="sr-only">{searchLabel}</span><input type="search" value={query} placeholder={placeholder} onChange={e=>onQuery(e.target.value)}/></label><div className={compacta?"cd-tools compacta":"cd-tools"}>{filters}<label className="cd-order">Ordenar<select aria-label="Ordenar por" value={order} onChange={e=>onOrder(e.target.value)}>{opcoes.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>{compacta&&<MenuDeOrdem opcoes={opcoes} valor={order} onEscolher={onOrder}/>}{acoes}<div className="cd-views" role="group" aria-label="Visualização"><button aria-label={view==='grade'?'Visualizar em lista':'Visualizar em grade'} title={view==='grade'?'Visualizar em lista':'Visualizar em grade'} onClick={()=>onView(view==='grade'?'lista':'grade')}>{view==='grade'?<List size={16}/>:<LayoutGrid size={16}/>}</button></div></div></>;
}
const ICONE_SEM_IMAGEM:Record<string,LucideIcon>={location:MapIcon,organization:Flag,discovery:ScrollText,item:Backpack,itens:Backpack,monster:Skull,monstros:Skull,magias:Sparkles};
/** Ícone de uma linha sem imagem, pela categoria e pelo que a própria lista já informa dela. */
function iconeDaLinha(row:LinhaCompendio):LucideIcon|undefined{
 if(row.category==='item'||row.category==='itens')return iconeDeItem(row.title,row.subtitle);
 if(row.category==='magias')return iconeDeMagia(row.subtitle);
 if(row.category==='monster'||row.category==='monstros')return iconeDeCriatura(row.subtitle||row.legenda);
 return iconeDeRegra(row.category) ?? ICONE_SEM_IMAGEM[row.category];
}
export function MenuDeOrdem({opcoes,valor,onEscolher}:{opcoes:{value:string;label:string}[];valor:string;onEscolher:(v:string)=>void}){
 const [aberto,setAberto]=useState(false),menu=useRef<HTMLDivElement>(null),gatilho=useRef<HTMLButtonElement>(null);
 useFecharMenu(aberto,menu,gatilho,()=>setAberto(false));
 const atual=opcoes.find(o=>o.value===valor)?.label??opcoes[0]?.label??'';
 return <span className="menu-acoes cd-order-menu"><button ref={gatilho} type="button" className="cd-order-botao" aria-label={`Ordenar: ${atual}`} title={`Ordenar: ${atual}`} aria-haspopup="menu" aria-expanded={aberto} onClick={()=>setAberto(a=>!a)}><ArrowUpDown size={16} aria-hidden="true"/></button>
  <MenuFlutuante aberto={aberto} ancora={{gatilho}} rotulo="Ordenar" referencia={menu}>{opcoes.map(o=><button key={o.value} type="button" role="menuitemradio" aria-checked={o.value===valor} onClick={()=>{setAberto(false);onEscolher(o.value);gatilho.current?.focus();}}><Check size={14} aria-hidden="true" style={{visibility:o.value===valor?'visible':'hidden'}}/> {o.label}</button>)}</MenuFlutuante></span>;
}
export function ImagemLinha({row,size=160}:{row:LinhaCompendio;size?:number}){const capas=useCapaPadrao();const e=row.entry;
 if(e&&(e.category==='discovery'||e.category==='item')){const capa=capas.resolver({...e,tipo:tipoDaDescoberta(e)});
  if(capa&&'arquivo' in capa)return <ImagemConhecida path={capa.arquivo} framing={capa.framing} tamanho={size}/>;
  const proprio=e.category==='item'&&!e.coverType&&e.imageDefinitionId?imagemDoItem(e.imageDefinitionId):null;
  const url=row.image??proprio??(capa?'item' in capa?capa.item:capa.padrao:null);
  return <RetratoQuadrado src={url} icone={url?undefined:iconeDaLinha(row)} tipo="avulso" tamanho={size}/>;}
 if(e?.imagePath)return <ImagemConhecida path={e.imagePath} framing={e.framing} tamanho={size}/>;const image=row.image??(e?.imageDefinitionId&&e.category==='monster'?imagemDoMonstro(e.imageDefinitionId):null);return <RetratoQuadrado src={image} icone={row.category==='location'?iconeDoLocal(e?.fields?.type):e&&!e.revealed&&!image&&row.category!=='npc'?CircleHelp:iconeDaLinha(row)} tipo={row.category==='monster'?'monstro':row.category==='npc'||row.category==='character'?'personagem':'avulso'} tamanho={size}/>;}
/** Categorias com o cartão narrativo: identidade sobre a imagem e o olho do mestre. */
const NARRATIVAS=new Set(['npc','organization','location','discovery','item','monster','monstros']);
export function CartoesCategoria({rows,view,onOpen,listLabel="Resultados da categoria",extrasDe,marcacao,enxuto=false}:{/** Retrato genérico pequeno na grade e lista que aproveita a largura. */enxuto?:boolean;rows:LinhaCompendio[];view:'grade'|'lista';onOpen:(s:TabSpec)=>void;/** Sem efeito: a ficha abre pelo próprio clique. */onFicha?:(s:TabSpec)=>void;listLabel?:string;
 /** Ações próprias da linha: entram no menu de reticências e no menu do botão direito. */extrasDe?:(r:LinhaCompendio)=>AcaoDeMenu[];
 /** Seleção múltipla; devolve se a linha pode ser marcada. */marcacao?:{pode:(r:LinhaCompendio)=>boolean;marcado:(r:LinhaCompendio)=>boolean;alternar:(r:LinhaCompendio)=>void}}){
 const ehFixo=useEhFixado(),context=useAbrirEmAba(),previa=useModoJogador().ativa,mestre=useCampaigns().active?.role==='mestre'&&!previa;
 if(rows.length&&rows.every(r=>r.category==='itens'))return <ul className={'ficha-itens '+view} aria-label={listLabel} data-view={view}>{rows.map(r=>{
  const alvo=alvoDaLinha(r),extras=extrasDe?.(r)??[],estreito=!!window.matchMedia?.('(max-width:700px)').matches;
  const acoes=estreito&&!extras.length?[]:[{rotulo:'Abrir',icone:ExternalLink,acao:()=>onOpen(alvo)},...(estreito?[]:[{rotulo:'Abrir em nova aba',icone:ExternalLink,acao:()=>context.abrir(alvo)},{rotulo:'Abrir em outro grupo',icone:ExternalLink,acao:()=>context.aoLado(alvo)}]),...extras.map((a,i)=>i?a:{...a,separa:true})];
  return <LinhaDeInventario key={r.id} nome={r.title} raridade={raridadeVisivel({itemId:r.id})} classeAbrir="cd-card-main" semRotulo
   imagem={<span className="item-imagem">{r.image?<img src={r.image} alt="" loading="lazy"/>:<ImagemDoExemplar itemId={r.id}/>}</span>} acoes={acoes}
   selecao={marcacao?.pode(r)?{marcado:marcacao.marcado(r),onAlternar:()=>marcacao.alternar(r)}:undefined}
   onAbrir={e=>{if(!context.aoClicar(e,alvo))onOpen(alvo);}} eventos={{onAuxClick:e=>context.aoBotaoDoMeio(e,alvo),onMouseDown:e=>{if(e.button===1)e.preventDefault();},onContextMenu:e=>context.aoClicarDireito(e,alvo,extras.length?['-',...extras.map(a=>({label:a.rotulo,danger:a.perigo,onSelect:a.acao}))]:[])}}>
   {r.subtitle&&<p>{r.subtitle}</p>}{r.resumo&&<p>{r.resumo}</p>}
  </LinhaDeInventario>;})}</ul>;
 const narrativos=rows.every(r=>NARRATIVAS.has(r.category));
 return <ul className={'cd-cards '+view+(enxuto||narrativos?' enxuto':'')+(rows.every(r=>NARRATIVAS.has(r.category)||r.category==='character')?' uniforme':'')} aria-label={listLabel} data-view={view}>{rows.map(r=>{const extras=extrasDe?.(r)??[],itens:MenuItem[]=extras.length?['-',...extras.map(a=>({label:a.rotulo,danger:a.perigo,onSelect:a.acao}))]:[];const temImagem=!!(r.image||r.entry?.imagePath||r.entry?.imageDefinitionId);const alvo=alvoDaLinha(r),visual=NARRATIVAS.has(r.category),selo=visual&&mestre?seloDoRegistro(r.entry,r.category):undefined,morto=r.morto??(r.category==='npc'&&r.entry?.vitalStatus==='morto');
  // a linha complementar de cada categoria, do que foi entregue a quem vê (NPC: raça e ocupação; os demais: tipo ou ficha resumida)
  const dados=!visual?'':r.category!=='npc'?r.subtitle||r.legenda:r.entry?[r.entry.fields?.race,r.entry.fields?.occupation].map(v=>v?.trim()).filter(Boolean).join(' · '):r.subtitle;
  return <li key={r.id} onClickCapture={alternarPeloCartao(marcacao?.pode(r)?()=>marcacao.alternar(r):undefined)} className={[marcacao?.pode(r)?'cd-marcavel':'',marcacao?.pode(r)&&marcacao.marcado(r)?'selecionado':'',temImagem?'':'cd-sem-imagem',r.meu?'cd-meu':'',visual?'cd-visual':'',r.estado&&!visual?'cd-com-estado':''].filter(Boolean).join(' ')||undefined}>{marcacao?.pode(r)&&<input type="checkbox" className="cd-marcar sel-circulo" aria-label={`Selecionar ${r.title}`} checked={marcacao.marcado(r)} onChange={()=>marcacao.alternar(r)}/>}<button className="cd-card-main" onClick={e=>{if(!context.aoClicar(e,alvo))onOpen(alvo);}} onAuxClick={e=>context.aoBotaoDoMeio(e,alvo)} onMouseDown={e=>{if(e.button===1)e.preventDefault();}} onContextMenu={ev=>context.aoClicarDireito(ev,alvo,itens)}><ImagemLinha row={r} size={view==='grade'?240:48}/><span><NomeComAlcunha nome={r.title} alcunha={r.alcunha}/>{visual?<>{dados&&<>{" "}<small className="cd-dados">{dados}</small></>}{r.estado&&<>{" "}<span className="cd-condicao">{r.estado}</span></>}</>:<>{r.subtitle&&<>{" "}<small>{r.subtitle}</small></>}{(view==='grade'||r.resumoNaLista)&&r.resumo&&<>{" "}<small>{r.resumo}</small></>}{view==='grade'&&r.legenda&&!r.estado&&<> <em className="cd-card-legenda">{r.legenda}</em></>}</>}</span></button>{(selo||morto||ehFixo(r))&&<span className="cd-marcas">{selo&&<span className="cd-olho" role="img" aria-label={selo.texto} title={selo.texto}>{selo.visivel?<Eye size={16}/>:<EyeOff size={16}/>}</span>}{ehFixo(r)&&<span className="cd-fixado" role="img" aria-label="Fixado" title="Fixado"><Pin size={14}/></span>}{morto&&<span className="cd-morto" role="img" aria-label="Morto" title="Morto"><Skull size={15}/></span>}</span>}{r.estado&&!visual&&view==='grade'&&<p className="cd-card-operacional-detalhes">{r.subtitle}{r.resumo&&<> · {r.resumo}</>}</p>}{r.estado&&!visual&&<div className="cd-card-estado">{r.estado}</div>}<footer>{r.rodape&&<small title={r.rodape}>{r.rodape}</small>}<span className="cd-card-fim">{<MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={window.matchMedia?.('(max-width:700px)').matches&&!extras.length?[]:[{rotulo:'Abrir',icone:ExternalLink,acao:()=>onOpen(alvo)},...(window.matchMedia?.('(max-width:700px)').matches?[]:[{rotulo:'Abrir em nova aba',icone:ExternalLink,acao:()=>context.abrir(alvo)},{rotulo:'Abrir em outro grupo',icone:ExternalLink,acao:()=>context.aoLado(alvo)}]),...extras.map((a,i)=>i?a:{...a,separa:true})]}/>}</span></footer></li>;})}</ul>;
}

/** Filtro de poucas opções: botões em painel largo, um seletor compacto em painel estreito (padrão de todos os catálogos). */
export function FiltroSegmentado<T extends string>({ rotulo, rotuloDoSeletor, valor, opcoes, onEscolher }: { rotulo: string; rotuloDoSeletor?: string; valor: T; opcoes: [T, string][]; onEscolher: (v: T) => void }) {
  return <>
    <div className="cd-filters" role="group" aria-label={rotulo}>{opcoes.map(([id, nome]) => <button key={id} type="button" aria-pressed={valor === id} onClick={() => onEscolher(id)}>{nome}</button>)}</div>
    <label className="cd-filtro-compacto"><span className="sr-only">{rotulo}</span><select aria-label={rotuloDoSeletor ?? `Filtrar por ${rotulo.toLowerCase()}`} value={valor} onChange={e => onEscolher(e.target.value as T)}>{opcoes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
  </>;
}
/** Seletor pequeno com o rótulo ao lado (nunca ocupa uma linha inteira). */
export function FiltroCompacto<T extends string>({ rotulo, valor, opcoes, onEscolher }: { rotulo: string; valor: T; opcoes: [T, string][]; onEscolher: (v: T) => void }) {
  return <label className="cd-filtro-select"><span>{rotulo}</span><select aria-label={`Filtrar por ${rotulo.toLowerCase()}`} value={valor} onChange={e => onEscolher(e.target.value as T)}>{opcoes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>;
}
