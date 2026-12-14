import {ServicosDoComercio,ImportarModeloComercial} from './ServicosComerciais';
import {CabecalhoDoInventario,FiltrosDoInventario,filtrarItens} from '../itens/CabecalhoDoInventario';
import {ordenarItens,useOrdemDoInventario} from '../itens/ordenacao';
import {MenuDeAcoes} from '../ui/MenuDeAcoes';
import {useConfirmar} from '../ui/Confirmar';
import {SeletorDeImagem} from '../itens/CamposDeItem';
import {JanelaAdicionarItem,type ItemParaAdicionar} from '../itens/JanelaAdicionarItem';
import {Store,Trash2,Pencil,Package} from 'lucide-react';
import {useAbrirEmAba} from '../abrirEmAba';
import {useContext} from 'react';
import {VoltarPaginaContext} from '../voltarPagina';
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { capacidadesDoLocal } from "../compendio/campos";
import { useIdentidades } from "../compendio/consulta";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento, type ApiComercial, type ComercioPorOfertas, type EdicaoDeOferta, type OfertaDoInventario, type OrigemComercial } from "../compendio/conhecimento";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { FichaDoExemplar } from "../itens/FichaDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaPersonalizar, comPersonalizacao } from "../itens/PersonalizarExemplar";
import { naoIdentificado } from "../itens/exemplar";
import { EntregaComercial, useEntregaComercial } from "./EntregaComercial";
import { JanelaMovimentacao, SeletorDeMoeda } from "../itens/Movimentacao";
import { Modal } from "../ui/Modal";
import { BarraDeSelecao, useSelecaoDe } from "../ui/SelecaoMultipla";
import { JanelaDePrecos, type OfertaComOrigem } from "./PrecosEmLote";
import { useArmazenamentos, JanelaDoArmazenamento, FichaDoDeposito, ArmazenamentosDoLocal, type ParteDoLocal, precoDoCatalogo, textoDoPreco, useNomeDoItem, type Preco } from "./Comercio";

const erroDe = (e: unknown) => e instanceof Error ? e.message : "Não foi possível concluir a operação.";
type Contexto = { api: ApiComercial; cid: string; registro: string };

export function useOfertasDoRegistro(registro: string) {
  const api = useCodexApi()?.comercioPorOfertas;
  const { active } = useCampaigns(), cid = active?.campaign.id;
  const contexto = registro && api && cid && active?.role === "mestre" ? { api, cid, registro } : undefined;
  const [resultado, setResultado] = useState<{ cid: string; registro: string; lista?: ComercioPorOfertas[]; erro?: string }>();
  const [rev, atualizar] = useState(0);
  const recarregar = useCallback(() => atualizar(n => n + 1), []);
  const mestre = active?.role === "mestre";
  useEffect(() => {
    if (!api || !cid || !mestre || !registro) return;
    let vigente = true;
    void api.listar(cid, registro).then(lista => { if (vigente) setResultado({ cid, registro, lista }); },
      e => { if (vigente) setResultado({ cid, registro, erro: erroDe(e) }); });
    return () => { vigente = false; };
  }, [api, cid, mestre, registro, rev]);
  useEffect(() => {
    window.addEventListener(EVENTO_CODEX, recarregar);
    return () => window.removeEventListener(EVENTO_CODEX, recarregar);
  }, [recarregar]);
  const atual = contexto && resultado?.cid === cid && resultado?.registro === registro ? resultado : undefined;
  return { contexto, lista: atual?.lista, erro: atual?.erro, recarregar };
}

export function ComercioEInventarioDoLocal({ registro, nome, tipo, parte = "tudo" }: { registro: string; nome: string; tipo?: string; parte?: ParteDoLocal }) {
  const dados = useOfertasDoRegistro(registro);
  return <>
    {(parte === "tudo" || parte === "comercio") && <ComercioUnificado registro={registro} nome={nome} podeCriar={capacidadesDoLocal(tipo).comercio}/>}
    {parte!=='comercio'&&<ArmazenamentosDoLocal locationId={registro} nome={nome} tipo={tipo} ofertasAtivas={!!dados.lista} parte={parte}/>}
  </>;
}

export function ComerciosPorOferta({ dados, podeCriar = true }: { dados: ReturnType<typeof useOfertasDoRegistro>; podeCriar?: boolean }) {
  const { contexto, lista, erro, recarregar } = dados;
  const registro=useConhecimento().items.find(i=>i.id===contexto?.registro);
  const armz=useArmazenamentos(registro?.category==='npc'?{noteId:registro.id}:{locationId:registro?.id});
  const [,setCriadoArm]=useState<string>();
  const [aberto, abrir] = useState<string>(), [criando, criar] = useState(false);
  const [vinculando, vincular] = useState(false);
  const comercio = lista?.find(c => c.id === aberto)??lista?.[0];
  if (!contexto || !lista) return erro ? <Aviso erro t={erro}/> : null;
  if (!lista.length && !podeCriar) return null;
  return <section aria-label="Comércios" className="ficha-pilha">
    {lista.length>1&&<label>Comércio<select value={comercio?.id??''} onChange={e=>abrir(e.target.value)}>{lista.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
    {podeCriar && <button className="btn-link" onClick={() => criar(true)}><Plus size={14}/> Criar comércio</button>}
    {podeCriar && <button className="btn-link" onClick={() => vincular(true)}>Vincular comércio</button>}
    {vinculando && <VincularComercio contexto={contexto} onFechar={() => vincular(false)} onSalvo={id => {
      vincular(false); abrir(id); recarregar();
    }}/>}

    {criando && armz.servicos && <JanelaDoArmazenamento armz={armz} finalidade="estoque" onFechar={()=>criar(false)} onCriado={id=>{setCriadoArm(id);armz.ler();}}/>}
    {criando && !armz.servicos && <EditarComercio contexto={contexto} onFechar={() => criar(false)} onSalvo={id => {
      criar(false); abrir(id); recarregar();
    }}/>}
    {comercio && <JanelaComercial emPagina key={comercio.id} contexto={contexto} comercio={comercio} onFechar={() => abrir(undefined)}/>}
  </section>;
}

function VincularComercio({ contexto: { api, cid, registro }, onFechar, onSalvo }: {
  contexto: Contexto; onFechar: () => void; onSalvo: (id: string) => void;
}) {
  const [lista, setLista] = useState<ComercioPorOfertas[]>();
  const [escolhido, setEscolhido] = useState(""), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vigente = true;
    void api.listar(cid, null).then(l => { if (vigente) setLista((l ?? []).filter(c => !c.vinculos.includes(registro))); },
      e => { if (vigente) setErro(erroDe(e)); });
    return () => { vigente = false; };
  }, [api, cid, registro]);
  const atual = lista?.find(c => c.id === escolhido);
  const salvar = async () => {
    if (!atual) return;
    setErro(""); setOcupado(true);
    try {
      const id = await api.salvar(cid, { ...atual, vinculos: [...atual.vinculos, registro] });
      avisarConhecimento(); onSalvo(id);
    } catch (e) { setErro(erroDe(e)); } finally { setOcupado(false); }
  };
  return <Modal titulo="Vincular comércio" onFechar={onFechar} ocupado={ocupado}
    acoes={<button className="btn-primary" disabled={!atual || ocupado} onClick={() => void salvar()}>Vincular</button>}>
    {lista?.length ? <label>Comércio<select value={escolhido} onChange={e => setEscolhido(e.target.value)}>
      <option value="">Escolher…</option>
      {lista.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
    </select></label> : !erro && <p role="status">{lista ? "Nenhum comércio disponível." : "Carregando comércios…"}</p>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

function EditarComercio({ contexto: { api, cid, registro }, comercio, onFechar, onSalvo }: {
  contexto: Contexto; comercio?: ComercioPorOfertas; onFechar: () => void; onSalvo: (id: string) => void;
}) {
  const [nome, setNome] = useState(comercio?.nome ?? ""), [busca, setBusca] = useState("");
  const [vinculos, setVinculos] = useState(comercio?.vinculos ?? [registro]);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const { items } = useConhecimento();
  const candidatos = items.filter(i => i.category === "npc" || (i.category === "location" && capacidadesDoLocal(i.fields?.type).comercio));
  const salvar = async () => {
    setErro(""); setOcupado(true);
    try {
      // O saldo pode ser escolhido depois de gravar os vínculos e de conhecer as origens disponíveis.
      const mesmos = vinculos.length === comercio?.vinculos.length && vinculos.every(id => comercio?.vinculos.includes(id));
      const id = await api.salvar(cid, { id: comercio?.id ?? null, nome: nome.trim(), version: comercio?.version ?? 0,
        vinculos, financeiro: mesmos ? comercio?.financeiro ?? null : null });
      avisarConhecimento(); onSalvo(id);
    } catch (e) { setErro(erroDe(e)); } finally { setOcupado(false); }
  };
  return <Modal titulo={comercio ? "Editar comércio" : "Novo comércio"} onFechar={onFechar} ocupado={ocupado}
    acoes={<button className="btn-primary" disabled={ocupado || !nome.trim() || (!comercio && !vinculos.length)} onClick={() => void salvar()}>Salvar</button>}>
    <label>Nome<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)}/></label>
    <label>Pesquisar NPC ou local<input type="search" value={busca} onChange={e => setBusca(e.target.value)}/></label>
    <fieldset><legend>Vínculos do comércio</legend>
      {candidatos.filter(i => vinculos.includes(i.id) || i.title.toLocaleLowerCase().includes(busca.trim().toLocaleLowerCase())).map(i => <label className="mov-pagar" key={i.id}>
        <input type="checkbox" checked={vinculos.includes(i.id)} onChange={e => setVinculos(e.target.checked ? [...vinculos, i.id] : vinculos.filter(id => id !== i.id))}/>{i.title}
      </label>)}
    </fieldset>
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

function JanelaComercial({ contexto, comercio, onFechar, emPagina=false }: { contexto: Contexto; comercio: ComercioPorOfertas; onFechar: () => void; emPagina?:boolean }) {
  const principal=useCodexApi(),armz=useArmazenamentos({}),[storage,setStorage]=useState<string>(),[importando,setImportando]=useState(false),[adicionando,setAdicionando]=useState(false),[imagem,setImagem]=useState(false),[confirmacao,pedir]=useConfirmar();
  const d=armz.lista.find(d=>d.id===storage);
  useEffect(()=>{let vivo=true;if(armz.servicosV2&&principal?.servicosComerciais)void principal.servicosComerciais.preparar(contexto.cid,comercio.id).then(id=>{if(vivo){setStorage(id);armz.ler();avisarConhecimento();}},e=>{if(vivo)setErro(erroDe(e));});return()=>{vivo=false;};},[armz.servicosV2,comercio.id,principal]);
  const nav=useAbrirEmAba();
  useEffect(()=>{if(!emPagina&&nav.disponivel){nav.navegar({kind:'comercio',ref:comercio.id,title:comercio.nome});onFechar();}},[comercio.id,emPagina,nav.disponivel]);
  const { api, cid } = contexto, nomeDe = useNomeDoItem(), { items: identidades } = useIdentidades();
  const [origens, setOrigens] = useState<OrigemComercial[]>();
  const [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const [consulta, consultar] = useState<OfertaDoInventario>();
  const [personalizandoOferta, setPersonalizandoOferta] = useState<OfertaComOrigem>();
  const entrega = useEntregaComercial(), [coletiva, setColetiva] = useState(false);
  const [editar, setEditar] = useState(false), [venda, setVenda] = useState(false);
  const [precos, setPrecos] = useState<OfertaComOrigem[]>();
  const [rascunhos, setRascunhos] = useState<Record<string, EdicaoDeOferta>>(), [rev, setRev] = useState(0);
  const [busca,setBusca]=useState(''),[vista,setVista]=useState<'lista'|'grade'>('lista'),[aba,setAba]=useState('produtos');
  const [filtro,setFiltro]=useState('todos'),[ordem,setOrdem]=useOrdemDoInventario('comercio-ofertas');
  const ofertas = (origens ?? []).flatMap(o => o.itens.filter(i => i.oferta !== null));
  const selecao = useSelecaoDe(ofertas.map(i => i.oferta!), comercio.id);
  useEffect(() => {
    let vigente = true;
    void api.inventarios(cid, comercio.id).then(l => { if (vigente) setOrigens(l); }, e => { if (vigente) setErro(erroDe(e)); });
    return () => { vigente = false; };
  }, [api, cid, comercio.id, comercio.version, rev]);
  const executar = async (fn: () => Promise<unknown>) => {
    setErro(""); setOcupado(true);
    try { await fn(); avisarConhecimento(); setRev(n => n + 1); return true; }
    catch (e) { setErro(erroDe(e)); return false; }
    finally { setOcupado(false); }
  };
  const comOrigem = (origens ?? []).flatMap(o => o.itens.filter(i => i.oferta !== null).map(i => ({ ...i, origem: o.id })));
  const preco = (valor: number | null, moeda: Preco["u"] | null) => valor === null || moeda === null ? undefined : { v: valor, u: moeda };
  return <>
    {confirmacao}
    <Modal pagina={emPagina} semVoltar={emPagina} titulo={comercio.nome} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={760}>
      <div className="ficha-pilha">
        <div className="row"><button className="btn-secondary" onClick={()=>setEditar(true)}>Editar</button><MenuDeAcoes rotulo={`Ações de ${comercio.nome}`} acoes={[{rotulo:'Importar modelo comercial',icone:Store,desabilitada:!d,acao:()=>setImportando(true)},{rotulo:'Imagem do comércio',icone:Pencil,desabilitada:!d,acao:()=>setImagem(true)},{rotulo:'Excluir comércio',icone:Trash2,desabilitada:!armz.servicosV2,perigo:true,acao:()=>pedir({titulo:'Excluir comércio',texto:'Excluir este comércio, serviços e o estoque próprio? Mercadorias dos recipientes e pertences pessoais vinculados, NPCs e locais serão preservados.',acao:'Excluir',perigo:true,fazer:async()=>{if(await executar(()=>principal!.servicosComerciais!.excluirComercio(cid,comercio)))onFechar();}})}]}/></div>
        <nav className="ficha-subnav" aria-label="Áreas do comércio"><button type="button" className={aba==='produtos'?'active':''} onClick={()=>setAba('produtos')}>Produtos</button><button type="button" className={aba==='servicos'?'active':''} onClick={()=>setAba('servicos')}>Serviços</button></nav>
        {entrega && d?.services?.length ? <button type="button" className="btn-secondary" onClick={() => setColetiva(true)}>Montar pedido</button> : null}
        {aba==='servicos'&&(d?<ServicosDoComercio armz={armz} d={d}/>:<p>Serviços deste comércio antigo requerem a atualização 0064 do banco.</p>)}
        <div hidden={aba!=='produtos'} className="ficha-pilha">
        <div className="row">
          <button className="btn-primary" disabled={!d} onClick={()=>setAdicionando(true)}>Adicionar produtos</button>
          <button className="btn-secondary" disabled={!origens?.length} onClick={() => setRascunhos({})}>Disponibilizar itens e editar preços</button>
        </div>
        <label>Receber pagamentos em
          <select value={comercio.financeiro ?? ""} disabled={ocupado || !origens} onChange={e => {
            const financeiro = e.target.value || null;
            void executar(() => api.salvar(cid, { ...comercio, financeiro }));
          }}>
            <option value="">Escolher destinatário do pagamento…</option>
            {(origens ?? []).map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        </label>
        {erro && <Aviso erro t={erro}/>}
        {!origens && !erro && <p role="status">Carregando inventários…</p>}
        {origens && !ofertas.length && <p>Nenhum item está à venda. Use “Disponibilizar itens e editar preços” para escolher mercadorias dos inventários e recipientes vinculados.</p>}
        <CabecalhoDoInventario titulo="Mercadorias" vista={vista} onVista={setVista} ordem={ordem} onOrdem={setOrdem} semOrdens={['novos','equipados']}/>
        <FiltrosDoInventario itens={ofertas.map(i=>i.exemplar)} texto={busca} onTexto={setBusca} filtro={filtro} onFiltro={setFiltro}/>
        <BarraDeSelecao selecao={selecao} acoes={<><button className="btn-secondary" onClick={() => setPrecos(comOrigem.filter(i => selecao.marcado(i.oferta!)))}>Alterar preços</button><button className="btn-primary" onClick={() => setVenda(true)}>Vender</button>{entrega && <button className="btn-secondary" onClick={() => setColetiva(true)}>Entrega coletiva</button>}</>}/>
        {origens?.filter(o => o.itens.some(i => i.oferta)).map(o => <section key={o.id} aria-label={o.nome}>
          <h3>{o.nome}</h3><ul className={`ficha-itens ${vista}`}>{ordenarItens(filtrarItens(o.itens.filter(i=>i.oferta).map(i=>({...i.exemplar,ofertaOriginal:i})),{texto:busca,filtro,nome:nomeDe,documento:()=>undefined}),ordem,{nome:nomeDe}).map(({ofertaOriginal:i}) =>
            <CartaoDoExemplar comercial key={i.oferta} item={i.exemplar} ilimitado={i.unlimited} nome={nomeDe(i.exemplar)} imagem={<ImagemDoExemplar itemId={i.exemplar.itemId} baseItemId={i.exemplar.baseItemId} imageId={i.exemplar.imageId}/>}
              extra={<button type="button" className="btn-link oferta-preco" aria-label={`Preço de ${nomeDe(i.exemplar)}: ${textoDoPreco(preco(i.valor, i.moeda))}`} disabled={ocupado} onClick={() => setPrecos([{ ...i, origem: o.id }])}>{textoDoPreco(preco(i.valor, i.moeda))}</button>} onAbrir={() => consultar(i)} acoes={[...(armz.servicosV2?[{rotulo:i.unlimited?'Estoque controlado':'Disponibilidade ilimitada',icone:Package,acao:()=>void executar(()=>principal!.servicosComerciais!.ilimitado(cid,comercio.id,i.oferta!,!i.unlimited))}]:[]),...(!naoIdentificado(i.exemplar) && armz.lista.some(d => d.id === o.id) ? [{ rotulo: "Personalizar exemplar", icone: Pencil, acao: () => setPersonalizandoOferta({ ...i, origem: o.id }) }] : []),{ rotulo: "Selecionar para venda", icone: Plus, acao: () => {
                if (selecao.ativa) selecao.alternar(i.oferta!); else selecao.definirVarios([i.oferta!], true);
              } }]} selecao={selecao.ativa ? { marcado: selecao.marcado(i.oferta!), onAlternar: () => selecao.alternar(i.oferta!) } : undefined}/>)}</ul>
        </section>)}
        </div>
      </div>
    </Modal>
    {importando&&d&&<ImportarModeloComercial armz={armz} d={d} onFechar={()=>setImportando(false)}/>}
    {imagem&&d&&<Modal titulo="Imagem do comércio" onFechar={()=>setImagem(false)}><SeletorDeImagem imagem={d.image??undefined} lado={320} onChange={v=>void armz.executar(()=>principal!.imagemDoDeposito!(cid,d.id,v??null)).then(ok=>{if(ok)setImagem(false);})}/></Modal>}
    {adicionando&&d&&<JanelaAdicionarItem titulo="Adicionar produtos" onFechar={()=>setAdicionando(false)} onAdicionar={async(lista:ItemParaAdicionar[])=>{const items=lista.map(({nome,...i})=>({...i,id:crypto.randomUUID(),equipped:false,origin:'acquired' as const}));const prices=Object.fromEntries(items.flatMap(i=>{const p=precoDoCatalogo(i.itemId);return p?[[i.id,p]]:[];}));const ok=await armz.executar(()=>principal!.servicosComerciais!.importar(cid,d,{items,prices,services:[],unlimited:[]}));if(ok)setAdicionando(false);return ok;}}/>}
    {consulta && <Modal titulo={nomeDe(consulta.exemplar)} onFechar={() => consultar(undefined)}><FichaDoExemplar item={consulta.exemplar} imagem={<ImagemDoExemplar itemId={consulta.exemplar.itemId} baseItemId={consulta.exemplar.baseItemId} imageId={consulta.exemplar.imageId} proprio={(consulta.exemplar as { proprio?: import('../itens/proprio').DadosProprios }).proprio}/>}/></Modal>}
    {editar && <EditarComercio contexto={contexto} comercio={comercio} onSalvo={() => setEditar(false)} onFechar={() => setEditar(false)}/>}
    {rascunhos && <Modal titulo="Editar ofertas e preços" ocupado={ocupado} onFechar={() => setRascunhos(undefined)} largura={740}
      acoes={<button className="btn-primary" disabled={ocupado || !Object.keys(rascunhos).length} onClick={() => void executar(() => api.ofertar(cid, comercio, Object.values(rascunhos)))
        .then(ok => { if (ok) setRascunhos(undefined); })}>Salvar ofertas</button>}>
      {origens?.filter(o => o.itens.length).map(o => <fieldset key={o.id}><legend>{o.nome}</legend>
        {o.itens.map(i => {
          const chave = JSON.stringify([o.id, i.exemplar.id]), nome = nomeDe(i.exemplar);
          const r = rascunhos[chave] ?? { origem: o.id, exemplar: i.exemplar.id, disponivel: !!i.oferta, valor: i.valor, moeda: i.moeda };
          const ajustar = (diff: Partial<EdicaoDeOferta>) => setRascunhos(atuais => ({ ...atuais, [chave]: { ...r, ...diff } }));
          return <div key={chave} className="row">
            <label className="mov-pagar"><input type="checkbox" checked={r.disponivel} onChange={e => ajustar({ disponivel: e.target.checked })}/>{nome}</label>
            {r.disponivel && <><label>Preço de {nome}<input type="number" min={0} max={999999999} value={r.valor ?? ""}
              onChange={e => { const n = e.target.valueAsNumber; ajustar(Number.isInteger(n) && n >= 0 && n <= 999999999
                ? { valor: n, moeda: r.moeda ?? "gp" } : { valor: null, moeda: null }); }}/></label>
              {r.valor !== null && <SeletorDeMoeda valor={r.moeda ?? "gp"} rotulo={`Moeda de ${nome}`} onChange={moeda => ajustar({ moeda })}/>}</>}
          </div>;
        })}
      </fieldset>)}
      {erro && <Aviso erro t={erro}/>}
    </Modal>}
    {precos && <JanelaDePrecos titulo={precos.length === 1 ? `Preço de ${nomeDe(precos[0].exemplar)}` : `Preços de ${precos.length} ofertas`} ofertas={precos} ocupado={ocupado} erro={erro}
      onFechar={() => setPrecos(undefined)} onSalvar={linhas => void executar(() => api.ofertar(cid, comercio, linhas)).then(ok => { if (ok) { setPrecos(undefined); selecao.limpar(); } })}/>}
    {personalizandoOferta && <JanelaPersonalizar item={personalizandoOferta.exemplar} onFechar={() => setPersonalizandoOferta(undefined)} onSalvar={v => {
      const origem = armz.lista.find(x => x.id === personalizandoOferta.origem);
      if (!origem || !principal?.conteudoDoDeposito) return;
      void executar(() => principal.conteudoDoDeposito!(cid, origem,
        origem.items.map(x => x.id === personalizandoOferta.exemplar.id ? comPersonalizacao(x, v) : x), origem.prices))
        .then(ok => { if (ok) { setPersonalizandoOferta(undefined); armz.ler(); } });
    }}/>}
    {coletiva && <EntregaComercial cid={cid} origem={{ comercio: comercio.id, version: comercio.version }}
      servicos={d?.services ?? []}
      pessoas={identidades.map(i => ({ id: i.id, nome: i.nome }))}
      itens={ofertas.filter(i => selecao.marcado(i.oferta!)).map(i => ({
        item: i.oferta!, itemId: i.exemplar.itemId, baseItemId: i.exemplar.baseItemId, imageId: i.exemplar.imageId, nome: nomeDe(i.exemplar), disponivel: i.unlimited ? Infinity : i.exemplar.quantity,
        preco: preco(i.valor, i.moeda) ?? precoDoCatalogo(i.exemplar.itemId) ?? undefined,
      }))}
      aoFechar={() => setColetiva(false)} aoEntregar={() => { selecao.limpar(); setColetiva(false); setRev(n => n + 1); }}/>
    }
    {venda && <JanelaMovimentacao modo="venda" origem={comercio.nome} emLote rotuloContraparte="Personagem"
      contrapartes={identidades.filter(i => i.id !== comercio.financeiro).map(i => ({ id: i.id, nome: i.nome }))}
      linhas={ofertas.filter(i => selecao.marcado(i.oferta!)).map(i => ({
        chave: i.oferta!, nome: nomeDe(i.exemplar), disponivel: i.unlimited?Infinity:i.exemplar.quantity, quantidade: 1,
        imagem: <ImagemDoExemplar itemId={i.exemplar.itemId} baseItemId={i.exemplar.baseItemId} imageId={i.exemplar.imageId}/>,
        preco: preco(i.valor, i.moeda) ?? precoDoCatalogo(i.exemplar.itemId) ?? { v: 0, u: "gp" },
      }))}
      onConfirmar={async (pedido, operacao) => {
        let atual=comercio;
        if(pedido.pagar&&!atual.financeiro){const financeiro=origens?.find(o=>o.id!==pedido.contraparte)?.id;if(!financeiro)throw Error('Não há destinatário para o pagamento.');await api.salvar(cid,{...atual,financeiro});atual={...atual,financeiro,version:atual.version+1};}
        await api.vender(cid, atual, pedido.contraparte, pedido.linhas.map(l => ({ oferta: l.chave, quantidade: l.quantidade, valor: l.preco?.v, moeda: l.preco?.u })), pedido.pagar, operacao);
        selecao.limpar(); setVenda(false); avisarConhecimento(); setRev(n => n + 1);
      }} onFechar={() => setVenda(false)}/>}
  </>;
}

export function ComercioPorOfertaPagina({id}:{id:string}){
 const api=useCodexApi()?.comercioPorOfertas,{active}=useCampaigns(),voltar=useContext(VoltarPaginaContext);
 const [lista,setLista]=useState<ComercioPorOfertas[]>(),[erro,setErro]=useState('');
 useEffect(()=>{let vivo=true;const ler=()=>{if(api&&active?.role==='mestre')void api.listar(active.campaign.id,null).then(l=>{if(vivo)setLista(l);},e=>{if(vivo)setErro(erroDe(e));});};ler();window.addEventListener(EVENTO_CODEX,ler);return()=>{vivo=false;window.removeEventListener(EVENTO_CODEX,ler);};},[api,active?.campaign.id,active?.role]);
 if(active?.role!=='mestre'||!api)return <p>Sem permissão.</p>;
 const comercio=lista?.find(c=>c.id===id);if(!comercio)return <p role="status">{erro||(!lista?'Carregando comércio…':'Comércio indisponível.')}</p>;
 return <JanelaComercial emPagina contexto={{api,cid:active.campaign.id,registro:comercio.vinculos[0]??''}} comercio={comercio} onFechar={()=>voltar?.()}/>;
}

/** UMA interface para os estoques novos e as ofertas antigas, sem copiar mercadorias de suas origens. */
export function ComercioUnificado({registro,nome,podeCriar=true}:{registro:string;nome:string;podeCriar?:boolean}){
 const entrada=useConhecimento().items.find(e=>e.id===registro),dados=useOfertasDoRegistro(registro),armz=useArmazenamentos(entrada?.category==='npc'?{noteId:registro}:{locationId:registro});
 const [escolha,setEscolha]=useState(''),[criando,setCriando]=useState(false);
 const estoques=armz.lista.filter(d=>d.kind==='estoque'&&!d.offer_commerce),legados=dados.lista??[];
 const opcoes=[...estoques.map(d=>({id:'s:'+d.id,nome:d.name})),...legados.map(c=>({id:'c:'+c.id,nome:c.nome}))];
 const id=opcoes.some(x=>x.id===escolha)?escolha:opcoes[0]?.id,d=estoques.find(d=>'s:'+d.id===id),c=legados.find(c=>'c:'+c.id===id);
 return <section className="ficha-pilha" aria-label={`Comércios de ${nome}`}><div className="row">{opcoes.length>1&&<label>Comércio<select value={id} onChange={e=>setEscolha(e.target.value)}>{opcoes.map(o=><option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>}{podeCriar&&<button type="button" className="btn-primary" onClick={()=>setCriando(true)}>Criar comércio</button>}</div>
  {!opcoes.length&&<p role="status">Nenhum comércio cadastrado.</p>}
  {d&&<FichaDoDeposito key={d.id} emPagina embutido armz={armz} d={d} onFechar={()=>setEscolha('')}/>}
  {c&&dados.contexto&&<JanelaComercial key={c.id} emPagina contexto={dados.contexto} comercio={c} onFechar={()=>{setEscolha('');dados.recarregar();}}/>}
  {criando&&<JanelaDoArmazenamento armz={armz} finalidade="estoque" onFechar={()=>setCriando(false)} onCriado={id=>setEscolha('s:'+id)}/>}
  {dados.erro&&<Aviso erro t={dados.erro}/>}
 </section>;
}
