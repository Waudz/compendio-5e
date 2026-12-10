import {useEffect,useMemo,useState} from 'react';
import {useCampaigns} from '../CampaignsContext';
import {sistemaDnd5e2014} from '../catalogue/sistemas/dnd5e-2014';
import {carregarIndice} from '../catalogue/nucleo/registro';
import type {CategoriaDef} from '../catalogue/nucleo/tipos';
import {useVisibilidadeDeItens} from './dadosDaCampanha';
import {aplicarDaCampanha,useDefinicoes} from './definicoes';
import {NomeComAlcunha} from '../ui/NomeComAlcunha';
import {pesquisarLinhas,useLinhasCampanha,type LinhaCompendio,nomesCategoria} from './consulta';
import {regraSpec} from './navegacao';
import type {TabSpec} from '../workspace';
import {useAbrirEmAba} from '../abrirEmAba';
import {useAbrirConsulta} from './ConsultaCarta';
import {ImagemLinha} from './ComponentesCategoria';
import {RetratoQuadrado} from '../RetratoCombate';
import {iconeDeItem,iconeDeMagia} from '../ui/iconesDeEntidade';
import {normalizar} from '../catalogue/nucleo/busca';
import {BookOpen,Map,Sparkles,Swords,Users,type LucideIcon} from 'lucide-react';
type Loaded={cat:CategoriaDef<unknown>;items:readonly unknown[]}[];
const POR_CATEGORIA:Record<string,LucideIcon>={racas:Users,classes:Swords,subclasses:Swords,origens:Map,talentos:Sparkles,regras:BookOpen};
function figura(row:LinhaCompendio&{catId?:string}){
 if(!row.catId)return <ImagemLinha row={row} size={36}/>;
 const icone=row.catId==='itens'?iconeDeItem(row.title,row.subtitle):row.catId==='magias'?iconeDeMagia(row.subtitle):POR_CATEGORIA[row.catId]??BookOpen;
 return <RetratoQuadrado icone={icone} tamanho={36}/>;
}
export function PesquisaGlobal({query,onQuery,onOpenContent}:{query:string;onQuery:(v:string)=>void;onOpenContent:(s:TabSpec)=>void}){
 const campaign=useLinhasCampanha(!!query.trim()),{active}=useCampaigns(),context=useAbrirEmAba(),consultar=useAbrirConsulta(onOpenContent);const [loaded,setLoaded]=useState<Loaded>([]),[error,setError]=useState(false);
 useEffect(()=>{let alive=true;if(!query.trim()||loaded.length)return;setError(false);void Promise.all((sistemaDnd5e2014.categorias as unknown as CategoriaDef<unknown>[]).filter(c=>c.id!=='monstros').map(async cat=>({cat,items:(await carregarIndice(cat)).itens}))).then(v=>{if(alive)setLoaded(v);},()=>{if(alive)setError(true);});return()=>{alive=false;};},[query]);
 const definicoes=useDefinicoes(),itens=useVisibilidadeDeItens();
 const rules=useMemo(()=>loaded.flatMap(({cat,items})=>(cat.id==='itens'?aplicarDaCampanha('item',items as {id:string}[],definicoes.lista) as unknown[]:items).filter(x=>cat.id!=='itens'||itens.podeVer(cat.idDe(x))).map(x=>({id:cat.id+'-'+cat.idDe(x),title:cat.nomeDe(x),subtitle:cat.subtituloDe(x),category:cat.rotulo,catId:cat.id,body:[cat.corpoDe?.(x),...(cat.nomesAlternativos?.(x)??[])].filter(Boolean).join(' '),spec:cat.id==='magias'?{kind:'magia' as const,ref:cat.idDe(x),title:cat.nomeDe(x)}:cat.id==='itens'?{kind:'item' as const,ref:cat.idDe(x),title:cat.nomeDe(x)}:regraSpec(cat.id,cat.idDe(x),cat.nomeDe(x))}))),[loaded,campaign.items,active?.role,definicoes.lista]);
 const termos=normalizar(query).split(/\s+/).filter(Boolean);
 // quem tem o termo no nome vem antes de quem só o menciona no texto; nada é descartado
 const noNome=(titulo:string)=>termos.every(x=>normalizar(titulo).includes(x))?0:1;
 const results=query.trim()?[
  ...pesquisarLinhas(campaign.rows,query).map(row=>({row,area:'Campanha',category:nomesCategoria[row.category]})),
  ...pesquisarLinhas(rules as LinhaCompendio[],query).map(row=>({row,area:'Regras',category:row.category})),
 ].sort((a,b)=>noNome(a.row.title)-noNome(b.row.title)):[];
 const grouped=new globalThis.Map<string,typeof results>();for(const r of results){const key=r.area+' · '+r.category;grouped.set(key,[...(grouped.get(key)??[]),r]);}
 const [limit,setLimit]=useState(60);useEffect(()=>setLimit(60),[query]);let count=0;
 return <section className="cd-global-search" aria-label="Pesquisa global"><label className="cd-search"><span className="sr-only">Pesquisar em todo o Compêndio</span><input type="search" value={query} placeholder="Pesquisar em todo o Compêndio…" onChange={e=>onQuery(e.target.value)}/></label>{query.trim()&&<div className="cd-global-results"><p role="status">{results.length} resultados{!loaded.length?' · Carregando regras…':''}</p>{(campaign.error||error)&&<p role="alert">A pesquisa está incompleta. Não foi possível carregar parte do conteúdo autorizado.</p>}{[...grouped].map(([group,rs])=>{const shown=rs.slice(0,Math.max(0,limit-count));count+=shown.length;return shown.length?<section key={group}><h2>{group}</h2>{shown.map(({row})=><button className="cd-result" key={row.id} onClick={e=>{if(!context.aoClicar(e,row.spec))consultar(row.spec);}} onAuxClick={e=>context.aoBotaoDoMeio(e,row.spec)} onMouseDown={e=>{if(e.button===1)e.preventDefault();}} onContextMenu={e=>context.aoClicarDireito(e,row.spec)}>{figura(row)}<span className="cd-result-texto"><NomeComAlcunha nome={row.title} alcunha={row.alcunha}/>{row.subtitle&&<small>{row.subtitle}</small>}</span></button>)}</section>:null;})}{results.length>limit&&<button className="btn-secondary" onClick={()=>setLimit(v=>v+60)}>Mostrar mais resultados</button>}</div>}</section>;
}
