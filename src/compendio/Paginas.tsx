import {LocalRegistroPagina} from './LocaisExplorador';
import {useAtenderPedidoDeIdentidade} from '../ficha/pedidoDeEdicao';
import { iconeDeRegra } from "../ui/iconesDeEntidade";
import { iconeDeCriatura } from '../ui/iconesDeEntidade';
import { Carregando } from "../ui/Carregando";
import type {CharacterDraft} from '../rules/character-domain';
import { confirmarApp } from "../ui/ConfirmarGlobal";
import {ConsultaIdentidade} from '../ficha/FormularioIdentidade';
import {useLugaresDoPersonagem,historiaComLugares} from '../ficha/lugares';
import {useVersaoRegistros} from '../registrosStore';
import {useFichas} from '../RegistrosContext';
import {BarraDaConsulta,NaCartaContext,useNaCarta} from './ConsultaCarta';
import type {ReactNode} from 'react';
import {useModoJogador} from "../modoJogador";
/** Páginas de consulta do Compêndio. São o mesmo conteúdo da janela de consulta (desktop) e da página completa. */
import {FichaDoNpc} from '../npc/FichaDoNpc';
import {ROTULO_PESSOA} from './camposDePessoa';
import {CorpoDePessoa,type PessoaVista} from './CorpoDePessoa';
import {CriaturaConhecida} from './CriaturaConhecida';
import {PaginaNpc} from '../npc/PaginaNpc';
import {ControleVital} from '../npc/ControleVital';
import {temFicha,useBancoDeNpcs} from '../npc/estado';
import {FilePlus2,Backpack} from 'lucide-react';
import {BotaoDeVisibilidade} from './BotaoDeVisibilidade';
import {SeloDoRetrato} from './SeloDoRetrato';
import {useCiclo} from '../CicloPersonagens';
import {useJogadoresCampanha} from "../jogadoresCampanha";
import {useContext,useEffect,useMemo,useRef,useState,lazy,Suspense} from 'react';
import {ClipboardList,Link2,Pencil,Trash2,Unlink,ExternalLink} from 'lucide-react';
import {useCampaigns} from '../CampaignsContext';
import {useAuth} from '../AuthContext';
import {useRegistros} from '../RegistrosContext';
import {Aviso} from '../Diario';
import {Modal} from '../ui/Modal';
import {MenuDeAcoes,type AcaoDeMenu} from '../ui/MenuDeAcoes';
import {RetratoQuadrado} from '../RetratoCombate';
import {SeletorMonstro} from '../CombateCompartilhado';
import {cartaoPublico} from '../fichas';
import {presentation,type PublicIdentityCard} from '../rules/public-identity';
import {registrarTitulo} from '../registrosStore';
import {useAcoesDeFixar} from './fixados';
import {avisarConhecimento,type Conhecimento,type Divulgacao} from './conhecimento';
import {EditorConhecimento,RegistrarDescoberta} from './RegistrosCampanha';

import {VisaoRegistro} from './VisaoRegistro';
import {JanelaDeConhecimento} from './GerenciarConhecimento';
import {JanelaDePosse,temPosse} from './PosseDaDescoberta';
import {VinculosDoDiario} from './VinculosDoDiario';
import {ehRegistroDeDocumento} from './tiposDescoberta';
import {acaoDeLiberacao} from '../documentos/Liberacao';
import {DescobertasRelacionadas,ehDescobertaDoVinculo} from './descobertasRelacionadas';
import {useVisibilidadeDeItens} from './dadosDaCampanha';
import {ListaVinculos,NovoVinculoBotao,useVinculos,type ControlesVinculo} from './Vinculos';
import {ImagemRegistro} from './VisaoRegistro';
import {CartaEmbutidaContext,CabecalhoFicha} from '../ficha/CabecalhoFicha';
import {AcoesDoRegistroContext} from '../ficha/acoesDoRegistro';
import {apresentarNome, alcunhaDoNpc, exibicaoDoNpc} from '../rules/nome-exibicao';
import '../ficha/ficha.css';
// carregadas sob demanda: as fichas técnicas também mostram esta página na aba Identidade
const FichaDeCriaturaDoNpc=lazy(()=>import('../Compendio').then(m=>({default:m.NpcFichaPagina})));
const FichaDePersonagem=lazy(()=>import('../criador/CriadorGuiado').then(m=>({default:({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void})=><m.CriadorGuiado id={id} onOpenContent={onOpenContent} initialView/>})));
const FichaDaConsulta=lazy(()=>import('../FichaRoteada').then(m=>({default:m.FichaRoteada})));
import {secoesDaDefinicao,useDefinicao,useDefinicoes} from './definicoes';
import {mesmasSecoes} from './ficha';
import {useLinhasCampanha,useIdentidades,nomesCategoria,nomesRegistro} from './consulta';
import {lerRegra,monstroSpec,npcSpec,regraSpec} from './navegacao';
import {RotuloVital} from '../npc/ControleVital';
import type {EstadoVitalidade} from '../npc/estado';
import {Carta,type Fato} from './Carta';
import {imagemDoMonstro} from '../ficha/imagensCatalogo';
import {tamanhoDoTipo,rotuloTipoCriatura} from '../catalogue/sistemas/dnd5e-2014/rotulos';
import type {TabSpec} from '../workspace';
import {carregarIndice,categoria} from '../catalogue/nucleo/registro';
import type {CategoriaDef} from '../catalogue/nucleo/tipos';
import {DND5E_2014,garantirSistemaDnd5e2014} from '../catalogue/sistemas/dnd5e-2014';
import {Detalhe} from './CompendioCatalogo';

/** O cabeçalho do shell é o único responsável pelo retorno de página.
 * A carta mantém seu próprio retorno entre consultas empilhadas. */
export function VoltarCompendio(_props:{onOpenContent:(s:TabSpec)=>void;label?:string}) { return null; }
/** Vínculos de um aventureiro: a divulgação é feita pela ponta que é registro do Compêndio. */
export function RelacoesRegistro({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const dados=useLinhasCampanha(),vinculos=useVinculos(id,dados),{active}=useCampaigns(),acoes=useDivulgacao(vinculos),[editar,setEditar]=useState(false);
 const master=active?.role==='mestre';
 const narrativos=vinculos.links.filter(l=>!ehDescobertaDoVinculo(l)&&!(l.outgoing&&(l.kind==='originates'||l.kind==='resident'))),descobertas=<DescobertasRelacionadas id={id} links={vinculos.links} items={dados.items} onOpenContent={onOpenContent}/>;
 if(!master&&!narrativos.length&&!vinculos.error)return descobertas;
 return <><section className="cd-relations" aria-label="Relacionados">{narrativos.length>0&&<h2>Relacionados</h2>}{(vinculos.error||acoes.error)&&<Aviso erro t={vinculos.error??acoes.error!}/>}
 <ListaVinculos links={editar?vinculos.links:narrativos} rows={vinculos.data.rows} onOpenContent={onOpenContent} controles={master&&editar?acoes.controlesVinculo:undefined}/>
 {master&&<div className="cd-share-actions">{editar&&<NovoVinculoBotao id={id} vinculos={vinculos}/>}<button type="button" className="btn-link" aria-pressed={editar} onClick={()=>setEditar(v=>!v)}>{editar?'Concluir edição':'Editar vínculos'}</button></div>}</section>{descobertas}</>;
}
/** Operações de divulgação: uma por vez, até a projeção recarregada trazer a nova versão. */
function useDivulgacao(vinculos:ReturnType<typeof useVinculos>){
 const {active}=useCampaigns(),{api,items}=vinculos.data;
 const [pending,setPending]=useState<{items:unknown}>(),[error,setError]=useState('');
 const busy=!!pending&&pending.items===items;
 const executar=(op:()=>Promise<unknown>,depois?:()=>void)=>{if(busy)return;setPending({items});setError('');void op().then(()=>{depois?.();vinculos.reload();avisarConhecimento();},e=>{setPending(undefined);setError(e instanceof Error?e.message:'Não foi possível alterar a visibilidade.');avisarConhecimento();});};
 const revelar=(entry:Conhecimento,data:Partial<Divulgacao>,depois?:()=>void)=>{if(!api||!active)return;executar(()=>api.reveal(active.campaign.id,entry.id,entry.version,{visible:entry.visible,revealed:entry.revealed??[],...data}),depois);};
 const controlesVinculo:ControlesVinculo={busy,onRemover:link=>{if(!api||!active)return;void confirmarApp(`Remover o vínculo com ${link.title}? Os registros são preservados.`,{titulo:'Remover vínculo',acao:'Remover',perigo:true}).then(ok=>{if(ok)executar(()=>api.unlink(active.campaign.id,link.id));});}};
 return {busy,error,revelar,executar,controlesVinculo};
}
export function RegistroCompendioPagina({id,onOpenContent,semFicha=false,complemento}:{id:string;onOpenContent:(s:TabSpec)=>void;/** Já está dentro da ficha deste registro. */semFicha?:boolean;/** Informações de apoio mostradas ao fim da carta. */complemento?:ReactNode}){
 const data=useLinhasCampanha(),{active}=useCampaigns(),[edit,setEdit]=useState(false),[error,setError]=useState(''),[gerenciando,setGerenciando]=useState(false),[escolhendo,setEscolhendo]=useState(false),[posse,setPosse]=useState(false);
 const vinculos=useVinculos(id,data),acoes=useDivulgacao(vinculos),semDefinicoes=useDefinicoes().indisponivel;
 const row=data.rows.find(r=>r.entry?.id===id),entry=row?.entry;
 const bancoDeNpcs=useBancoDeNpcs(),[fichando,setFichando]=useState(false);
 const master=active?.role==='mestre',acoesDeFixar=useAcoesDeFixar();
 const embutida=useContext(CartaEmbutidaContext)!==undefined,cabecalhoDaFicha=useContext(AcoesDoRegistroContext)!==null;
 const previa=useModoJogador().ativa,janela=useNaCarta();
 useAtenderPedidoDeIdentidade(()=>setEdit(true),cabecalhoDaFicha&&master);
 useEffect(()=>{if(entry)registrarTitulo(id,entry.title);},[id,entry?.title]);
 // A ficha enviada ao servidor acompanha a definição atual; divergências são regravadas na próxima divulgação.
 const definicao=useDefinicao(entry?.category??'',master&&entry?.category==='item'?entry.definitionId:undefined,entry?.systemId);
 const secoes=useMemo(()=>definicao&&!semDefinicoes?secoesDaDefinicao(definicao):undefined,[definicao,semDefinicoes]);
 const desatualizada=!!secoes&&!!entry&&!mesmasSecoes(secoes,entry.sheet);
 const tentativa=useRef('');
 useEffect(()=>{const chave=`${id}:${entry?.version}`;if(master&&entry&&desatualizada&&tentativa.current!==chave){tentativa.current=chave;acoes.revelar(entry,{sheet:secoes});}},[master,desatualizada,entry?.version]);
 if(data.loading&&!entry)return <div className="content cd-page"><Carregando texto="Carregando registro…"/></div>;
 if(!entry||!row)return <div className="content cd-page"><VoltarCompendio onOpenContent={onOpenContent}/><Aviso t={data.error??'Registro indisponível para esta campanha e este usuário.'}/></div>;
 if(entry.category==='location'&&!embutida&&!semFicha)return <LocalRegistroPagina key={id} local={row} linhas={data.rows} mestre={master&&!previa} onOpenContent={onOpenContent}/>;
 const remove=async()=>{if(!data.api||!active||!(await confirmarApp(entry.category==='monster'?`Remover ${entry.title} desta campanha? A criatura continua no catálogo.`:`Excluir ${entry.title}? Os registros relacionados serão preservados.`,{titulo:entry.category==='monster'?'Remover da campanha':'Excluir registro',acao:entry.category==='monster'?'Remover':'Excluir',perigo:true})))return;void data.api.remove(active.campaign.id,id,entry.version).then(()=>{avisarConhecimento();onOpenContent({kind:'secao',ref:'compendio'});},()=>setError('Não foi possível remover. Recarregue a versão atual.'));};
 const atual:Conhecimento=secoes?{...entry,sheet:secoes}:entry;
 const npcDireto=entry.category==='npc'&&!semFicha&&!embutida;
 // com ficha, quem pode vê-la entra nela (aba Ficha); sem ficha, a mesma moldura abre direto na Identidade, sem barra de abas
 const naJanela=(filho:ReactNode)=>janela?<><BarraDaConsulta titulo={entry.title} controles={janela}/><NaCartaContext.Provider value={null}>{filho}</NaCartaContext.Provider></>:<>{filho}</>;
 const ficha=semFicha?undefined:entry.category==='monster'&&entry.definitionId&&entry.systemId==='dnd5e-2014'?monstroSpec(entry.definitionId,entry.title):entry.category==='npc'&&entry.characterSheet?{kind:'ficha' as const,ref:entry.id,title:entry.title}:entry.category==='npc'&&entry.combatDefinitionId?npcSpec(entry.id,entry.title):undefined;
 const ficharNpc=(definicao:string|null)=>{if(data.api?.setCombatSheet&&active)acoes.executar(()=>data.api!.setCombatSheet!(active.campaign.id,id,entry.version,definicao));};
 const doc=ehRegistroDeDocumento(entry);
 // fixar vale para todos; a página de um local embutida já tem o menu no cabeçalho do local
 const fixar:AcaoDeMenu[]=embutida&&entry.category==='location'?[]:acoesDeFixar(entry);
 const menu:AcaoDeMenu[]=[
  ...fixar.map((a,i,v)=>i===v.length-1?{...a,separa:true}:a),
  ...(doc?[{rotulo:'Editar',icone:Pencil,acao:()=>setEdit(true)},...acaoDeLiberacao(data.api,active!.campaign.id,entry,setError)]:[]),

  ...(temPosse(entry)?[{rotulo:doc?'Gerenciar posse':'Entregar ou gerenciar posse',icone:Backpack,acao:()=>setPosse(true)}]:[]),
  ...(bancoDeNpcs&&entry.category==='npc'?[{rotulo:temFicha(entry)?'Gerenciar ficha':'Adicionar ficha',icone:FilePlus2,acao:()=>setFichando(true)}]:[]),
  ...(entry.category==='npc'&&!bancoDeNpcs&&!entry.characterSheet&&data.api?.setCombatSheet?[{rotulo:entry.combatDefinitionId?'Trocar ficha de combate':'Vincular ficha de combate',icone:Link2,acao:()=>setEscolhendo(true)},
   ...(entry.combatDefinitionId?[{rotulo:'Desvincular ficha de combate',icone:Unlink,acao:()=>{void confirmarApp('Desvincular a ficha de combate deste NPC? A criatura continua no Bestiário.',{titulo:'Desvincular ficha',acao:'Desvincular',perigo:true}).then(ok=>{if(ok)ficharNpc(null);});}}]:[])]:[]),
  ...(entry.definitionId&&entry.category==='item'?[{rotulo:'Consultar definição original',icone:ExternalLink,acao:()=>onOpenContent({kind:'item',ref:entry.definitionId!})}]:[]),
  {rotulo:entry.category==='monster'?'Remover da campanha':'Excluir',icone:Trash2,perigo:true,acao:remove},
 ];
 const trilhaMestre=entry.category==='item'?nomesCategoria.item:`${nomesCategoria[entry.category]} / ${nomesRegistro[entry.category]}`;
 const botoes=master&&!cabecalhoDaFicha?<>
  <BotaoDeVisibilidade entry={entry} aoAbrir={()=>setGerenciando(true)}/>
  {!doc&&<button type="button" className="ficha-botao" aria-label={entry.category==='npc'?'Editar identidade':'Editar registro'} onClick={()=>setEdit(true)}><Pencil size={13} aria-hidden="true"/> {embutida&&entry.category==='npc'?'Editar identidade':'Editar'}</button>}
  {ficha&&<button type="button" className="btn-primary" onClick={()=>onOpenContent(ficha)}><ClipboardList size={14} aria-hidden="true"/> Ver ficha</button>}
  <MenuDeAcoes rotulo="Mais ações do registro" acoes={menu}/>
 </>:!master&&!previa&&!janela&&!cabecalhoDaFicha&&fixar.length?<MenuDeAcoes rotulo="Mais ações do registro" acoes={fixar}/>:undefined;
 const dialogos=<>
 {master&&gerenciando&&<JanelaDeConhecimento id={id} onFechar={()=>setGerenciando(false)} onSalvo={vinculos.reload}/>}
 {posse&&<JanelaDePosse id={id} onFechar={()=>setPosse(false)}/>}

 {escolhendo&&<Modal titulo={`Ficha de combate de ${entry.title}`} onFechar={()=>setEscolhendo(false)} largura={520}>
   <p className="muted">Reutiliza uma criatura do Bestiário ou criada nesta campanha. Os jogadores não recebem a ficha.</p>
   <SeletorMonstro rotulo="Bestiário" acao="Vincular" onEscolher={m=>{setEscolhendo(false);ficharNpc(m.id);}}/>
 </Modal>}
 {edit&&<EditorConhecimento entry={entry} category={entry.category} onDone={()=>{setEdit(false);vinculos.reload();data.refresh();}}/>}</>;
 const conteudo=<>
 {(error||acoes.error||vinculos.error)&&<Aviso erro t={error||acoes.error||vinculos.error!}/>}
 <VisaoRegistro entry={atual} mostrarPosse links={vinculos.links} rows={data.rows} onOpenContent={onOpenContent} trilha={master?trilhaMestre:nomesCategoria[entry.category]} acoes={botoes} privado={master} complemento={<>{(entry.category==='discovery'||entry.category==='item')&&<VinculosDoDiario entryId={id} onOpenContent={onOpenContent}/>}{complemento}</>}/>
 {dialogos}
</>;
 const janelaFicha=fichando&&<FichaDoNpc entry={entry} onFechar={()=>setFichando(false)} onOpenContent={onOpenContent}/>;
 const paginaIdentidade=<div className="content cd-page cd-record-page"><VoltarCompendio onOpenContent={onOpenContent}/>
 {conteudo}</div>;
 // jogador (e prévia): a mesma ficha de criatura do mestre, montada só com o que foi liberado
 if(entry.category==='monster'&&!semFicha&&(!master||previa)){
  const temTexto=!!(entry.description?.length||Object.keys(entry.fields??{}).some(k=>k!=='nickname'&&k!=='knownName')||vinculos.links.length);
  return naJanela(<div className="content cd-page cd-record-page"><VoltarCompendio onOpenContent={onOpenContent}/><CriaturaConhecida entry={atual} memoria={`conhecida:${entry.id}`}
   identidade={temTexto?<div className="ficha-embutida">{conteudo}</div>:undefined}/></div>);
 }
 const visto=apresentarNome(entry.title,alcunhaDoNpc(entry.fields),exibicaoDoNpc(entry.fields));
 const cabecalhoNpc=<CabecalhoFicha nome={visto.nome} onEditarRetrato={master?()=>setEdit(true):undefined} retrato={<span className="ficha-retrato"><ImagemRegistro entry={entry} tamanho={144} ampliar/><SeloDoRetrato entry={entry}/></span>} linhas={<>{visto.alcunha&&<p className="identidade-alcunha"><em>{visto.alcunha}</em></p>}{entry.fields?.occupation&&<p className="ficha-linha-origem">{entry.fields.occupation}</p>}</>} acoes={master?<><BotaoDeVisibilidade entry={entry} aoAbrir={()=>setGerenciando(true)}/><button type="button" className="ficha-botao" aria-label="Editar identidade" onClick={()=>setEdit(true)}><Pencil size={13} aria-hidden="true"/> Editar</button><MenuDeAcoes rotulo="Mais ações do NPC" acoes={menu}/></>:fixar.length?<MenuDeAcoes rotulo="Mais ações do NPC" acoes={fixar}/>:undefined}/>;
 if(npcDireto&&master&&!previa){const temFichaNpc=!!(entry.characterSheet||entry.combatDefinitionId),Ficha=entry.characterSheet?FichaDePersonagem:FichaDeCriaturaDoNpc;
  return naJanela(<><PaginaNpc entry={entry} identidade={<CartaEmbutidaContext.Provider value={null}>{conteudo}</CartaEmbutidaContext.Provider>} cabecalho={cabecalhoNpc} onOpenContent={onOpenContent} acoesRegistro={{olho:<BotaoDeVisibilidade entry={entry}/>,marcaDoRetrato:<SeloDoRetrato entry={entry}/>,editar:()=>setEdit(true),menu:[...(doc?[]:[{rotulo:'Editar identidade',icone:Pencil,acao:()=>setEdit(true)}]),...menu]}} dialogos={dialogos}
   ficha={temFichaNpc?<Suspense fallback={<Carregando texto="Carregando ficha…" forma="ficha"/>}><Ficha id={entry.id} onOpenContent={onOpenContent}/></Suspense>:null}/>{janelaFicha}</>);}
 return <>{paginaIdentidade}{janelaFicha}</>;
}

/** A narrativa privada da ficha (a mesma que a aba Identidade mostra), só para quem o servidor deixa ler a ficha. */
function NarrativaDoAventureiro({id}:{id:string}){
 const fichas=useFichas(),{lugares}=useLugaresDoPersonagem(id),versao=useVersaoRegistros();
 const [draft,setDraft]=useState<{id:string;story?:CharacterDraft['story']}>();
 useEffect(()=>{let vivo=true;if(fichas)void fichas.carregar(id).then(r=>{if(vivo&&r.ok&&r.data)setDraft({id,story:r.data.ficha.draft.story});},()=>{});return()=>{vivo=false;};},[fichas,id,versao]);
 if(draft?.id!==id)return null;
 return <section aria-label="Informações da ficha"><ConsultaIdentidade historia={historiaComLugares(draft.story??{},lugares)}/></section>;
}

/** A História que o mestre liberou do personagem que virou NPC (0095); sem a migração ou sem liberação, nada aparece. */
function HistoriaLiberada({id}:{id:string}){
 const ciclo=useCiclo(),versao=useVersaoRegistros();
 const [texto,setTexto]=useState<string|null>(null);
 useEffect(()=>{let vivo=true;void ciclo.lerHistoria(id).then(h=>{if(vivo)setTexto(h.texto);},()=>{});return()=>{vivo=false;};},[id,versao]);
 return texto?<section aria-label={ROTULO_PESSOA.history}><h2>{ROTULO_PESSOA.history}</h2><p className="cd-texto">{texto}</p></section>:null;
}

/** Identidade pública de um aventureiro: a mesma carta no Compêndio e na página inicial. É a projeção do personagem. */
export function IdentidadePagina({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const previa=useModoJogador().ativa;
 const janela=useNaCarta();
 const jogador=useJogadoresCampanha(),ciclo=useCiclo(),bancoDeNpcs=useBancoDeNpcs();
 const {items,loading,error}=useIdentidades(),{active}=useCampaigns(),{user}=useAuth(),api=useRegistros();const p=items.find(x=>x.id===id);
 const [detail,setDetail]=useState<{scope:string;owner?:string;card:PublicIdentityCard|null}>();const scope=`${user?.id}:${active?.campaign.id}:${id}`;
 useEffect(()=>{let alive=true;if(api&&active)void api.get(id).then(r=>{if(!alive)return;const reg=r.ok&&r.data?.campaignId===active.campaign.id?r.data:null;setDetail({scope,owner:reg?.ownerId,card:reg&&(reg.visibility==='campaign'||reg.ownerId===user?.id)?cartaoPublico(reg.meta):null});},()=>{if(alive)setDetail({scope,card:null});});return()=>{alive=false;};},[api,scope]);
 useEffect(()=>{if(p)registrarTitulo(id,p.nome);},[id,p?.nome]);
 // 0096: o estado vital liberado do personagem-NPC; sem a migração, segue "Vivo" como antes
 const [estadoNpc,setEstadoNpc]=useState<{id:string;estado:EstadoVitalidade|null}>();
 useEffect(()=>{let vivo=true;if(p?.situacao==='npc')void ciclo.lerEstado(id).then(e=>{if(vivo)setEstadoNpc({id,estado:e.disponivel?(e.estado as EstadoVitalidade|null):'vivo'});},()=>{});return()=>{vivo=false;};},[id,p?.situacao]);
 if(loading||(!!api&&detail?.scope!==scope))return <div className="content cd-page"><Carregando texto="Carregando identidade…"/></div>;
 const atual=detail?.scope===scope?detail:undefined,card=atual?.card??null;
 const visto=card?presentation(card):p?{nome:p.nome,alcunha:p.alcunha??null}:null;
 const podeFicha=!previa&&(active?.role==='mestre'||!!p?.meu||(!!atual?.owner&&atual.owner===user?.id));
 // quem está só no Compêndio saiu da página Personagens: a gestão continua acessível por aqui
 const gerencia=active?.role==='mestre'&&ciclo.disponivel;
 const fatos:Fato[]=(card?[['race',ROTULO_PESSOA.race,card.race],['class',ROTULO_PESSOA.class,card.characterClass],['level',ROTULO_PESSOA.level,card.level]]:[['race',ROTULO_PESSOA.race,null],['class',ROTULO_PESSOA.class,p?.classe],['level',ROTULO_PESSOA.level,p?.nivel!=null?String(p.nivel):null]])
  .flatMap(([k,rotulo,valor])=>valor?[{k:k!,rotulo:rotulo!,valor}]:[]);
 // o personagem-NPC não tem estado vital guardado (0 PV não é morte): enquanto o mestre não registrar outro, aparece como vivo, como os NPCs do registro
 if(p?.situacao==='npc'&&estadoNpc?.id===id&&estadoNpc.estado)fatos.push({k:'vitalStatus',rotulo:ROTULO_PESSOA.vitalStatus,valor:<RotuloVital estado={estadoNpc.estado}/>});
 const descricao=card?card.description:p?.descricao??'';
 // naturalidade, residência e função liberadas entram na mesma lista de fatos do NPC de registro
 if(card&&!podeFicha)fatos.push(...([['occupation',card.occupation],['birthplace',card.birthplace],['residence',card.residence]] as const).flatMap(([k,v])=>v?.trim()?[{k,rotulo:ROTULO_PESSOA[k],valor:v.trim()}]:[]));
 const pessoa:PessoaVista={companheiro:p?.situacao==='npc'&&ciclo.companheiroDe(id),fatos,secoes:descricao?[{k:'description',rotulo:ROTULO_PESSOA.description,conteudo:<p className="cd-texto">{descricao}</p>}]:[]};
 const naJanela=(filho:ReactNode)=>janela?<><BarraDaConsulta titulo={visto?.nome} controles={janela}/><NaCartaContext.Provider value={null}>{filho}</NaCartaContext.Provider></>:<>{filho}</>;
 // a origem do clique não muda a consulta: mestre e dono sempre veem a ficha (com a aba Identidade); os demais, a identidade autorizada
 if(podeFicha&&p&&p.situacao!=='compendio')return naJanela(<Suspense fallback={<Carregando texto="Carregando ficha…" forma="ficha"/>}><FichaDaConsulta id={id} onOpenContent={onOpenContent}/></Suspense>);
 const carta=!p||!visto?<Aviso t={error??'Identidade indisponível nesta campanha.'}/>:<Carta trilha={p.situacao==='npc'?'Personagens / NPC':p.situacao?'Personagens':'Personagens / Aventureiro'} nome={visto.nome} alcunha={visto.alcunha} rotulo={`Identidade pública de ${visto.nome}`}
   linha={[p.situacao!=='npc'&&jogador(atual?.owner)&&`Jogador: ${jogador(atual?.owner)}`].filter(Boolean).join(' · ')||undefined} imagem={<RetratoQuadrado src={card?card.imageUrl:p.retratoUrl} tipo="personagem" tamanho={128} ampliar={visto.nome}/>}
   acoes={gerencia||(active?.role==='mestre'&&bancoDeNpcs&&!previa)?<>{active?.role==='mestre'&&bancoDeNpcs&&<ControleVital noteId={id} acoes={gerencia?[{rotulo:"Gerenciar personagem",icone:Pencil,acao:()=>ciclo.gerenciar(id)}]:[]}/>}{gerencia&&!bancoDeNpcs&&<MenuDeAcoes rotulo="Ações da identidade" acoes={[{rotulo:"Gerenciar personagem",icone:Pencil,acao:()=>ciclo.gerenciar(id)}]}/>}</>:undefined}>
   <CorpoDePessoa pessoa={pessoa}>
   {p.situacao==='npc'&&!podeFicha&&<HistoriaLiberada id={id}/>}
   {active?.role==='mestre'&&!card&&p.nota&&<p className="muted">Identidade pública indisponível ({p.nota}).</p>}
   {podeFicha&&<NarrativaDoAventureiro id={id}/>}
   <RelacoesRegistro id={id} onOpenContent={onOpenContent}/>
   </CorpoDePessoa>
  </Carta>;
 return <div className="content cd-page"><VoltarCompendio onOpenContent={onOpenContent} label="Personagens"/>{carta}</div>;
}


/** Carta de uma criatura do catálogo. Com página na campanha, é a própria carta do registro. */
function CriaturaDoBestiario({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const data=useLinhasCampanha(true),{active}=useCampaigns();
 const entry=data.items.find(e=>e.category==='monster'&&e.systemId==='dnd5e-2014'&&e.definitionId===id&&e.registered!==false);
 const definicao=useDefinicao('monster',active?.role==='mestre'?id:undefined);
 useEffect(()=>{if(definicao&&!entry)registrarTitulo(regraSpec('bestiario',id).ref,definicao.nome);},[definicao?.nome]);
 if(entry)return <RegistroCompendioPagina id={entry.id} onOpenContent={onOpenContent}/>;
 const m=definicao?.kind==='monster'?definicao.monstro:undefined;
 return <div className="content cd-page"><VoltarCompendio onOpenContent={onOpenContent} label="Bestiário"/>
  {active?.role!=='mestre'?<Aviso t={data.loading?'Verificando conhecimento…':'Criatura não revelada nesta campanha.'}/>:!m?<Carregando texto="Carregando criatura…"/>
  :<Carta trilha="Bestiário / Criatura" nome={m.nome} linha={`${rotuloTipoCriatura(m.tipo)} · ${tamanhoDoTipo(m.tipo,m.tamanho)}`}
    imagem={<RetratoQuadrado src={imagemDoMonstro(id)} tipo="monstro" icone={iconeDeCriatura(rotuloTipoCriatura(m.tipo))} tamanho={128} ampliar={m.nome}/>}
    acoes={<><button type="button" className="btn-primary" onClick={()=>onOpenContent(monstroSpec(id,m.nome))}><ClipboardList size={14} aria-hidden="true"/> Ver ficha</button><RegistrarDescoberta category="monster" id={id} onOpenContent={onOpenContent}/></>}>
    <p className="muted">Esta criatura ainda não tem história registrada na campanha. Os jogadores não a veem.</p>
  </Carta>}</div>;
}

export function RegraPagina({refId,onOpenContent}:{refId:string;onOpenContent:(s:TabSpec)=>void}){
 const ref=lerRegra(refId);
 return ref?.category==='bestiario'?<CriaturaDoBestiario id={ref.id} onOpenContent={onOpenContent}/>:<RegraDoCatalogo refId={refId} onOpenContent={onOpenContent}/>;
}
function RegraDoCatalogo({refId,onOpenContent}:{refId:string;onOpenContent:(s:TabSpec)=>void}){
 const ref=lerRegra(refId),[loaded,setLoaded]=useState<{ref:string;cat:CategoriaDef<unknown>;item:unknown}>(),[error,setError]=useState('');
 useEffect(()=>{let alive=true;garantirSistemaDnd5e2014();const c=ref?categoria(DND5E_2014,ref.category) as CategoriaDef<unknown>|undefined:undefined;if(c)void carregarIndice(c).then(index=>{const item=index.itens.find(x=>c.idDe(x)===ref?.id);if(alive&&item){setLoaded({ref:refId,cat:c,item});registrarTitulo(refId,c.nomeDe(item));}else if(alive)setError('Regra não encontrada.');},()=>{if(alive)setError('Não foi possível carregar a regra.');});else setError('Referência de regra inválida.');return()=>{alive=false;};},[refId]);
 const current=loaded?.ref===refId?loaded:undefined;
 const visibilidade=useVisibilidadeDeItens();
 if(ref&&ref.category==='itens'&&!visibilidade.podeVer(ref.id))return <div className="content cd-page cd-rule-page"><Aviso t="Item não descoberto nesta campanha."/></div>;
 const Icone = current && iconeDeRegra(current.cat.id);
 return <div className="content cd-page cd-rule-page"><VoltarCompendio onOpenContent={onOpenContent}/>{current
  ? <Carta trilha={current.cat.rotulo} nome={current.cat.nomeDe(current.item)} rotulo={`Regra: ${current.cat.nomeDe(current.item)}`}
      imagem={Icone && <RetratoQuadrado icone={Icone} tamanho={44}/>}>
      <Detalhe cat={current.cat} item={current.item} onOpenContent={onOpenContent}/>
    </Carta>
  : error ? <Aviso erro t={error}/> : <Carregando texto="Carregando regra…"/>}</div>;
}
