import { LinhaDeInventario } from '../itens/CartaoDoExemplar';
import {detalheDeNpc} from './camposDePessoa';
import {BarraDeFiltros,type FiltroDeEscolha,type FiltroPersonalizado} from '../ui/BarraDeFiltros';
import { ImagemDoExemplar } from '../itens/ImagemDoExemplar';
import { raridadeVisivel } from '../itens/exemplar';
import {iconeDoLocal} from './campos';
import {iconeDeItem,iconeDeMagia,iconeDeCriatura,iconeDeRegra} from '../ui/iconesDeEntidade';
import {alternarPeloCartao} from '../ui/SelecaoMultipla';
import {ExternalLink,Store,Users,Map as MapIcon,Flag,ScrollText,Backpack,CircleHelp,Skull,Pin,Sparkles,Mail,StickyNote,NotebookText,BookOpen,Home,type LucideIcon} from 'lucide-react';
import {NomeComAlcunha} from '../ui/NomeComAlcunha';
import {useState,type ReactNode} from 'react';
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
/** Barra de pesquisa e filtros das categorias: um único componente (BarraDeFiltros) para todas as abas. */
export function FerramentasCategoria({query,onQuery,view,onView,order,onOrder,sortOptions,searchLabel="Pesquisar nesta categoria",placeholder="Pesquisar nesta categoria…",filtros,personalizados,selecao,barraDeSelecao}:{placeholder?:string;query:string;onQuery:(q:string)=>void;view:'lista'|'grade';onView:(v:'lista'|'grade')=>void;order:string;onOrder:(v:string)=>void;sortOptions?:{value:string;label:string}[];searchLabel?:string;filtros?:FiltroDeEscolha[];personalizados?:FiltroPersonalizado[];selecao?:ReactNode;barraDeSelecao?:ReactNode}){
 return <BarraDeFiltros busca={query} aoBuscar={onQuery} rotuloBusca={searchLabel} placeholder={placeholder} ordem={order} aoOrdenar={onOrder} opcoesDeOrdem={sortOptions} visao={view} aoVisao={onView} filtros={filtros} personalizados={personalizados} selecao={selecao} barraDeSelecao={barraDeSelecao}/>;
}
const ICONE_SEM_IMAGEM:Record<string,LucideIcon>={location:MapIcon,organization:Flag,discovery:ScrollText,item:Backpack,itens:Backpack,monster:Skull,monstros:Skull,magias:Sparkles};
/** Ícone de uma linha sem imagem, pela categoria e pelo que a própria lista já informa dela. */
/** Um ícone por tipo de documento: nada de ícone de item ou de classe nos cartões de Documentos. */
const ICONE_DOCUMENTO:Record<string,LucideIcon>={Carta:Mail,Mapa:MapIcon,Livro:BookOpen,Bilhete:StickyNote,'Diário':NotebookText,Documento:ScrollText};
function iconeDaLinha(row:LinhaCompendio):LucideIcon|undefined{
 if((row.category==='discovery'||row.category==='item')&&row.filter&&ICONE_DOCUMENTO[row.filter])return ICONE_DOCUMENTO[row.filter];
 if(row.category==='discovery')return row.filter==='Itens'?iconeDeItem(row.title,row.subtitle):ScrollText;
 if(row.category==='item'||row.category==='itens')return iconeDeItem(row.title,row.subtitle);
 if(row.category==='magias')return iconeDeMagia(row.subtitle);
 if(row.category==='monster'||row.category==='monstros')return iconeDeCriatura(row.subtitle||row.legenda);
 return iconeDeRegra(row.category) ?? ICONE_SEM_IMAGEM[row.category];
}
export {MenuDeOrdem} from '../ui/MenuDeOrdem';
export function ImagemLinha({row,size=160}:{row:LinhaCompendio;size?:number}){const capas=useCapaPadrao();const e=row.entry;
 if(e&&(e.category==='discovery'||e.category==='item')){const capa=capas.resolver({...e,tipo:tipoDaDescoberta(e)});
  if(capa&&'arquivo' in capa)return <ImagemConhecida path={capa.arquivo} framing={capa.framing} tamanho={size}/>;
  const proprio=e.category==='item'&&!e.coverType&&e.imageDefinitionId?imagemDoItem(e.imageDefinitionId):null;
  const url=row.image??proprio??(capa?'item' in capa?capa.item:capa.padrao:null);
  return <RetratoQuadrado src={url} icone={url?undefined:iconeDaLinha(row)} tipo="avulso" tamanho={size}/>;}
 if(e?.imagePath)return <ImagemConhecida path={e.imagePath} framing={e.framing} tamanho={size}/>;const image=row.image??(e?.imageDefinitionId&&e.category==='monster'?imagemDoMonstro(e.imageDefinitionId):null);return <RetratoQuadrado src={image} icone={row.category==='location'?iconeDoLocal(e?.fields?.type):e&&!e.revealed&&!image&&row.category!=='npc'?CircleHelp:iconeDaLinha(row)} tipo={row.category==='monster'?'monstro':row.category==='npc'||row.category==='character'?'personagem':'avulso'} tamanho={size}/>;}
/** Categorias com o cartão narrativo: identidade sobre a imagem e o olho do mestre. */
const SELOS={comerciante:{rotulo:'Comerciante',icone:<Store size={14} aria-hidden="true"/>},companheiro:{rotulo:'Companheiro',icone:<Users size={14} aria-hidden="true"/>},inicio:{rotulo:'Em destaque no Início',icone:<Home size={14} aria-hidden="true"/>}};
const NARRATIVAS=new Set(['npc','organization','location','discovery','item','monster','monstros']);
export function CartoesCategoria({rows,view,onOpen,listLabel="Resultados da categoria",extrasDe,marcacao,enxuto=false,padraoPersonagem:padraoDePessoa=false,avatarQuadrado:quadradoPedido=false,padraoLocal=false}:{/** Personagens: NPC e aventureiro usam o MESMO cartão (nome sobre a imagem; detalhes e PV embaixo). */padraoPersonagem?:boolean;/** Locais: a mesma linha, mas com o ícone quadrado (só pessoas têm avatar redondo). */avatarQuadrado?:boolean;/** Página Locais: mesma linha e mesma faixa de texto, com a foto retangular 16:9 na grade. */padraoLocal?:boolean;/** Retrato genérico pequeno na grade e lista que aproveita a largura. */enxuto?:boolean;rows:LinhaCompendio[];view:'grade'|'lista';onOpen:(s:TabSpec)=>void;/** Sem efeito: a ficha abre pelo próprio clique. */onFicha?:(s:TabSpec)=>void;listLabel?:string;
 /** Ações próprias da linha: entram no menu de reticências e no menu do botão direito. */extrasDe?:(r:LinhaCompendio)=>AcaoDeMenu[];
 /** Seleção múltipla; devolve se a linha pode ser marcada. */marcacao?:{pode:(r:LinhaCompendio)=>boolean;marcado:(r:LinhaCompendio)=>boolean;alternar:(r:LinhaCompendio)=>void}}){
 const padraoPersonagem=padraoDePessoa||padraoLocal,avatarQuadrado=quadradoPedido||padraoLocal,ehFixo=useEhFixado(),context=useAbrirEmAba(),previa=useModoJogador().ativa,mestre=useCampaigns().active?.role==='mestre'&&!previa;
 if(rows.length&&rows.every(r=>r.category==='itens'))return <ul className={'ficha-itens catalogo-itens '+view} aria-label={listLabel} data-view={view}>{rows.map(r=>{
  const alvo=alvoDaLinha(r),extras=extrasDe?.(r)??[],estreito=!!window.matchMedia?.('(max-width:700px)').matches;
  const acoes=estreito&&!extras.length?[]:[{rotulo:'Abrir',icone:ExternalLink,acao:()=>onOpen(alvo)},...(estreito?[]:[{rotulo:'Abrir em nova guia',icone:ExternalLink,acao:()=>context.abrir(alvo)},{rotulo:'Abrir no painel lateral',icone:ExternalLink,acao:()=>context.aoLado(alvo)}]),...extras.map((a,i)=>i?a:{...a,separa:true})];
  return <LinhaDeInventario key={r.id} nome={r.title} raridade={raridadeVisivel({itemId:r.id})} classeAbrir="cd-card-main" semRotulo
   imagem={<ImagemDoItem src={r.image} itemId={r.id}/>} acoes={acoes}
   selecao={marcacao?.pode(r)?{marcado:marcacao.marcado(r),onAlternar:()=>marcacao.alternar(r)}:undefined}
   onAbrir={e=>{if(!context.aoClicar(e,alvo))onOpen(alvo);}} eventos={{onAuxClick:e=>context.aoBotaoDoMeio(e,alvo),onMouseDown:e=>{if(e.button===1)e.preventDefault();},onContextMenu:e=>context.aoClicarDireito(e,alvo,extras.length?['-',...extras.map(a=>({label:a.rotulo,danger:a.perigo,onSelect:a.acao}))]:[])}}>
   {r.subtitle&&<p>{r.subtitle}</p>}{r.resumo&&<p>{r.resumo}</p>}
  </LinhaDeInventario>;})}</ul>;
 const narrativos=rows.every(r=>NARRATIVAS.has(r.category));
 return <ul className={'cd-cards '+view+(enxuto||narrativos?' enxuto':'')+(rows.every(r=>NARRATIVAS.has(r.category)||r.category==='character')?' uniforme':'')+(rows.length&&rows.every(r=>r.category==='discovery'||r.category==='item')?' cd-documentos':'')+(padraoPersonagem?' cd-pessoas':'')+(avatarQuadrado?' cd-avatar-quadrado':'')+(padraoLocal?' cd-locais':'')+(view==='lista'&&rows.length>0&&rows.every(r=>r.category==='npc'||r.category==='character')?' cd-avatar-redondo':'')} aria-label={listLabel} data-view={view}>{rows.map(r=>{const extras=extrasDe?.(r)??[],itens:MenuItem[]=extras.length?['-',...extras.map(a=>({label:a.rotulo,danger:a.perigo,onSelect:a.acao}))]:[];const temImagem=!!(r.image||r.entry?.imagePath||r.entry?.imageDefinitionId);const alvo=alvoDaLinha(r),visual=NARRATIVAS.has(r.category)&&!padraoPersonagem,selo=(visual||r.seloManual||padraoPersonagem)&&mestre?(r.entry?seloDoRegistro(r.entry,r.category):r.category==='monster'?{visivel:false,texto:'Oculto dos jogadores'}:r.seloManual):undefined,morto=r.morto??(r.category==='npc'&&r.entry?.vitalStatus==='morto');
  // a linha complementar de cada categoria, do que foi entregue a quem vê (NPC: raça e ocupação; os demais: tipo ou ficha resumida)
  const subNpc=padraoPersonagem&&r.category==='npc'&&!r.subtitle&&r.entry?detalheDeNpc(r.entry.fields):r.subtitle;
  const dados=!visual?'':r.category!=='npc'?r.subtitle||r.legenda:r.entry?[r.entry.fields?.race,r.entry.fields?.occupation].map(v=>v?.trim()).filter(Boolean).join(' · '):r.subtitle;
  return <li key={r.id} onClickCapture={alternarPeloCartao(marcacao?.pode(r)?()=>marcacao.alternar(r):undefined)} className={[marcacao?.pode(r)?'cd-marcavel':'',marcacao?.pode(r)&&marcacao.marcado(r)?'selecionado':'',temImagem?'':'cd-sem-imagem',r.meu?'cd-meu':'',visual?'cd-visual':'',r.estado&&!visual&&!padraoPersonagem?'cd-com-estado':'',selo&&!selo.visivel?'cd-apagado':''].filter(Boolean).join(' ')||undefined}>{marcacao?.pode(r)&&<input type="checkbox" className="cd-marcar sel-circulo" aria-label={`Selecionar ${r.title}`} checked={marcacao.marcado(r)} onChange={()=>marcacao.alternar(r)}/>}<button type="button" className="cd-card-main" onClick={e=>{if(!context.aoClicar(e,alvo))onOpen(alvo);}} onAuxClick={e=>context.aoBotaoDoMeio(e,alvo)} onMouseDown={e=>{if(e.button===1)e.preventDefault();}} onContextMenu={ev=>context.aoClicarDireito(ev,alvo,itens)}><ImagemLinha row={r} size={view==='grade'?240:48}/><span>{padraoPersonagem&&!visual?<><span className="cd-pessoa-nome"><strong>{r.title}</strong>{ehFixo(r)&&<span className="cd-selo cd-selo-neutro" role="img" aria-label="Fixado" title="Fixado"><Pin size={14} aria-hidden="true"/></span>}{morto&&<span className="cd-selo cd-selo-morto" role="img" aria-label="Morto" title="Morto"><Skull size={14} aria-hidden="true"/></span>}{r.selos?.map(k=><span key={k} className="cd-selo" role="img" aria-label={SELOS[k].rotulo} title={SELOS[k].rotulo}>{SELOS[k].icone}</span>)}{r.estado&&<span className="cd-pessoa-estado">{r.estado}</span>}</span>{" "}{r.linhasDoCartao?.length&&view==='grade'?<span className="cd-pessoa-linhas">{r.linhasDoCartao.map((l,i)=><small key={i} className={'cd-pessoa-linha'+(i===r.linhaQuebravel?' cd-linha-quebra':'')} title={l}>{l}</small>)}</span>:<span className="cd-pessoa-l2"><small className="cd-pessoa-detalhe" title={(r.linhasDoCartao??[r.alcunha,subNpc,r.rodape]).filter(Boolean).join(' · ')}>{(r.linhasDoCartao??[r.alcunha,subNpc,r.rodape]).filter(Boolean).join(' · ')||'\u00a0'}</small></span>}</>:<><NomeComAlcunha nome={r.title} alcunha={r.alcunha}/>{visual?<>{dados&&<>{" "}<small className="cd-dados">{dados}</small></>}{r.estado&&<>{" "}<span className="cd-condicao">{r.estado}</span></>}</>:<>{subNpc&&<>{" "}<small>{subNpc}</small></>}{(view==='grade'||r.resumoNaLista)&&r.resumo&&<>{" "}<small>{r.resumo}</small></>}{view==='grade'&&r.legenda&&!r.estado&&<> <em className="cd-card-legenda">{r.legenda}</em></>}</>}</>}</span></button>{(morto||ehFixo(r)||r.selos?.includes('inicio'))&&!(padraoPersonagem&&!visual)&&<span className="cd-marcas">{r.selos?.includes('inicio')&&<span className="cd-fixado" role="img" aria-label="Em destaque no Início" title="Em destaque no Início"><Home size={14}/></span>}{ehFixo(r)&&<span className="cd-fixado" role="img" aria-label="Fixado" title="Fixado"><Pin size={14}/></span>}{morto&&<span className="cd-morto" role="img" aria-label="Morto" title="Morto"><Skull size={15}/></span>}</span>}{r.estado&&!padraoPersonagem&&!visual&&<div className="cd-card-estado">{r.estado}</div>}<footer>{r.rodape&&!(padraoPersonagem&&!visual)&&<small title={r.rodape}>{r.rodape}</small>}<span className="cd-card-fim">{<MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={window.matchMedia?.('(max-width:700px)').matches&&!extras.length?[]:[{rotulo:'Abrir',icone:ExternalLink,acao:()=>onOpen(alvo)},...(window.matchMedia?.('(max-width:700px)').matches?[]:[{rotulo:'Abrir em nova guia',icone:ExternalLink,acao:()=>context.abrir(alvo)},{rotulo:'Abrir no painel lateral',icone:ExternalLink,acao:()=>context.aoLado(alvo)}]),...extras.map((a,i)=>i?a:{...a,separa:true})]}/>}</span></footer></li>;})}</ul>;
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

/** Imagem própria do item; se faltar ou não carregar, o ícone padrão da categoria (nunca o ícone de imagem quebrada). */
function ImagemDoItem({src,itemId}:{src?:string|null;itemId:string}){
  const [falhou,setFalhou]=useState<string|null>(null);
  return <span className="item-imagem">{src&&falhou!==src?<img src={src} alt="" loading="lazy" onError={()=>setFalhou(src)}/>:<ImagemDoExemplar itemId={itemId}/>}</span>;
}
