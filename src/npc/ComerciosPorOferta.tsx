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
    {(parte === "tudo" || parte === "comercio") && <ComerciosPorOferta dados={dados} podeCriar={capacidadesDoLocal(tipo).comercio}/>}
    <ArmazenamentosDoLocal locationId={registro} nome={nome} tipo={tipo} ofertasAtivas={!!dados.lista} parte={parte}/>
  </>;
}

export function ComerciosPorOferta({ dados, podeCriar = true }: { dados: ReturnType<typeof useOfertasDoRegistro>; podeCriar?: boolean }) {
  const { contexto, lista, erro, recarregar } = dados;
  const registro=useConhecimento().items.find(i=>i.id===contexto?.registro);
  const armz=useArmazenamentos(registro?.category==='npc'?{noteId:registro.id}:{locationId:registro?.id});
  const [criadoArm,setCriadoArm]=useState<string>();
  const armazenamento=armz.lista.find(d=>d.id===criadoArm);
  const [aberto, abrir] = useState<string>(), [criando, criar] = useState(false);
  const [vinculando, vincular] = useState(false);
  const comercio = lista?.find(c => c.id === aberto);
  if (!contexto || !lista) return erro ? <Aviso erro t={erro}/> : null;
  if (!lista.length && !podeCriar) return null;
  return <section aria-label="Comércios" className="ficha-pilha">
    {lista.map(c => <button className="btn-secondary" key={c.id} onClick={() => abrir(c.id)}>{c.nome}</button>)}
    {podeCriar && <button className="btn-link" onClick={() => criar(true)}><Plus size={14}/> Criar comércio</button>}
    {podeCriar && <button className="btn-link" onClick={() => vincular(true)}>Vincular comércio</button>}
    {vinculando && <VincularComercio contexto={contexto} onFechar={() => vincular(false)} onSalvo={id => {
      vincular(false); abrir(id); recarregar();
    }}/>}
    {armazenamento&&<FichaDoDeposito armz={armz} d={armazenamento} onFechar={()=>setCriadoArm(undefined)}/>}
    {criando && armz.servicos && <JanelaDoArmazenamento armz={armz} finalidade="estoque" onFechar={()=>criar(false)} onCriado={id=>{setCriadoArm(id);armz.ler();}}/>}
    {criando && !armz.servicos && <EditarComercio contexto={contexto} onFechar={() => criar(false)} onSalvo={id => {
      criar(false); abrir(id); recarregar();
    }}/>}
    {comercio && <JanelaComercial key={comercio.id} contexto={contexto} comercio={comercio} onFechar={() => abrir(undefined)}/>}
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

function JanelaComercial({ contexto, comercio, onFechar }: { contexto: Contexto; comercio: ComercioPorOfertas; onFechar: () => void }) {
  const { api, cid } = contexto, nomeDe = useNomeDoItem(), { items: identidades } = useIdentidades();
  const [origens, setOrigens] = useState<OrigemComercial[]>();
  const [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const [consulta, consultar] = useState<OfertaDoInventario>();
  const [editar, setEditar] = useState(false), [venda, setVenda] = useState(false);
  const [precos, setPrecos] = useState<OfertaComOrigem[]>();
  const [rascunhos, setRascunhos] = useState<Record<string, EdicaoDeOferta>>(), [rev, setRev] = useState(0);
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
    <Modal titulo={comercio.nome} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={760}>
      <div className="ficha-pilha">
        <div className="row">
          <button className="btn-secondary" onClick={() => setEditar(true)}>Editar vínculos</button>
          <button className="btn-secondary" disabled={!origens?.length} onClick={() => setRascunhos({})}>Editar ofertas e preços</button>
        </div>
        <label>Inventário financeiro
          <select value={comercio.financeiro ?? ""} disabled={ocupado || !origens} onChange={e => {
            const financeiro = e.target.value || null;
            void executar(() => api.salvar(cid, { ...comercio, financeiro }));
          }}>
            <option value="">Sem pagamento automático</option>
            {(origens ?? []).map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        </label>
        {erro && <Aviso erro t={erro}/>}
        {!origens && !erro && <p role="status">Carregando inventários…</p>}
        {origens && !ofertas.length && <p>Nenhum exemplar disponível para venda.</p>}
        <BarraDeSelecao selecao={selecao} acoes={<><button className="btn-secondary" onClick={() => setPrecos(comOrigem.filter(i => selecao.marcado(i.oferta!)))}>Alterar preços</button><button className="btn-primary" onClick={() => setVenda(true)}>Vender</button></>}/>
        {origens?.filter(o => o.itens.some(i => i.oferta)).map(o => <section key={o.id} aria-label={o.nome}>
          <h3>{o.nome}</h3><ul className="ficha-itens lista">{o.itens.filter(i => i.oferta).map(i =>
            <CartaoDoExemplar key={i.oferta} item={i.exemplar} nome={nomeDe(i.exemplar)} imagem={<ImagemDoExemplar itemId={i.exemplar.itemId} baseItemId={i.exemplar.baseItemId} imageId={i.exemplar.imageId}/>}
              extra={<button type="button" className="btn-link oferta-preco" aria-label={`Preço de ${nomeDe(i.exemplar)}: ${textoDoPreco(preco(i.valor, i.moeda))}`} disabled={ocupado} onClick={() => setPrecos([{ ...i, origem: o.id }])}>{textoDoPreco(preco(i.valor, i.moeda))}</button>} onAbrir={() => consultar(i)} acoes={[{ rotulo: "Selecionar para venda", icone: Plus, acao: () => {
                if (selecao.ativa) selecao.alternar(i.oferta!); else selecao.definirVarios([i.oferta!], true);
              } }]} selecao={selecao.ativa ? { marcado: selecao.marcado(i.oferta!), onAlternar: () => selecao.alternar(i.oferta!) } : undefined}/>)}</ul>
        </section>)}
      </div>
    </Modal>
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
    {venda && <JanelaMovimentacao modo="venda" origem={comercio.nome} emLote semPagamento={!comercio.financeiro} rotuloContraparte="Personagem"
      contrapartes={identidades.filter(i => i.id !== comercio.financeiro).map(i => ({ id: i.id, nome: i.nome }))}
      linhas={ofertas.filter(i => selecao.marcado(i.oferta!)).map(i => ({
        chave: i.oferta!, nome: nomeDe(i.exemplar), disponivel: i.exemplar.quantity, quantidade: 1,
        imagem: <ImagemDoExemplar itemId={i.exemplar.itemId} baseItemId={i.exemplar.baseItemId} imageId={i.exemplar.imageId}/>,
        preco: preco(i.valor, i.moeda) ?? precoDoCatalogo(i.exemplar.itemId) ?? { v: 0, u: "gp" },
      }))}
      onConfirmar={async (pedido, operacao) => {
        await api.vender(cid, comercio, pedido.contraparte, pedido.linhas.map(l => ({ oferta: l.chave, quantidade: l.quantidade, valor: l.preco?.v, moeda: l.preco?.u })), pedido.pagar, operacao);
        selecao.limpar(); setVenda(false); avisarConhecimento(); setRev(n => n + 1);
      }} onFechar={() => setVenda(false)}/>}
  </>;
}
