import {compararPorEscala,tipoEmLugar} from './campos';
import {Esqueleto} from '../ui/Esqueleto';
import {compararPersonagens} from '../ordemPersonagens';
import { confirmarApp } from "../ui/ConfirmarGlobal";
import {OrigemAbaContext} from '../abrirEmAba';
import {ehCelular} from '../ui/celular';
import { registroSpec } from "./navegacao";
import {useContext,useEffect,useMemo,useState} from 'react';
import {Plus,UserRound,Drama,Images,Users,Eye,EyeOff,FilePlus2,Pencil,Trash2} from 'lucide-react';
import type {LinhaCompendio} from './consulta';
import {useCiclo} from '../CicloPersonagens';
import {MenuDeAcoes,type AcaoDeMenu} from '../ui/MenuDeAcoes';
import {JanelaDeImagensPadrao} from './imagensDaCampanha';
import {BotaoCriar} from '../ui/BotaoCriar';
import {useAuth} from '../AuthContext';
import {useCampaigns} from '../CampaignsContext';
import {useModoJogador} from '../modoJogador';
import {Aviso} from '../Diario';
import {EditorConhecimento} from './RegistrosCampanha';
import {useAcoesDoRegistro} from './acoesDoRegistro';
import {CabecalhoCategoria,FerramentasCategoria,CartoesCategoria} from './ComponentesCategoria';
import {pesquisarLinhas,useLinhasCampanha} from './consulta';
import {useLocaisDoInicio} from './locaisInicio';
import {useCompanheirosDoGrupo} from './companheirosDoGrupo';
import {FILTROS_DESCOBERTA} from './tiposDescoberta';
import {BarraDeSelecao,useSelecao} from '../ui/SelecaoMultipla';
import {BotaoDeSelecao} from '../ui/BarraDeFiltros';
import {filtroDeConhecimento,passaNoConhecimento,type FiltroDeConhecimento} from './FiltroConhecimento';
import {LocaisExplorador,usePais} from './LocaisExplorador';
import {useFilhosDeLocal} from './filhosDeLocal';
import {lerVisaoSalva,gravarVisaoSalva} from '../ui/visaoSalva';
import {ExploradorDeRegistros,useRegistroAberto} from '../ui/ExploradorDeRegistros';
import {SECAO_DA_CATEGORIA,useFixados} from './fixados';
import {useGruposDeNpcs,JanelaDeGrupos} from './gruposDeNpcs';
import {SecaoDePagina} from '../ui/SecaoDePagina';
import {useSecoesAbertas} from '../ui/secoesAbertas';
import {Pin} from 'lucide-react';
const DEMAIS:Record<string,string>={locais:'Demais locais',organizacoes:'Demais organizações',descobertas:'Demais documentos',monstros:'Demais criaturas',personagens:'Demais NPCs'};
import type {TabSpec} from '../workspace';
import type {CodexCategoria} from './conhecimento';
const categories:Record<string,CodexCategoria>={personagens:'npc',monstros:'monster',locais:'location',organizacoes:'organization',descobertas:'discovery'};
const labels:Record<string,string>={personagens:'Personagens',monstros:'Bestiário',locais:'Locais',organizacoes:'Organizações',descobertas:'Documentos'};
type Preferences={query:string;view:'lista'|'grade';order:string;filter:string;limit?:number;saber?:FiltroDeConhecimento;liberacao?:string};const sessions=new WeakMap<object,Map<string,Preferences>>();
type Props={/** Categoria automática escolhida na lateral (nula: todas). Indefinida: a página não tem lateral de categorias. */categoria?:string|null;category:string;onBack:()=>void;onOpenContent:(s:TabSpec)=>void;/** painel "Todos os locais" dentro do explorador */embutido?:boolean;abrirLocal?:(id:string)=>void;abrirRegistro?:(s:TabSpec)=>void;/** local superior de cada local, quando quem chama já o leu */paisDosLocais?:Map<string,string>;/** texto extra por linha, como o local superior */complemento?:(id:string)=>string|undefined};
/** Registro de NPC, ou ficha de personagem que passou a NPC pelo ciclo de vida (a lista a marca com o filtro "NPCs"). */
/** Companheiro do grupo: marca no registro do NPC; sempre numa seção própria, fixado ou não. */
const ehCompanheiro=(r:{category:string;filter?:string;entry?:{fields?:Record<string,string>}})=>ehNpc(r)&&r.entry?.fields?.companion==='sim';
const ehNpc=(r:{category:string;filter?:string})=>r.category==='npc'||(r.category==='character'&&r.filter==='NPCs');
export function ListaCampanha(props:Props){
 if(!props.embutido&&props.category==='locais')return <LocaisExplorador onOpenContent={props.onOpenContent}/>;
 return !props.embutido&&(props.category==='organizacoes'||props.category==='descobertas')?<ComExplorador {...props}/>:<Lista {...props}/>;
}
function ComExplorador(props:Props){
 const data=useLinhasCampanha(),[aberto,abrir]=useRegistroAberto(props.category),[busca,setBusca]=useState(''),fx=useFixados(SECAO_DA_CATEGORIA[categories[props.category]]),secoes=useSecoesAbertas(props.category),[escolhida,setEscolhida]=useState<string|null>(null);
 const categorias=props.category==='descobertas'?['discovery','item']:[categories[props.category]];
 const linhas=pesquisarLinhas(data.rows.filter(r=>categorias.includes(r.category)&&r.entry?.registered!==false),busca).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')),item=(r:typeof linhas[number])=>({id:r.id,nome:r.title,spec:r.spec}),fixos=fx.ordenar(linhas).map(item);
 // categorias automáticas pelo tipo que os próprios registros já informam; vazias não aparecem
 const tipoDe=(r:typeof linhas[number])=>r.filter??'Sem tipo',nomes=[...new Set(linhas.map(tipoDe))],ordem:readonly string[]=props.category==='descobertas'?FILTROS_DESCOBERTA:[];
 const tipos=nomes.sort((a,b)=>(ordem.indexOf(a)<0?99:ordem.indexOf(a))-(ordem.indexOf(b)<0?99:ordem.indexOf(b))||a.localeCompare(b,'pt-BR'));
 const categoria=escolhida&&tipos.includes(escolhida)?escolhida:null;
 return <ExploradorDeRegistros rotuloLista={({personagens:'Todos os personagens',monstros:'Todo o Bestiário',locais:'Todos os locais',organizacoes:'Todas as organizações',descobertas:'Todos os documentos'} as Record<string,string>)[props.category]} listaAtiva={!categoria} aoLista={()=>setEscolhida(null)} id={props.category} titulo={labels[props.category]} aberto={aberto} abrir={abrir} onOpenContent={props.onOpenContent}
  grupos={[...(fixos.length?[{titulo:'Fixados',itens:fixos,ordenar:{mover:fx.mover,reordenar:fx.reordenar},pasta:{icone:Pin,aberta:secoes.aberta('fixados',true),aoAlternar:()=>secoes.alternar('fixados',true)}}]:[]),
   ...(tipos.length>0?[{titulo:'Categorias',itens:[],pastas:tipos.map(c=>({id:c,nome:c,aberta:secoes.aberta('cat:'+c),atual:categoria===c&&!aberto,itens:linhas.filter(r=>tipoDe(r)===c).map(item),prefixoDoItem:'Em '+c,aoAlternar:()=>secoes.alternar('cat:'+c),aoEscolher:()=>{abrir(undefined);setEscolhida(c);}}))}]:[])]}
  busca={busca} onBusca={setBusca} rotuloBusca={`Buscar em ${labels[props.category]}`}>
  <Lista {...props} abrirRegistro={abrir} categoria={categoria}/>
 </ExploradorDeRegistros>;
}
function Lista({categoria,category,onBack,onOpenContent,abrirLocal,abrirRegistro,complemento,paisDosLocais}:Props){
 const fx=useFixados(SECAO_DA_CATEGORIA[categories[category]]),paginaAberta=useSecoesAbertas('pagina:'+category);
 const previa=useModoJogador().ativa,{active}=useCampaigns(),{client,user}=useAuth(),data=useLinhasCampanha(),consultar=onOpenContent;
 const origin=useContext(OrigemAbaContext);
 const cache=useMemo(()=>{if(!client)return new Map<string,Preferences>();let c=sessions.get(client);if(!c){c=new Map();sessions.set(client,c);}return c;},[client]);const key=`${user?.id}:${active?.campaign.id}:${origin}:${category}`,pref=cache.get(key);
 const [limit,setLimit]=useState(pref?.limit??60);
 const [query,setQuery]=useState(pref?.query??''),[view,setViewTela]=useState<'lista'|'grade'>(pref?.view??lerVisaoSalva(category,category==='locais'?'lista':'grade')),[order,setOrder]=useState(pref?.order??'nome'),[filter,setFilter]=useState(pref?.filter??'Todos'),[create,setCreate]=useState(false),[aviso,setAviso]=useState(''),[imagens,setImagens]=useState(false);
 const setView=(v:'lista'|'grade')=>{setViewTela(v);gravarVisaoSalva(category,v);};
 const {acoesDe,janelas,falha}=useAcoesDoRegistro(onOpenContent),ciclo=useCiclo();
 // ficha de personagem que virou NPC não tem página de NPC: o menu leva à gestão do personagem (ciclo de vida)
 const companheirosDoServidor=useCompanheirosDoGrupo();
 const ehComp=(r:LinhaCompendio)=>ehCompanheiro(r)||(ehNpc(r)&&!!companheirosDoServidor?.has(r.id))||(ehNpc(r)&&!r.entry&&ciclo.companheiroDe(r.id));
 const extrasDaLinha=(r:LinhaCompendio):AcaoDeMenu[]=>{if(r.entry)return [...(r.category==='location'?filhosDeLocal.acoes(r,active?.role==='mestre'&&!previa):[]),...acoesDe({titulo:r.title,entry:r.entry})];if(!(ehNpc(r)&&ciclo.disponivel&&active?.role==='mestre'))return [];const comp=ciclo.companheiroDe(r.id);return [{rotulo:'Editar',icone:Pencil,acao:()=>onOpenContent({kind:'criador',ref:r.id,title:r.title})},{rotulo:ciclo.visivelDe(r.id)?'Ocultar dos jogadores':'Mostrar aos jogadores',icone:ciclo.visivelDe(r.id)?EyeOff:Eye,acao:()=>{void ciclo.alternarAparece(r.id);}},{rotulo:'Gerenciar ficha',icone:FilePlus2,acao:()=>ciclo.gerenciar(r.id)},{rotulo:comp?'Remover de companheiros':'Marcar como companheiro',icone:Users,acao:()=>{void ciclo.marcarCompanheiro(r.id,!comp);}},{rotulo:'Excluir',icone:Trash2,perigo:true,acao:()=>ciclo.excluirVarios([r.id])}];};
 // grupos de NPCs: no celular não há lateral, então o grupo vira um filtro da página de Personagens
 const gp=useGruposDeNpcs(),[gerenciandoGrupos,setGerenciandoGrupos]=useState(false),[grupoId,setGrupoId]=useState(''),grupoSel=category==='personagens'?gp.grupos.find(g=>g.id===grupoId):undefined;
 const [saber,setSaber]=useState<FiltroDeConhecimento>(pref?.saber??'todos'),filtraSaber=!previa&&active?.role==='mestre'&&category!=='descobertas';
 const [liberacao,setLiberacao]=useState(pref?.liberacao??'todos'),filtraLiberacao=!previa&&active?.role==='mestre'&&category==='descobertas';
 useEffect(()=>{cache.set(key,{query,view,order,filter,limit,saber,liberacao});},[key,query,view,order,filter,limit,saber,liberacao]);
 // personagem que virou NPC: o mestre vê o olho (e muda no menu); o jogador só o vê quando o mestre mostrou
  const locaisDoInicio=useLocaisDoInicio().ids,destacados=!previa&&active?.role==='mestre'?locaisDoInicio:null;
 const available=data.rows.filter(r=>category==='personagens'?['npc','character'].includes(r.category):category==='descobertas'?['discovery','item'].includes(r.category)&&r.entry?.registered!==false:r.category===categories[category]).filter(r=>!(ehNpc(r)&&!r.entry&&active?.role!=='mestre'&&ciclo.disponivel&&!ciclo.visivelDe(r.id))).map(r=>ehNpc(r)&&!r.entry&&ciclo.disponivel?{...r,seloManual:ciclo.visivelDe(r.id)?{visivel:true,texto:'Jogadores veem'}:{visivel:false,texto:'Oculto dos jogadores'}}:r).map(r=>r.category==='location'&&destacados?.includes(r.id)?{...r,selos:[...(r.selos??[]),'inicio' as const]}:r);
 const filters:readonly string[]=category==='personagens'?['Todos','Aventureiros','NPCs']:category==='descobertas'?FILTROS_DESCOBERTA:['Todos',...new Set(available.map(r=>r.filter).filter((x):x is string=>!!x))];
 const filtrados=pesquisarLinhas(available,query).filter(r=>(!grupoSel||grupoSel.members.includes(r.id))&&(categoria!==undefined?(!categoria||(r.filter??'Sem tipo')===categoria):(filter===filters[0]||filter==='Todos'||r.filter===filter))&&(!filtraSaber||passaNoConhecimento(saber,r.entry,r.category))&&(!filtraLiberacao||liberacao==='todos'||!!r.entry?.visible===(liberacao==='liberados'))).sort((a,b)=>compararPersonagens({nome:a.title,meu:a.category==='character'&&a.pc?.meu}, {nome:b.title,meu:b.category==='character'&&b.pc?.meu},order==='inverso')).sort(category==='locais'&&(order==='escala'||order==='escala-inversa')?(a,b)=>compararPorEscala({tipo:a.entry?.fields?.type,nome:a.title},{tipo:b.entry?.fields?.type,nome:b.title},order==='escala-inversa'):()=>0);
 // os fixados sobem para a própria seção e não se repetem abaixo (aventureiros não se fixam)
 const fixosTodos=fx.ordenar(filtrados.filter(r=>r.category!=='character')),shown=filtrados.filter(r=>!fixosTodos.includes(r));
 const descobertas=category==='descobertas',mestre=active?.role==='mestre'&&!previa;
 // a posse de quem está com o objeto fica nos detalhes do item, nunca no cartão
 const lidos=usePais(active?.campaign.id,category==='locais'&&!paisDosLocais?available:[]),paisDeCada=paisDosLocais??lidos;
 const filhosDeLocal=useFilhosDeLocal(available,paisDeCada),comMais=(r:typeof shown[number])=>{if(r.category==='location'&&paisDeCada){const acima=available.find(l=>l.id===paisDeCada.get(r.id));return {...r,subtitle:tipoEmLugar(r.entry?.fields?.type,acima?.title)||r.subtitle};}const mais=complemento?.(r.id);return mais?{...r,subtitle:[r.subtitle,mais].filter(Boolean).join(' · ')}:r;},visiveis=shown.slice(0,limit).map(comMais),fixos=fixosTodos.map(comMais);
 const selecaoDe=useSelecao(`${user?.id}:${active?.campaign.id}:${category}`),selecao=selecaoDe(descobertas&&mestre?visiveis.filter(r=>r.entry).map(r=>r.id):[]);
 const excluirMarcadas=async()=>{
  const alvo=visiveis.filter(r=>selecao.marcado(r.id)&&r.entry);
  if(!data.api||!active||!alvo.length||!(await confirmarApp(`Excluir ${alvo.length} documento(s) desta campanha? Os objetos nos inventários e o catálogo são preservados.`,{titulo:'Excluir documentos',acao:'Excluir',perigo:true})))return;
  let falhas=0;for(const r of alvo){try{await data.api.remove(active.campaign.id,r.entry!.id,r.entry!.version);}catch{falhas++;}}
  selecao.cancelar();data.refresh();setAviso(falhas?`${falhas} registro(s) não puderam ser excluídos. Recarregue e tente de novo.`:'');
 };
 return <div className="content cd-page"><CabecalhoCategoria title={categoria?categoria:abrirLocal&&!ehCelular()?'Todos os locais':labels[category]} onBack={onBack} actions={previa?undefined:<>{category==='personagens'?<BotaoCriar opcoes={[{rotulo:'Criar aventureiro',icone:UserRound,acao:()=>onOpenContent({kind:'criador',ref:'novo-'+crypto.randomUUID(),title:'Novo personagem'})},...(active?.role==='mestre'&&gp.disponivel?[{rotulo:'Grupos de NPCs',icone:Users,acao:()=>setGerenciandoGrupos(true)}]:[]),...(active?.role==='mestre'?[{rotulo:'Criar NPC',icone:Drama,desabilitada:!!data.error||data.loading,motivo:'Aguarde o Compêndio carregar.',acao:()=>setCreate(true)}]:[])]}/>:<>{active?.role==='mestre'&&category!=='monstros'&&(!abrirLocal||ehCelular())&&<button type="button" className="btn-primary" disabled={!!data.error||data.loading} onClick={()=>setCreate(true)}><Plus size={15}/> {({locais:'Criar local',organizacoes:'Criar organização',descobertas:'Criar documento',personagens:'Criar NPC'} as Record<string,string>)[category]??'Criar registro'}</button>}</>}{descobertas&&mestre&&<MenuDeAcoes rotulo="Mais ações dos Documentos" acoes={[{rotulo:'Imagens padrão',icone:Images,acao:()=>setImagens(true)}]}/>}{imagens&&<JanelaDeImagensPadrao onFechar={()=>setImagens(false)}/>}</>}/>
 <FerramentasCategoria placeholder={`Pesquisar em ${(abrirLocal?"locais":labels[category]).toLowerCase()}…`} query={query} onQuery={setQuery} view={view} onView={setView} order={order} onOrder={setOrder} sortOptions={category==='locais'?[{value:'nome',label:'Nome A–Z'},{value:'inverso',label:'Nome Z–A'},{value:'escala',label:'Escala geográfica (maior para menor)'},{value:'escala-inversa',label:'Escala geográfica (menor para maior)'}]:undefined}
  filtros={[...(filtraSaber?[filtroDeConhecimento(saber,v=>{setSaber(v);setLimit(60);})]:[]),...(filtraLiberacao?[filtroDeConhecimento(liberacao as FiltroDeConhecimento,v=>{setLiberacao(v);setLimit(60);},true)]:[]),
   ...(category==='personagens'&&gp.disponivel&&gp.grupos.length>0?[{id:'grupo-npcs',rotulo:'Vínculo',valor:grupoId||'Todos',padrao:'Todos',aoMudar:(v:string)=>{setGrupoId(v==='Todos'?'':v);setLimit(60);},opcoes:[['Todos','Todos'] as [string,string],...gp.grupos.map(g=>[g.id,g.name] as [string,string])]}]:[]),
   ...(filters.length>1&&categoria===undefined?[{id:'tipo',rotulo:'Tipo',valor:filter,padrao:'Todos',aoMudar:setFilter,opcoes:filters.map(f=>[f===filters[0]?'Todos':f,f==='Todos'||f==='Todas'?'Todos':f] as [string,string])}]:[])]}
  selecao={descobertas&&mestre&&!selecao.ativa&&selecao.total?<BotaoDeSelecao rotulo="Selecionar documentos" aoEntrar={selecao.entrar}/>:undefined}
  barraDeSelecao={descobertas&&mestre?<BarraDeSelecao compacta selecao={selecao} rotulo="Seleção de documentos" entrada="Selecionar documentos" acoes={<button type="button" className="btn-secondary danger" onClick={()=>void excluirMarcadas()}>Excluir selecionados</button>}/>:undefined}/>
 {data.loading&&<Esqueleto forma="grade" n={8} texto="Carregando registros…"/>}{data.error&&<Aviso erro t={data.error} onRetry={data.refresh}/>}{category==='personagens'&&data.pcError&&<Aviso erro t={data.pcError}/>}
 {!data.loading&&!data.error&&!filtrados.length&&(available.length?<p className="muted">{available.length===1?'Há 1 registro, escondido':`Há ${available.length} registros, escondidos`} pela pesquisa ou pelos filtros. <button type="button" className="btn-link" onClick={()=>{setQuery('');setFilter('Todos');setSaber('todos');setLiberacao('todos');}}>Limpar filtros</button></p>
  :<p className="muted">{mestre?`Nada em ${labels[category]} ainda.`:'Nada desta categoria foi revelado a você ainda.'}</p>)}
 {filtrados.length>0&&<p role="status" className="muted">{filtrados.length} {filtrados.length===1?'resultado':'resultados'}{shown.length>limit?` (mostrando ${limit+fixos.length})`:""}</p>}
 {(falha||aviso)&&<Aviso erro t={falha||aviso}/>}
 <>{category==='personagens'?<>{([{titulo:'Aventureiros',linhas:visiveis.filter(r=>r.category==='character'&&!ehNpc(r))},{titulo:'Companheiros',linhas:visiveis.filter(ehComp)},...(fixos.filter(r=>!ehComp(r)).length?[{titulo:'NPCs fixados',linhas:fixos.filter(r=>!ehComp(r))},{titulo:'Demais NPCs',linhas:visiveis.filter(r=>ehNpc(r)&&!ehComp(r))}]:[{titulo:'NPCs',linhas:visiveis.filter(r=>ehNpc(r)&&!ehComp(r))}])]).filter(g=>g.linhas.length>0).map(g=><section key={g.titulo} className="cd-grupo-personagens"><h2>{g.titulo}</h2><CartoesCategoria padraoPersonagem extrasDe={extrasDaLinha} rows={g.linhas.map(r=>ehComp(r)?{...r,selos:['companheiro' as const]}:r)} marcacao={selecao.ativa?{pode:r=>!!r.entry,marcado:r=>selecao.marcado(r.id),alternar:r=>selecao.alternar(r.id)}:undefined} view={view} onOpen={abrirLocal?s=>abrirLocal(s.ref):abrirRegistro??consultar} onFicha={onOpenContent} listLabel={g.titulo}/></section>)}</>:<>{fixos.length>0&&<SecaoDePagina className="cd-grupo-fixados" titulo="Fixados" quantidade={fixos.length} aberta={paginaAberta.aberta('fixados',true)} aoAlternar={()=>paginaAberta.alternar('fixados',true)}><CartoesCategoria padraoLocal={category==='locais'} extrasDe={extrasDaLinha} rows={fixos} view={view} onOpen={abrirLocal?s=>abrirLocal(s.ref):abrirRegistro??consultar} onFicha={onOpenContent} listLabel="Fixados"/></SecaoDePagina>}{(()=>{const demais=<CartoesCategoria padraoLocal={category==='locais'} extrasDe={extrasDaLinha} rows={visiveis} marcacao={selecao.ativa?{pode:r=>!!r.entry,marcado:r=>selecao.marcado(r.id),alternar:r=>selecao.alternar(r.id)}:undefined} view={view} onOpen={abrirLocal?s=>abrirLocal(s.ref):abrirRegistro??consultar} onFicha={onOpenContent} listLabel="Resultados do Compêndio"/>;return fixos.length>0&&visiveis.length>0?<SecaoDePagina titulo={DEMAIS[category]??'Demais registros'} quantidade={shown.length} aberta={paginaAberta.aberta('demais',true)} aoAlternar={()=>paginaAberta.alternar('demais',true)}>{demais}</SecaoDePagina>:demais;})()}</>}{shown.length>limit&&<button type="button" className="btn-secondary" onClick={()=>setLimit(v=>v+60)}>Mostrar mais</button>}</>
 {create&&<EditorConhecimento category={categories[category]} entry={null} onDone={id=>{setCreate(false);data.refresh();if(id)onOpenContent(registroSpec(id));}}/>}
 {janelas}{filhosDeLocal.janelas}{gerenciandoGrupos&&<JanelaDeGrupos npcs={data.rows.filter(r=>r.category==='npc')} onFechar={()=>setGerenciandoGrupos(false)}/>}
 </div>;
}
