import {OrigemAbaContext} from '../abrirEmAba';
import { deBlocos } from '../registros';
/** Catálogo de regras: lista/grade compartilhada; detalhes são páginas do workspace. */
import {useContext,useEffect,useMemo,useState} from 'react';
import {useAuth} from '../AuthContext';
import {useCampaigns} from '../CampaignsContext';
import {useModoJogador} from '../modoJogador';
import {Aviso} from '../Diario';
import {consultar,type Consulta,type Indice} from '../catalogue/nucleo/busca';
import {carregarIndice,indiceDisponivel} from '../catalogue/nucleo/registro';
import type {CategoriaDef} from '../catalogue/nucleo/tipos';
import {garantirSistemaDnd5e2014,sistemaDnd5e2014} from '../catalogue/sistemas/dnd5e-2014';
import {raridadeRotulo} from '../catalogue/srd-2014-items';
import {useVisibilidadeDeItens} from './dadosDaCampanha';
import {imagemDoItem,imagemDoMonstro} from '../ficha/imagensCatalogo';
import type {TabSpec} from '../workspace';
import {itemSpec} from './DetalheItem';
import {aplicarDaCampanha,useDefinicoes} from './definicoes';
import {CriarDefinicao,EditarDefinicaoDaLista} from './EditorDefinicao';
import {BotaoDistribuirItens} from '../itens/DistribuirItens';
import {BotaoReceitas} from '../itens/Receitas';
import {BotaoProcurarItem} from '../itens/ProcuraDeItens';
import {BotaoHistoricoDeMovimentacoes} from '../itens/HistoricoDeMovimentacoes';
import {indexar} from '../catalogue/nucleo/busca';
import {EsqueletoLista} from './Esqueleto';
import {useConhecimento} from './conhecimento';
import {regraSpec,monstroSpec,registroSpec} from './navegacao';
import {CabecalhoCategoria,FerramentasCategoria,CartoesCategoria} from './ComponentesCategoria';
import {useAcoesDoRegistro} from './acoesDoRegistro';
import {filtroDeConhecimento,passaNoConhecimento,type FiltroDeConhecimento} from './FiltroConhecimento';
import type {FiltroDeEscolha,FiltroPersonalizado} from '../ui/BarraDeFiltros';
import {lerVisaoSalva,gravarVisaoSalva} from '../ui/visaoSalva';
import {ExploradorDeRegistros,useRegistroAberto} from '../ui/ExploradorDeRegistros';
import {SECAO_DA_CATEGORIA,useFixados,useAcoesDeFixar} from './fixados';
import {useSecoesAbertas} from '../ui/secoesAbertas';
import {Pencil,Pin} from 'lucide-react';
import './compendio-categorias.css';
type Qualquer=CategoriaDef<unknown>;
/** Filtro que vira categoria automática na lateral de cada catálogo. */
const LATERAL:Record<string,string>={itens:'categoria',magias:'nivel',monstros:'tipo'};
const PAGINA=60;garantirSistemaDnd5e2014();const categorias=sistemaDnd5e2014.categorias as unknown as Qualquer[];
type Preference={cat:string;query:string;filters:Record<string,string|boolean>;order:string;view:'lista'|'grade';limit:number;saber?:FiltroDeConhecimento};
const sessions=new WeakMap<object,Map<string,Preference>>();
export function CompendioCatalogo({onOpenContent,categoriaInicial='itens',onVoltar}:{onOpenContent:(s:TabSpec)=>void;categoriaInicial?:string;onVoltar?:()=>void}){
 const {user,client}=useAuth(),{active}=useCampaigns(),knowledge=useConhecimento(),previa=useModoJogador().ativa;
 const origin=useContext(OrigemAbaContext);
 const cache=useMemo(()=>{if(!client)return new Map<string,Preference>();let c=sessions.get(client);if(!c){c=new Map();sessions.set(client,c);}return c;},[client]);const key=`${user?.id}:${active?.campaign.id}:${origin}:${categoriaInicial}`,pref=cache.get(key);
 const [catId,setCatId]=useState(pref?.cat??categoriaInicial),[query,setQuery]=useState(pref?.query??''),[filters,setFilters]=useState<Record<string,string|boolean>>(pref?.filters??{}),[order,setOrder]=useState(pref?.order??''),[view,setViewTela]=useState<'lista'|'grade'>(pref?.view??lerVisaoSalva('catalogo-'+categoriaInicial,'lista')),[limit,setLimit]=useState(pref?.limit??PAGINA),[retry,setRetry]=useState(0);
 const setView=(v:'lista'|'grade')=>{setViewTela(v);gravarVisaoSalva('catalogo-'+categoriaInicial,v);};
 const cat=categorias.find(c=>c.id===catId)??categorias[0];
 // itens, magias e criaturas abrem no próprio painel (com a lateral), como os personagens; as demais categorias abrem em outra aba
 const [aberto,abrirNoPainel]=useRegistroAberto('catalogo-'+cat.id),abrirConsulta=LATERAL[cat.id]?(s:TabSpec)=>abrirNoPainel(s):onOpenContent;
 const [loaded,setLoaded]=useState<{cat:Qualquer;index?:Indice<unknown>;error?:string}>(()=>({cat,index:indiceDisponivel(cat)}));
 useEffect(()=>{let alive=true;void carregarIndice(cat).then(index=>{if(alive)setLoaded({cat,index});},()=>{if(alive)setLoaded({cat,error:'Não foi possível carregar '+cat.rotulo.toLocaleLowerCase()+'. Tente novamente.'});});return()=>{alive=false;};},[cat,retry]);
 const {acoesDe,janelas,falha}=useAcoesDoRegistro(onOpenContent);
 const [saber,setSaber]=useState<FiltroDeConhecimento>(pref?.saber??'todos');
 useEffect(()=>{cache.set(key,{cat:catId,query,filters,order,view,limit,saber});},[key,catId,query,filters,order,view,limit,saber]);
 const padrao=loaded.cat===cat?loaded.index:indiceDisponivel(cat),error=loaded.cat===cat?loaded.error:undefined;
 const visibilidade=useVisibilidadeDeItens();
 const [editando,setEditando]=useState<string>(),definicoes=useDefinicoes(),tipo=cat.id==='itens'?'item' as const:cat.id==='monstros'?'monster' as const:undefined;
 const index=useMemo(()=>padrao&&tipo&&definicoes.lista.some(d=>d.kind===tipo)?indexar(cat,aplicarDaCampanha(tipo,padrao.itens as {id:string}[],definicoes.lista)):padrao,[padrao,tipo,definicoes.lista]);
 const results=useMemo(()=>index?consultar(index,{texto:query,filtros:filters,ordenar:order||undefined} as Consulta).filter(x=>cat.id==='monstros'?active?.role==='mestre':cat.id!=='itens'||visibilidade.podeVer(cat.idDe(x))):[],[index,query,filters,order,cat,knowledge.items,active?.role,visibilidade]);
 const rowsBase=results.map(item=>{const id=cat.idDe(item),title=cat.nomeDe(item);const entry=cat.id==='monstros'?knowledge.items.find(e=>e.category==='monster'&&e.systemId==='dnd5e-2014'&&e.definitionId===id):undefined;return {id,title:entry?.title??title,entry,subtitle:cat.subtituloDe(item),resumo:cat.id==='monstros'?undefined:cat.resumoDe?.(item),resumoNaLista:cat.id==='itens',legenda:cat.id==='monstros'?cat.subtituloDe(item):undefined,category:cat.id,body:cat.corpoDe?.(item)??'',image:cat.id==='itens'?imagemDoItem(id):cat.id==='monstros'?imagemDoMonstro(id):null,spec:entry?registroSpec(entry.id,entry.title):cat.id==='itens'?itemSpec(id,title):cat.id==='magias'?{kind:'magia' as const,ref:id,title}:cat.id==='monstros'?regraSpec('bestiario',id,title):regraSpec(cat.id,id,title),ficha:cat.id==='monstros'&&active?.role==='mestre'&&!previa?monstroSpec(id,title):undefined};});
 const customs=cat.id==='monstros'&&active?.role==='mestre'&&index&&!Object.values(filters).some(Boolean)?knowledge.items.filter(e=>e.category==='monster'&&e.systemId==='dnd5e-2014'&&!index.itens.some(x=>cat.idDe(x)===e.definitionId)&&[e.title,deBlocos(e.description??[])].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(e=>({id:e.id,title:e.title,subtitle:'Registro personalizado',category:'monster',body:deBlocos(e.description??[]),entry:e,spec:registroSpec(e.id,e.title)})):[];
 // itens têm só dois estados (conhecido ou desconhecido); as criaturas seguem os registros da campanha
 const filtraItens=cat.id==='itens'&&visibilidade.banco&&visibilidade.mestre;
 const filtraSaber=filtraItens||(cat.id==='monstros'&&!previa&&active?.role==='mestre');
 const allRows=[...rowsBase,...customs].filter(r=>!filtraSaber||(filtraItens?saber==='todos'||visibilidade.conhecido(r.id)===(saber==='conhecidos'):passaNoConhecimento(saber,r.entry)));
 const rows=allRows.slice(0,limit);const total=allRows.length;
 const pesquisar=(q:string)=>{setQuery(q);setLimit(PAGINA);};
 const escolhida=String(filters.categoria??''),serve=(f:{categorias?:readonly string[]},c=escolhida)=>!c||!f.categorias||f.categorias.includes(c);
 /** Trocar a categoria apaga os filtros que deixam de fazer sentido: nenhum fica escondido e ativo. */
 const filtrar=(id:string,valor:string|boolean)=>{setFilters(v=>{const novo={...v,[id]:valor};if(id==='categoria')for(const f of cat.filtros)if(!serve(f,String(valor)))delete novo[f.id];return novo;});setLimit(PAGINA);};
 const visiveis=cat.filtros.filter(f=>serve(f)),especificos=escolhida?[]:visiveis.filter(f=>f.categorias);
 const secaoDe=(f:(typeof cat.filtros)[number])=>especificos.includes(f)?'Por tipo de item':undefined;
 const filtrosDaBarra:FiltroDeEscolha[]=[...(filtraSaber?[filtroDeConhecimento(saber,v=>{setSaber(v);setLimit(PAGINA);})]:[]),...visiveis.flatMap(f=>f.tipo==='selecao'?[{id:f.id,rotulo:f.rotulo,valor:String(filters[f.id]??''),padrao:'',aoMudar:(v:string)=>filtrar(f.id,v),opcoes:[['','Todos'],...f.opcoes.map(o=>[o.valor,o.rotulo] as [string,string])] as [string,string][],secao:secaoDe(f)}]:[])];
 const extrasDaBarra:FiltroPersonalizado[]=visiveis.flatMap(f=>f.tipo==='numero'?[{id:f.id,rotulo:f.rotulo,texto:filters[f.id]!==undefined&&filters[f.id]!==''?String(filters[f.id]):undefined,secao:secaoDe(f),limpar:()=>filtrar(f.id,''),controle:<input type="number" inputMode="decimal" min={0} step="any" aria-label={f.rotulo} value={String(filters[f.id]??'')} onChange={e=>filtrar(f.id,e.target.value)}/>}]:f.tipo==='booleano'?[{id:f.id,rotulo:f.rotulo,texto:filters[f.id]?'sim':undefined,secao:secaoDe(f),rotuloNoControle:true,limpar:()=>filtrar(f.id,false),controle:<label className="check"><input type="checkbox" aria-label={f.rotulo} checked={!!filters[f.id]} onChange={e=>filtrar(f.id,e.target.checked)}/> {f.rotulo}</label>}]:[]);
 // lateral: fixados e categorias automáticas (Itens, Magias e Bestiário); as categorias só filtram a página e não listam registros
 const chaveLat=LATERAL[cat.id],defLat=chaveLat?cat.filtros.find(f=>f.id===chaveLat&&f.tipo==='selecao'):undefined,secaoFix=SECAO_DA_CATEGORIA[cat.id];
 const fx=useFixados(secaoFix),secoes=useSecoesAbertas('catalogo:'+cat.id),acoesDeFixar=useAcoesDeFixar();
 const permitidos=useMemo(()=>index?index.itens.filter(x=>cat.id==='monstros'?active?.role==='mestre':cat.id!=='itens'||visibilidade.podeVer(cat.idDe(x))):[],[index,cat,active?.role,visibilidade]);
 const contagens=useMemo(()=>{const m=new Map<string,number>();if(defLat&&defLat.tipo==='selecao')for(const x of permitidos){const v=defLat.extrair(x as never);for(const k of v==null?[]:Array.isArray(v)?v:[v as string])m.set(k,(m.get(k)??0)+1);}return m;},[defLat,permitidos]);
 const specDe=(id:string,title:string):TabSpec=>cat.id==='itens'?itemSpec(id,title):cat.id==='magias'?{kind:'magia' as const,ref:id,title}:cat.id==='monstros'?regraSpec('bestiario',id,title):regraSpec(cat.id,id,title);
 const fixos=useMemo(()=>fx.ids.flatMap(id=>{const x=permitidos.find(p=>cat.idDe(p)===id);return x?[{id,nome:cat.nomeDe(x),spec:specDe(id,cat.nomeDe(x))}]:[];}),[fx.ids,permitidos,cat]);   // eslint-disable-line react-hooks/exhaustive-deps
 const LIMITE_LATERAL=150;
 const itensDaCategoria=(valor:string)=>{
  if(!defLat||defLat.tipo!=='selecao')return [];
  const lista=permitidos.filter(x=>{const v=defLat.extrair(x as never);return (v==null?[]:Array.isArray(v)?v:[v as string]).includes(valor);}).sort((a,b)=>cat.nomeDe(a).localeCompare(cat.nomeDe(b),'pt-BR')).slice(0,LIMITE_LATERAL);
  return lista.map(x=>({id:cat.idDe(x),nome:cat.nomeDe(x),spec:specDe(cat.idDe(x),cat.nomeDe(x))}));
 };
 const categoriaAtual=chaveLat?String(filters[chaveLat]??''):'';
 const pagina=<div className="content cd-page compendio cat"><CabecalhoCategoria title={cat.id==='monstros'?'Bestiário':cat.rotulo} onBack={onVoltar??(()=>onOpenContent({kind:'secao',ref:'compendio'}))} actions={tipo&&active?.role==='mestre'&&!definicoes.indisponivel&&knowledge.api?.saveDefinition?<>{tipo==='item'&&<><BotaoHistoricoDeMovimentacoes/><BotaoDistribuirItens/><BotaoReceitas/><BotaoProcurarItem/></>}<CriarDefinicao kind={tipo} onOpenContent={onOpenContent}/></>:undefined}/>
 {categoriaInicial==='classes'&&<div className="cd-filters" role="group" aria-label="Categorias de classe">{['classes','subclasses'].map(id=><button type="button" key={id} aria-pressed={catId===id} onClick={()=>{setCatId(id);setQuery('');setFilters({});setOrder('');setLimit(PAGINA);}}>{id==='classes'?'Classes':'Subclasses'}</button>)}</div>}
 <FerramentasCategoria searchLabel="Pesquisar no Compêndio" placeholder={`Pesquisar em ${(cat.id==='monstros'?'Bestiário':cat.rotulo).toLowerCase()}…`} query={query} onQuery={pesquisar} view={view} onView={setView} order={order} onOrder={setOrder} filtros={filtrosDaBarra} personalizados={extrasDaBarra} sortOptions={[{value:'',label:query?'Relevância':'Padrão'},...cat.ordenacoes.map(x=>({value:x.id,label:x.rotulo}))]}/>
 {!index&&!error&&<EsqueletoLista rotulo={cat.rotulo} visao={view}/>} {error&&<Aviso erro t={error} onRetry={()=>setRetry(v=>v+1)}/>}
 {index&&<><p role="status" className="muted">{total} {total===1?'resultado':'resultados'}{total>limit?` (mostrando ${limit})`:''}</p>{!total&&<p data-testid="compendio-vazio" className="muted">Nada encontrado. Tente outro termo ou limpe os filtros.</p>}<CartoesCategoria extrasDe={r=>[...(cat.id==='monstros'?acoesDe({titulo:r.title,entry:r.entry,criatura:r.entry?undefined:r.id}):[]),...(cat.id==='itens'&&active?.role==='mestre'&&!previa&&knowledge.api?.saveDefinition?[{rotulo:'Editar nesta campanha',icone:Pencil,acao:()=>setEditando(r.id)}]:[]),...acoesDeFixar({id:r.id,category:r.category as never})]} rows={rows} view={view} onOpen={abrirConsulta} onFicha={onOpenContent} listLabel="Resultados do Compêndio"/>{total>limit&&<button type="button" className="btn-secondary" onClick={()=>setLimit(v=>v+PAGINA)}>Mostrar mais</button>}</>}
 {cat.id==='talentos'&&<p className="muted cat-nota">Esta consulta não é um catálogo completo de talentos de suplementos.</p>}
 {falha&&<p role="alert" className="notice err">{falha}</p>}{janelas}{editando&&<EditarDefinicaoDaLista kind="item" id={editando} linhas={definicoes.lista} onFechar={()=>setEditando(undefined)} onOpenContent={onOpenContent}/>}</div>;
 if(!defLat||defLat.tipo!=='selecao')return pagina;
 const rotulos:Record<string,string>={itens:'Todos os itens',magias:'Todas as magias',monstros:'Todas as criaturas'};
 return <ExploradorDeRegistros rotuloLista={rotulos[cat.id]} listaAtiva={!categoriaAtual&&!aberto} aoLista={()=>{abrirNoPainel(undefined);filtrar(chaveLat!,'');}} id={'catalogo-'+cat.id} titulo={cat.id==='monstros'?'Bestiário':cat.rotulo} aberto={aberto} abrir={abrirNoPainel} onOpenContent={onOpenContent} busca={query} onBusca={pesquisar} rotuloBusca={`Buscar em ${cat.rotulo.toLowerCase()}`}
  grupos={[...(fixos.length?[{titulo:'Fixados',itens:fixos,ordenar:{mover:fx.mover,reordenar:fx.reordenar},pasta:{icone:Pin,aberta:secoes.aberta('fixados',true),aoAlternar:()=>secoes.alternar('fixados',true)}}]:[]),
   {titulo:'Categorias',itens:[],pastas:defLat.opcoes.filter(o=>(contagens.get(o.valor)??0)>0).map(o=>{
    // pasta de navegação: a seta abre os registros da categoria (só então são montados; recolhida não renderiza nenhum), o nome filtra a página
    const aberta=secoes.aberta('cat:'+o.valor),registros=aberta?itensDaCategoria(o.valor):[];
    return {id:o.valor,nome:o.rotulo,quantidade:contagens.get(o.valor)??0,aberta,atual:categoriaAtual===o.valor&&!aberto,itens:registros,prefixoDoItem:'Em '+o.rotulo,vazio:'Nenhum registro.',aoAlternar:()=>secoes.alternar('cat:'+o.valor),aoEscolher:()=>{abrirNoPainel(undefined);filtrar(chaveLat!,o.valor);}};})}]}>{pagina}</ExploradorDeRegistros>;
}
export { DetalheRegra as Detalhe } from "./DetalheRegra";
export { raridadeRotulo };
