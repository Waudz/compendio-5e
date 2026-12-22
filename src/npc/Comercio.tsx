import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { focoAutomatico } from "../ui/focoAutomatico";
import {useAbrirEmAba} from '../abrirEmAba';
import { MODELOS_COMERCIAIS, prepararModelo, type Servico } from './modelosComerciais';
import { ImportarModeloComercial, ServicosDoComercio } from './ServicosComerciais';
import { Carregando } from '../ui/Carregando';
import { capacidadesDoLocal } from '../compendio/campos';
import { nomeDeExibicao } from "../rules/nome-exibicao";
// Armazenamentos do mestre (0033/0040): comércios (estoque à venda) e recipientes (baú, cofre, barril…).
// Um armazenamento é um registro independente, com NPC e local opcionais; o NPC e o local leem as MESMAS linhas, então o estoque é um só.
// Só o mestre. Item e dinheiro mudam juntos no servidor.
import { ordenarItens, precoEmCobre, useOrdemDoInventario } from "../itens/ordenacao";
import { CabecalhoDoInventario, filtrarItens, FiltrosDoInventario, type FiltroInv, type VistaInv } from "../itens/CabecalhoDoInventario";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Eye, HandCoins, Share2, Images, Link2, Package, Pencil, Plus, Store, Tag, Trash2, Unlink } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from "../compendio/conhecimento";
import { SeletorDeImagem } from "../itens/CamposDeItem";
import { FichaDeRecipiente } from "../ui/FichaDeRecipiente";
import { RetratoQuadrado } from "../RetratoCombate";
import { useExemplares } from "../compendio/exemplares";
import { useIdentidades } from "../compendio/consulta";
import { ImagemDoDocumento, LeitorDocumento, useDocumentoDoExemplar } from "../documentos/Leitor";
import type { Documento } from "../compendio/conhecimento";
import { srdItem } from "../catalogue/srd-2014-items";
import { nomeIdentificado } from "../itens/identificacao";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaDeImagensDoItem, useGaleriaDeItens } from "../itens/GaleriaDoItem";
import { JanelaPersonalizar, comPersonalizacao } from "../itens/PersonalizarExemplar";
import { naoIdentificado } from "../itens/exemplar";
import { itemDaGaleria } from "../itens/imagensDeItens";
import { JanelaAdicionarItem, type ItemParaAdicionar } from "../itens/JanelaAdicionarItem";
import { Quantidade } from "../itens/Entrega";
import { EntregaComercial, useEntregaComercial } from "./EntregaComercial";
import { JanelaMovimentacao, SeletorDeMoeda, type LinhaMov, type ModoMov, type PedidoMov } from "../itens/Movimentacao";
import { BarraDeSelecao, MarcaDeSelecao, useSelecaoDe } from "../ui/SelecaoMultipla";
import { CartaoMoedas } from "../moedas/CartaoMoedas";
import { type ChaveMoeda } from "../moedas/moedas";
import { useDenominacoesDaCampanha, useMoedasDaCampanha } from "../RegistrosContext";
import { Modal } from "../ui/Modal";
import { useConfirmar } from "../ui/Confirmar";
import { MenuDeAcoes, type AcaoDeMenu } from "../ui/MenuDeAcoes";
import { avisarSucesso } from "../ui/aviso";
import { Aviso } from "../Diario";
import type { ItemDeNpc, InventarioDeNpc } from "./InventarioNpc";
import { JanelaDoExemplar } from "../itens/JanelaDoExemplar";
import "./comercio.css";

export type Preco = { v: number; u: ChaveMoeda };
export type Deposito = { offer_commerce?:string|null; services?: Servico[]; unlimited?: string[]; /** 0062: imagem própria do armazenamento (data URL), independente do NPC e do local vinculados. */ image?: string | null; id: string; noteId: string | null; name: string; kind: "deposito" | "estoque" | "inventario_local" | "grupo"; locationId: string | null; items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; prices: Record<string, Preco>; version: number };
export type Negocio = { de: string; para: string; item: string; quantidade: number; preco: Preco | null };
/** Venda, compra ou transferência de várias linhas entre dois guardadores (0041). Sem `pagar`, só os itens mudam de mãos. */
export type LoteDeNegocio = { de: string; para: string; pagar: boolean; linhas: { item: string; quantidade: number; preco: Preco | null }[] };
/** Uma entrega de loot: linha do encontro, destinatário, quantidade e a máscara de identificação já decidida. */
export type EntradaDeLoot = { linhaId: string; destino: string; quantidade: number; mask: import("./../compendio/conhecimento").Mascara | null; operacao: string; origemPersistente?: { id: string; item?: string; moeda?: string; nome: string } };
export type EntradaDeColeta = { item?: string; moeda?: string; quantidade: number; operacao: string; nome: string };
/** Comércio = estoque à venda; recipiente = guarda itens e moedas sem finalidade comercial. Os nomes internos (`estoque`, `deposito`) não mudam. */
export type Finalidade = Exclude<Deposito["kind"], "inventario_local" | "grupo">;

const SIGLA: Record<ChaveMoeda, string> = { cp: "PC", sp: "PP", ep: "PE", gp: "PO", pp: "PL" };
export const textoDoPreco = (p?: Preco | null) => (p ? `${p.v} ${SIGLA[p.u]}` : "A negociar");
/** Sugestão do catálogo; valores quebrados ou ausentes ficam para o mestre decidir. */
export const precoDoCatalogo = (itemId: string): Preco | null => { const c = srdItem(itemId)?.custo; return c && Number.isInteger(c.v) && c.v > 0 ? { v: c.v, u: c.u as ChaveMoeda } : null; };
const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível gravar. Nada foi alterado.");
const TEXTO = {
  estoque: { singular: "comércio", plural: "Comércios", novo: "Novo comércio", criar: "Criar comércio", vazio: "mercadoria", vazios: "mercadorias" },
  deposito: { singular: "recipiente", plural: "Recipientes", novo: "Novo recipiente", criar: "Criar recipiente", vazio: "item", vazios: "itens" },
  inventario_local: { singular: "inventário do local", vazio: "item", vazios: "itens" },
  grupo: { singular: "inventário do grupo", vazio: "item", vazios: "itens" },
} as const;
const contar = (d: Deposito) => `${d.items.length} ${d.items.length === 1 ? TEXTO[d.kind].vazio : TEXTO[d.kind].vazios}`;

export function useNomeDoItem() {
  const documentos = useDocumentoDoExemplar(), exemplares = useExemplares();
  return (i: ItemDeNpc) => documentos.de(i)?.title || exemplares.nome(i) || i.customName || nomeIdentificado(i.itemId, i.baseItemId) || srdItem(i.itemId)?.nome || i.itemId;
}

/** Os armazenamentos de um NPC ou de um local. Comércio e recipiente compartilham as mesmas linhas e as mesmas operações. */
export function useArmazenamentos({ noteId, locationId }: { noteId?: string; locationId?: string }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [servicos,setServicos]=useState(false),[servicosV2,setServicosV2]=useState(false);
  const [suportado, setSuportado] = useState<boolean>(), [v2, setV2] = useState(false), [lista, setLista] = useState<Deposito[]>([]), [erro, setErro] = useState(""), [rev, setRev] = useState(0);
  useEffect(() => {
    let vivo = true;
    if (!api?.bancoDeComercio) { setSuportado(false); return; }
    void api.servicosComerciais?.avancado?.().then(ok=>{if(vivo)setServicosV2(ok);},()=>undefined);
    void api.servicosComerciais?.disponivel().then(ok=>{if(vivo)setServicos(ok);},()=>undefined);
    void api.bancoDeComercio().then(ok => { if (vivo) setSuportado(ok); }, () => { if (vivo) setSuportado(false); });
    void (api.armazenamentos?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setV2(ok); }, () => { if (vivo) setV2(false); });
    return () => { vivo = false; };
  }, [api]);
  const leitura = useRef(0);
  const ler = useCallback(() => {
    const pedido = ++leitura.current;
    if (suportado && cid && api?.depositos) void ((noteId||locationId)?api.depositos(cid,noteId??null,locationId):api.todosOsDepositos!(cid)).then(l => {
      if (pedido !== leitura.current) return;
      setLista(l);
      setRev(r => r + 1);
    }, e => { if (pedido === leitura.current) setErro(mensagem(e)); });
  }, [api, cid, noteId, locationId, suportado]);
  useEffect(() => { setLista([]); ler(); const semFoco = aoVoltarParaAJanela(ler); window.addEventListener(EVENTO_CODEX, ler); return () => { leitura.current++; semFoco(); window.removeEventListener(EVENTO_CODEX, ler); }; }, [ler]);
  /** Grava e avisa as outras telas (NPC e local): elas leem as mesmas linhas e se atualizam na hora. */
  const executar = async (f: () => Promise<unknown>) => {
    setErro("");
    try { await f(); avisarConhecimento(); return true; } catch (e) { setErro(mensagem(e)); return false; } finally { ler(); }
  };
  return { api, cid, suportado, servicos, servicosV2, v2, lista, erro, setErro, ler, executar, rev, noteId, locationId };
}
export type Armazenamentos = ReturnType<typeof useArmazenamentos>;

/** Painel de um tipo de armazenamento: cartões clicáveis; o clique abre a loja ou o recipiente. */
export function PainelDeArmazenamentos({ armz, finalidade, podeCriar = true }: { armz: Armazenamentos; finalidade: Finalidade; nome?: string; podeCriar?: boolean }) {
  const itens = useConhecimento().items, [aberto, abrir] = useState<string>(), [editando, setEditando] = useState<Deposito | "novo">(), [vinculando, setVinculando] = useState(false), texto = TEXTO[finalidade];
  const { lista, executar, api, cid, v2, erro } = armz, daFinalidade = lista.filter(d => d.kind === finalidade && !d.offer_commerce), atual = daFinalidade.find(d => d.id === aberto);
  const titulo = (id: string | null) => (id ? itens.find(x => x.id === id)?.title : undefined);
  const [confirmar, pedir] = useConfirmar();
  const excluir = (d: Deposito) => pedir({ titulo: `Excluir ${texto.singular}`, texto: `Excluir ${texto.singular} ${d.name}?`, acao: "Excluir", perigo: true, fazer: () => executar(() => api!.excluirDeposito!(cid!, d.id)).then(() => undefined) });
  if (armz.suportado !== true || (!podeCriar && !daFinalidade.length)) return null;
  const criar = podeCriar && <CriarOuVincular armz={armz} finalidade={finalidade} setEditando={setEditando} setVinculando={setVinculando} variante="botoes"/>;
  if(finalidade==='estoque'&&daFinalidade.length)return <section aria-label="Comércios" className="arm-painel">{confirmar}<div className="row">{daFinalidade.length>1&&<label>Comércio<select value={(atual??daFinalidade[0]).id} onChange={e=>abrir(e.target.value)}>{daFinalidade.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}{criar}</div><FichaDoDeposito key={(atual??daFinalidade[0]).id} emPagina embutido armz={armz} d={atual??daFinalidade[0]} onFechar={()=>abrir(undefined)}/>{editando&&<JanelaDoArmazenamento armz={armz} d={editando==='novo'?undefined:editando} finalidade={finalidade} onFechar={()=>setEditando(undefined)}/>}</section>;
  return <section className="arm-painel" aria-label={texto.plural}>
    {confirmar}
    <div className="arm-painel-topo">
      <h2>{texto.plural}</h2>
      {daFinalidade.length > 0 && criar}
    </div>
    {erro && <Aviso erro t={erro}/>}
    {daFinalidade.length === 0
      ? <div className="comercio-vazio row" role="status"><span className="muted">{finalidade === "estoque" ? "Nenhum comércio." : "Nenhum recipiente."}</span>{criar}</div>
      : <ul className="arm-cartoes">{daFinalidade.map(d => <CartaoDeArmazenamento key={d.id} d={d} npc={titulo(d.noteId)} local={titulo(d.locationId)}
        onAbrir={() => abrir(d.id)} acoes={[
          { rotulo: finalidade === "estoque" ? "Abrir comércio" : "Abrir recipiente", icone: finalidade === "estoque" ? Store : Package, acao: () => abrir(d.id) },
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(d) },
          ...(v2 && armz.noteId && d.noteId === armz.noteId ? [{ rotulo: "Desvincular deste NPC", icone: Unlink, acao: () => void executar(() => api!.vincularDeposito!(cid!, d.id, null, d.locationId)) }] : []),
          ...(v2 && armz.locationId && d.locationId === armz.locationId ? [{ rotulo: "Desvincular deste local", icone: Unlink, acao: () => void executar(() => api!.vincularDeposito!(cid!, d.id, d.noteId, null)) }] : []),
          ...(d.items.length === 0 ? [{ rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => excluir(d) }] : []),
        ]}/>)}</ul>}
    {atual && <FichaDoDeposito armz={armz} d={atual} onFechar={() => abrir(undefined)}/>}
    {editando && <JanelaDoArmazenamento armz={armz} d={editando === "novo" ? undefined : editando} finalidade={finalidade} onFechar={() => setEditando(undefined)}/>}
    {vinculando && <JanelaDeVinculo armz={armz} finalidade={finalidade} onFechar={() => setVinculando(false)}/>}
  </section>;
}

/** "Criar" e "Vincular existente"; as janelas ficam com o dono do estado (o painel ou a opção discreta do NPC). */
function CriarOuVincular({ armz, finalidade, setEditando, setVinculando, variante }: { armz: Armazenamentos; finalidade: Finalidade; setEditando: (d: "novo") => void; setVinculando: (v: boolean) => void; variante: "botoes" | "links" }) {
  const texto = TEXTO[finalidade], classe = variante === "botoes" ? "btn-secondary" : "btn-link";
  const podeVincular = armz.v2 && !!(armz.noteId || armz.locationId);
  return <span className={variante === "botoes" ? "row arm-criar" : "arm-criar-links"}>
    <button type="button" className={variante === "botoes" ? "btn-primary" : classe} onClick={() => setEditando("novo")}>{variante === "botoes" && <Plus size={14} aria-hidden="true"/>} {texto.criar}</button>
    {podeVincular && <button type="button" className={classe} onClick={() => setVinculando(true)}>{variante === "botoes" && <Link2 size={14} aria-hidden="true"/>} Vincular {texto.singular}</button>}
  </span>;
}

/** Opção discreta, sem aba vazia: aparece no Inventário do NPC enquanto ele não tem comércio nem recipiente. */
export function OpcaoDeArmazenamento({ armz, nome, ofertasAtivas = false }: { armz: Armazenamentos; nome: string; ofertasAtivas?: boolean }) {
  const [editando, setEditando] = useState<"novo">(), [finalidade, setFinalidade] = useState<Finalidade>("estoque"), [vinculando, setVinculando] = useState(false);
  if (armz.suportado !== true || armz.lista.length > 0) return null;
  const podeVincular = armz.v2 && !!armz.noteId;
  return <p className="muted arm-opcao">
    {!ofertasAtivas && <><span>{nome} não tem comércio nem recipiente.</span>{" "}
    <button type="button" className="btn-link" onClick={() => { setFinalidade("estoque"); setEditando("novo"); }}>Criar comércio</button>
    {podeVincular && <> · <button type="button" className="btn-link" onClick={() => { setFinalidade("estoque"); setVinculando(true); }}>Vincular comércio</button></>}
    {" · "}</>}<button type="button" className="btn-link" onClick={() => { setFinalidade("deposito"); setEditando("novo"); }}>Criar recipiente</button>
    {editando && <JanelaDoArmazenamento armz={armz} d={undefined} finalidade={finalidade} onFechar={() => setEditando(undefined)}/>}
    {vinculando && <JanelaDeVinculo armz={armz} finalidade={finalidade} onFechar={() => setVinculando(false)}/>}
  </p>;
}

function CartaoDeArmazenamento({ d, npc, local, onAbrir, acoes }: { d: Deposito; npc?: string; local?: string; onAbrir: () => void; acoes: AcaoDeMenu[] }) {
  const Icone = d.kind === "estoque" ? Store : Package;
  return <li className="arm-cartao">
    <button type="button" className="arm-cartao-corpo" aria-label={`Abrir ${d.name}`} onClick={onAbrir}>
      <span className="arm-cartao-imagem"><RetratoQuadrado src={d.image} icone={Icone} tamanho={44}/></span>
      <span className="arm-cartao-texto">
        <strong>{d.name}</strong>
        {npc && <small>NPC: {npc}</small>}
        {local && <small>Local: {local}</small>}
        <small>{contar(d)}</small>
      </span>
    </button>
    <MenuDeAcoes rotulo={`Ações de ${d.name}`} acoes={acoes}/>
  </li>;
}

/** A loja (ou o recipiente) por dentro: vínculos, moedas e mercadorias à vista, sem seções para expandir. Serve na janela e na página do NPC. */
/** Ficha única de qualquer armazenamento persistente (recipiente, comércio ou inventário de local): a mesma consulta em NPCs, Locais, Comércios e Encontros. */
export function FichaDoDeposito({ armz, d, onFechar, rodape, titulo, abaInicial, emPagina = false, embutido=false }: { armz: Armazenamentos; d: Deposito; onFechar: () => void; rodape?: ReactNode; titulo?: string; abaInicial?: "inventario"|"servicos"; emPagina?: boolean;embutido?:boolean }) {
  const itens = useConhecimento().items, dono = itens.find(x => x.id === d.noteId), npc = dono?.title, local = itens.find(x => x.id === d.locationId)?.title;
  const nav=useAbrirEmAba();
  useEffect(()=>{if(!emPagina&&nav.disponivel){nav.aoLado({kind:'recipiente',ref:d.id,title:d.name});onFechar();}},[d.id,emPagina,nav.disponivel]);
  const tipo = d.kind === "estoque" ? "Comércio" : d.kind === "inventario_local" ? "Inventário do local" : "Recipiente";
  const [editando, setEditando] = useState(false),[importando,setImportando]=useState(false),[confirmacao,pedir]=useConfirmar();
  const excluir=()=>pedir({titulo:`Excluir ${d.name}`,texto:`Excluir definitivamente ${d.name}? Serão descartados ${d.items.length} tipos de itens, as moedas do recipiente e ${(d.services??[]).length} serviços. Vínculos com NPC, local e encontros serão removidos. O NPC, o local e seus pertences pessoais não serão excluídos.`,acao:'Excluir definitivamente',perigo:true,fazer:async()=>{const ok=await armz.executar(()=>armz.servicosV2?armz.api!.servicosComerciais!.excluir(armz.cid!,d):armz.api!.excluirDeposito!(armz.cid!,d.id));if(ok)onFechar();}});
  if(!emPagina&&nav.disponivel)return null;
  return <>{confirmacao}<FichaDeRecipiente compacto={d.kind === "estoque" || embutido} emPagina={emPagina} embutido={embutido} abaInicial={abaInicial} nome={titulo ?? d.name} tipo={tipo} vinculo={<>{npc&&<span>NPC: <button className="btn-link" type="button" onClick={()=>nav.navegar({kind:'registro',ref:d.noteId!,title:npc})}>{npc}</button></span>}{npc&&local?' · ':null}{local&&<span>Local: <button className="btn-link" type="button" onClick={()=>nav.navegar({kind:'registro',ref:d.locationId!,title:local})}>{local}</button></span>}</>}
    tipos={d.items.length} unidades={d.items.reduce((n, i) => n + i.quantity, 0)} moedas={d.kind === "estoque" && d.noteId ? undefined : d.coins}
    acoes={d.kind !== "inventario_local" ? <><MenuDeAcoes rotulo={`Ações de ${d.name}`} acoes={[...(d.kind==='estoque'?[{rotulo:'Importar modelo comercial',icone:Store,acao:()=>setImportando(true)}]:[]),...(d.noteId?[{rotulo:'Desvincular do NPC',icone:Unlink,acao:()=>void armz.executar(()=>armz.api!.vincularDeposito!(armz.cid!,d.id,null,d.locationId))}]:[]),...(d.locationId?[{rotulo:'Desvincular do local',icone:Unlink,acao:()=>void armz.executar(()=>armz.api!.vincularDeposito!(armz.cid!,d.id,d.noteId,null))}]:[]),{rotulo:'Excluir',icone:Trash2,perigo:true,acao:excluir}]}/><button type="button" className="ficha-botao" aria-label={`Editar ${d.name}`} onClick={() => setEditando(true)}><Pencil size={13} aria-hidden="true"/> Editar</button></> : undefined}
    imagem={<RetratoQuadrado src={d.image} icone={d.kind === "estoque" ? Store : Package} tamanho={104}/>}
    inventario={<ConteudoDoArmazenamento armz={armz} d={d} emJanela onFechar={onFechar}/>} onFechar={onFechar} rodape={rodape}/>
    {importando&&<ImportarModeloComercial armz={armz} d={d} onFechar={()=>setImportando(false)}/>}
    {editando && <JanelaDoArmazenamento armz={armz} d={d} finalidade={d.kind as "estoque" | "deposito"} onFechar={() => setEditando(false)}/>}</>;
}

/** Recipiente preparado num encontro: os dados ficam no encontro (`salvar`), a apresentação é a deste mesmo inventário. Sem transferência entre guardadores. */
export type PreparadoNoEncontro = { salvar: (items: ItemDeNpc[], coins: Deposito["coins"]) => void; distribuir?: () => void; /** Detalhe extra de cada linha (ex.: CD de obtenção). */ extra?: (id: string) => ReactNode; /** O documento (Descoberta) que a linha representa, para ler o conteúdo e mostrar o tipo. */ documentoDe?: (id: string) => Documento | undefined };

export function ConteudoDoArmazenamento({ armz, d, emJanela, onFechar, preparado }: { armz?: Armazenamentos; d: Deposito; emJanela?: boolean; onFechar?: () => void; preparado?: PreparadoNoEncontro }) {
  const campanhaAtiva = useCampaigns().active?.campaign.id;
  const { api, cid, executar, erro } = armz ?? { api: undefined, cid: campanhaAtiva, executar: async (f: () => Promise<unknown>) => { await f(); return true; }, erro: "", rev: 0 } as unknown as Armazenamentos, itens = useConhecimento().items, nomeDe = useNomeDoItem(), comGaleria = useGaleriaDeItens(), { ativas } = useMoedasDaCampanha(cid);
  const [confirmacao, pedirConfirmacao] = useConfirmar();
  const [precificando, setPrecificando] = useState<ItemDeNpc>(), [loteAberto, setLoteAberto] = useState(false), [adicionando, setAdicionando] = useState(false), [imagens, setImagens] = useState<string>();
  const [movendo, setMovendo] = useState<{ modo: "transferencia"; itens: string[] } | { modo: "compra" | "receber" }>(), [editando, setEditando] = useState(false);
  const [vista, setVista] = useState<VistaInv>("lista"), [busca, setBusca] = useState(""), [filtro, setFiltro] = useState<FiltroInv>("todos");
  const [ordem, setOrdem] = useOrdemDoInventario(d.kind === "estoque" ? "comercio" : "armazenamento");
  const comercio = d.kind === "estoque", servicosDoComercio = comercio ? d.services ?? [] : [], sel = useSelecaoDe([...d.items.map(i => i.id), ...servicosDoComercio.map(s => s.id)]), npc = itens.find(x => x.id === d.noteId)?.title, local = itens.find(x => x.id === d.locationId)?.title;
  // com NPC responsável, o dinheiro do negócio é o dele (a venda cai no inventário do NPC); sem NPC, é o do próprio armazenamento
  const entrega = useEntregaComercial(), { items: pessoasDaEntrega } = useIdentidades(), [coletiva, setColetiva] = useState<{ itens: string[]; servico?: Servico; servicos?: Servico[] }>();
  const catalogo = d.items.map(i => ({ item: i.id, itemId: i.itemId, baseItemId: i.baseItemId, imageId: i.imageId, nome: nomeDe(i), disponivel: d.unlimited?.includes(i.id) ? Infinity : i.quantity, preco: d.prices[i.id] ?? precoDoCatalogo(i.itemId) ?? undefined }));
  const vender = (ids: string[]) => comercio ? setColetiva({ itens: ids.filter(id => d.items.some(i => i.id === id && (i.quantity > 0 || d.unlimited?.includes(i.id)))), servicos: servicosDoComercio.filter(s => ids.includes(s.id)) }) : setMovendo({ modo: "transferencia", itens: ids });
  const [personalizando, setPersonalizando] = useState<ItemDeNpc>();
  const saldoDoNpc = comercio && d.noteId;
  const gravar = (items: ItemDeNpc[], prices: Deposito["prices"], coins = d.coins) => preparado ? (preparado.salvar(items, coins), Promise.resolve(true)) : executar(() => api!.conteudoDoDeposito!(cid!, { ...d, coins }, items, prices));
  const adicionar = async (selecionados: ItemParaAdicionar[]) => {
    const novos: ItemDeNpc[] = selecionados.map(({ nome, preco: _preco, ...item }) => ({ ...item, id: crypto.randomUUID(), equipped: false, origin: "acquired" }));
    const prices = { ...d.prices };
    // item novo de catálogo próprio: o nome vem da seleção
    if (preparado) selecionados.forEach(({ nome }, k) => { if (!srdItem(novos[k].itemId)) novos[k].customName = nome; });
    if (comercio) novos.forEach((item, k) => {
      const escolhido = selecionados[k].preco, preco = escolhido === undefined ? precoDoCatalogo(item.itemId) : escolhido;
      if (preco) prices[item.id] = preco;
    });
    return gravar([...d.items, ...novos], prices);
  };

  const vinculos = [comercio ? "Comércio" : d.kind === "deposito" ? "Recipiente" : null, npc && `NPC: ${npc}`, local && `Local: ${local}`, contar(d)].filter(Boolean).join(" · ");
  const [consultando, setConsultando] = useState<ItemDeNpc>(), documentosDoExemplar = useDocumentoDoExemplar();
  const docDe = (i: ItemDeNpc): Documento | undefined => (preparado ? preparado.documentoDe?.(i.id) : documentosDoExemplar.de(i));
  return <div className="arm-conteudo ficha ficha-jogo">
    {!preparado && !emJanela && <header className="arm-cabecalho">
      <div>{!emJanela && <><h3>{d.name}</h3><p className="muted arm-vinculos">{vinculos}</p></>}</div>
      <MenuDeAcoes rotulo={`Mais ações de ${d.name}`} acoes={[
        ...(d.kind !== "inventario_local" && d.kind !== "grupo" ? [{ rotulo: "Editar", icone: Pencil, acao: () => setEditando(true) }] : []),
        ...(d.items.length === 0 ? [{ rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => pedirConfirmacao({ titulo: `Excluir ${TEXTO[d.kind].singular}`, texto: `Excluir ${TEXTO[d.kind].singular} ${d.name}?`, acao: "Excluir", perigo: true, fazer: () => executar(() => api!.excluirDeposito!(cid!, d.id)).then(ok => { if (ok) onFechar?.(); }) }) }] : []),
      ]}/>
    </header>}
    {confirmacao}
    {erro && <Aviso erro t={erro}/>}
    {saldoDoNpc
      ? <p className="muted comercio-saldo-npc">As vendas vão para o saldo de {npc ?? "NPC"}, em Pertences pessoais.</p>
      : <section className="ficha-bloco ficha-moedas-area" aria-label={`Moedas de ${d.name}`}>
        <div className="ficha-titulo"><h2>Moedas</h2></div>
        <CartaoMoedas carteira={d.coins} ativas={ativas} onDefinir={(k, n) => void gravar(d.items, d.prices, { ...d.coins, [k]: n })}/>
      </section>}
    {!preparado && <div className="row arm-acoes">
      {comercio && <button type="button" className="btn-primary" disabled={!entrega} onClick={() => vender([...sel.marcados])}><ArrowLeftRight size={14} aria-hidden="true"/> Realizar venda</button>}
      <button type="button" className="btn-secondary" onClick={() => setMovendo({ modo: comercio ? "compra" : "receber" })}><HandCoins size={14} aria-hidden="true"/> {comercio ? "Comprar itens" : "Receber itens"}</button>
    </div>}
    <section className="ficha-bloco" aria-label={comercio ? "Mercadorias" : "Itens"}>
    <CabecalhoDoInventario titulo={comercio ? "Mercadorias" : "Itens"} onAdicionar={() => setAdicionando(true)} adicionando={false} vista={vista} onVista={setVista} ordem={ordem} onOrdem={setOrdem} semOrdens={["novos", "equipados"]}/>
    {(d.items.length > 0 || comercio) && <FiltrosDoInventario categoriasDeServico={comercio ? (d.services ?? []).map(x => x.category) : []} documento={i => docDe(i)} itens={d.items} texto={busca} onTexto={setBusca} filtro={filtro} onFiltro={setFiltro}/>}
      <BarraDeSelecao selecao={sel} acoes={<>
        {!preparado && <button type="button" className="btn-primary" disabled={comercio&&!entrega} onClick={() => vender([...sel.marcados])}><ArrowLeftRight size={14} aria-hidden="true"/> {comercio ? "Vender" : "Transferir"}</button>}
        {sel.marcados.some(id => d.items.some(i => i.id === id)) && <button type="button" className="btn-secondary" onClick={() => setLoteAberto(true)}><Tag size={14} aria-hidden="true"/> {comercio ? "Preços e quantidades" : "Quantidades"}</button>}
    </>}/>
    {filtro.startsWith("servico:") ? null : d.items.length === 0 ? <p className="muted" role="status">{comercio ? "Nenhuma mercadoria." : "Nenhum item."}</p>
      : <>
      <ul className={"ficha-itens " + vista}>{ordenarItens(filtrarItens(d.items, { texto: busca, filtro, nome: i => docDe(i)?.title ?? nomeDe(i), documento: i => docDe(i) }), ordem, { nome: i => docDe(i)?.title ?? nomeDe(i), valor: i => comercio ? precoEmCobre(d.prices[i.id] ?? precoDoCatalogo(i.itemId)) : undefined }).map(i => <CartaoDoExemplar comercial={comercio} key={i.id} item={i} acaoRapida={comercio&&!preparado?<><span className="comercio-sem-estoque">{i.quantity===0&&!d.unlimited?.includes(i.id)?"Sem estoque":""}</span><button type="button" className="btn-primary" disabled={!entrega||(i.quantity===0&&!d.unlimited?.includes(i.id))} onClick={()=>vender([i.id])}>Vender</button></>:undefined} ilimitado={d.unlimited?.includes(i.id)} semEstoque={comercio && i.quantity === 0 && !d.unlimited?.includes(i.id)} nome={docDe(i)?.title ?? nomeDe(i)} quantidade={docDe(i) || i.objectId ? undefined : { max: 9999, min: comercio && !preparado ? 0 : 1, onAjustar: q => void gravar(d.items.map(x => (x.id === i.id ? { ...x, quantity: Math.max(comercio && !preparado ? 0 : 1, Math.min(9999, x.quantity + q)) } : x)), d.prices), onZerar: () => pedirConfirmacao({ titulo: "Descartar item", texto: `Descartar ${nomeDe(i)}?`, acao: "Descartar", perigo: true, fazer: () => gravar(d.items.filter(x => x.id !== i.id), d.prices).then(() => undefined) }) }} documento={docDe(i)?.type} imagem={docDe(i) ? <ImagemDoDocumento doc={docDe(i)!} tamanho={64}/> : <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>}
        onAbrir={() => (preparado || docDe(i) ? setConsultando(i) : setPrecificando(i))} selecao={sel.ativa ? { marcado: sel.marcado(i.id), onAlternar: () => sel.alternar(i.id) } : undefined} extra={comercio ? <><PrecoNaLinha nome={nomeDe(i)} preco={d.prices[i.id]} onSalvar={p => { const prices = { ...d.prices }; if (p) prices[i.id] = p; else delete prices[i.id]; return gravar(d.items, prices); }}/></> : preparado?.extra?.(i.id)}
        acoes={[
          ...(preparado ? [{ rotulo: "Consultar", icone: Eye, acao: () => setConsultando(i) }, ...(preparado.distribuir ? [{ rotulo: "Distribuir tesouro", icone: Share2, acao: () => preparado.distribuir!() }] : [])]
            : [{ rotulo: comercio ? "Vender" : "Transferir", icone: ArrowLeftRight, desabilitada: comercio&&!entrega, acao: () => vender([i.id]) }]),
          ...(comercio&&armz?.servicos&&(d.unlimited?.includes(i.id)||(srdItem(i.itemId)?.raridade==='mundano'&&!i.objectId&&!i.proprio&&!i.raridade&&!i.efeitos&&!i.gasto&&!i.sintonia))?[{rotulo:d.unlimited?.includes(i.id)?'Usar estoque limitado':'Usar estoque ilimitado',icone:Package,acao:()=>void executar(()=>api!.servicosComerciais!.salvar(cid!,d,d.services??[],d.unlimited?.includes(i.id)?d.unlimited.filter(id=>id!==i.id):[...(d.unlimited??[]),i.id]))}]:[]),
          ...(!docDe(i) && !naoIdentificado(i) ? [{ rotulo: "Personalizar exemplar", icone: Pencil, acao: () => setPersonalizando(i) }] : []),
          { rotulo: comercio ? "Preço e quantidade" : "Quantidade", icone: Tag, acao: () => setPrecificando(i) },
          ...(comGaleria && !docDe(i) ? [{ rotulo: "Gerenciar imagens", icone: Images, acao: () => setImagens(i.id) }] : []),
          { rotulo: "Descartar", icone: Trash2, perigo: true, acao: () => pedirConfirmacao({ titulo: "Descartar item", texto: `Descartar ${nomeDe(i)}?`, acao: "Descartar", perigo: true, fazer: () => gravar(d.items.filter(x => x.id !== i.id), d.prices).then(() => undefined) }) },
        ]}/>)}</ul></>}
    {comercio && armz && (filtro === "todos" || filtro.startsWith("servico:")) && <ServicosDoComercio categoria={filtro.startsWith("servico:") ? filtro.slice(8) : undefined} armz={armz} d={d} busca={busca} vista={vista} selecao={sel} aoCobrar={entrega ? servico => setColetiva({ itens: [], servicos: [servico] }) : undefined}/>}
    </section>
    {consultando && <JanelaDoExemplar item={consultando} nome={docDe(consultando)?.title ?? nomeDe(consultando)} acoes={[]} onFechar={() => setConsultando(undefined)} documento={docDe(consultando) && <LeitorDocumento doc={docDe(consultando)!}/>}/>}
    {adicionando && <JanelaAdicionarItem comPreco={comercio && !preparado} titulo={`Adicionar item a ${d.name}`} nomeDoCampo={`Adicionar item a ${d.name}`} onAdicionar={adicionar} onFechar={() => setAdicionando(false)}/>}
    {imagens && d.items.find(x => x.id === imagens) && <JanelaDeImagensDoItem itemId={itemDaGaleria(d.items.find(x => x.id === imagens)!)} nome={nomeDe(d.items.find(x => x.id === imagens)!)} escolhida={d.items.find(x => x.id === imagens)!.imageId}
      onEscolher={id => void gravar(d.items.map(x => (x.id === imagens ? { ...x, imageId: id } : x)), d.prices)} onFechar={() => setImagens(undefined)}/>}
    {coletiva && cid && <EntregaComercial cid={cid} origem={{ storage: d.id, version: d.version }}
      servicos={d.services ?? []}
      pessoas={pessoasDaEntrega.filter(p => !p.situacao).map(p => ({ id: p.id, nome: p.nome }))}
      npcs={itens.filter(x => x.category === "npc" && x.id !== d.noteId).map(x => ({ id: x.id, nome: x.title }))}
      catalogo={catalogo} servicoInicial={coletiva.servico} servicosIniciais={coletiva.servicos} itens={catalogo.filter(i => coletiva.itens.includes(i.item))}
      aoFechar={() => setColetiva(undefined)} aoEntregar={() => { sel.limpar(); setColetiva(undefined); armz?.ler(); }}/>}
    {personalizando && <JanelaPersonalizar item={personalizando} onFechar={() => setPersonalizando(undefined)} onSalvar={v => {
      void gravar(d.items.map(x => x.id === personalizando.id ? comPersonalizacao(x, v) : x), d.prices).then(ok => { if (ok) setPersonalizando(undefined); });
    }}/> }
    {precificando && <JanelaDePreco item={precificando} nome={nomeDe(precificando)} atual={d.prices[precificando.id]} semPreco={!comercio} onFechar={() => setPrecificando(undefined)}
      onSalvar={async (quantity, preco) => {
        const prices = { ...d.prices };
        if (preco) prices[precificando.id] = preco; else delete prices[precificando.id];
        if (await gravar(d.items.map(x => (x.id === precificando.id ? { ...x, quantity } : x)), prices)) setPrecificando(undefined);
      }}/>}
    {loteAberto && <JanelaDeLote itens={d.items.filter(i => sel.marcado(i.id))} nomeDe={nomeDe} precos={d.prices} semPreco={!comercio} onFechar={() => setLoteAberto(false)}
      onSalvar={async linhas => {
        const prices = { ...d.prices }, por = new Map(linhas.map(l => [l.id, l]));
        for (const l of linhas) { if (l.preco) prices[l.id] = l.preco; else if (!semPrecoDoLote(comercio)) delete prices[l.id]; }
        if (await gravar(d.items.map(x => (por.has(x.id) ? { ...x, quantity: por.get(x.id)!.quantidade } : x)), prices)) { setLoteAberto(false); sel.limpar(); }
      }}/>}
    {editando && !preparado && armz && d.kind !== "inventario_local" && d.kind !== "grupo" && <JanelaDoArmazenamento armz={armz} d={d} finalidade={d.kind} onFechar={() => setEditando(false)}/>}
    {movendo && armz && <Movimentar armz={armz} d={d} {...movendo} onFechar={() => setMovendo(undefined)} onConcluir={() => { setMovendo(undefined); sel.limpar(); armz.ler(); }}/>}
  </div>;
}

/** Criar e editar: nome, uso e os dois vínculos opcionais (NPC responsável e local). */
export function JanelaDoArmazenamento({ armz, d, finalidade, onFechar, onCriado }: { armz: Armazenamentos; d?: Deposito; finalidade: Finalidade; onFechar: () => void; onCriado?: (id: string) => void }) {
  const unificarConsumo = !!useEntregaComercial();
  const itens = useConhecimento().items, locais = itens.filter(x => x.category === "location"), npcs = itens.filter(x => x.category === "npc"), { api, cid, executar, erro, v2 } = armz;
  const [modelo,setModelo]=useState('personalizado'),[mercadorias,setMercadorias]=useState(true),[servicosModelo,setServicosModelo]=useState(true),[ilimitado,setIlimitado]=useState(true);
  const [nome, setNome] = useState(d?.name ?? "");
  const [npc, setNpc] = useState(d ? d.noteId ?? "" : armz.noteId ?? ""), [local, setLocal] = useState(d ? d.locationId ?? "" : armz.locationId ?? "");
  // antes da 0040 o banco só aceita o NPC na criação; na edição só o local muda
  const npcEditavel = !d || v2;
  const [ocupado, setOcupado] = useState(false), [imagem, setImagem] = useState<string | undefined>(d?.image ?? undefined);
  const salvar = async () => {
    setOcupado(true);
    let criado: string | void = undefined;
    const ok = await executar(async () => {
      const npcFinal = npcEditavel ? npc || null : d!.noteId, localFinal = local || null;
      if(!d&&finalidade==='estoque'&&armz.servicos&&api?.servicosComerciais){
        const conteudo=prepararModelo(modelo,mercadorias,servicosModelo,ilimitado,unificarConsumo);
        criado=await api.servicosComerciais.criar(cid!,{...conteudo,noteId:npcFinal,name:nome.trim(),locationId:localFinal,image:imagem??null});return;
      }
      criado = await api!.salvarDeposito!(cid!, d?.id ?? null, d ? d.noteId : npcFinal, { nome: nome.trim(), tipo: finalidade, local: localFinal });
      if (d && v2 && npcFinal !== d.noteId) await api!.vincularDeposito!(cid!, d.id, npcFinal, localFinal);
      const alvo = d?.id ?? (typeof criado === "string" ? criado : undefined);
      if (alvo && api!.imagemDoDeposito && (imagem ?? null) !== (d?.image ?? null)) await api!.imagemDoDeposito(cid!, alvo, imagem ?? null);
    });
    setOcupado(false);
    if (ok) { if (typeof criado === "string") onCriado?.(criado); onFechar(); }
  };
  return <Modal ocupado={ocupado} titulo={d ? `Editar ${TEXTO[finalidade].singular}` : TEXTO[finalidade].novo} onFechar={onFechar} sistema="sistema-dnd"
    acoes={<button type="button" className="btn-primary" disabled={ocupado || !nome.trim()} onClick={() => void salvar()}>Salvar</button>}>
    {!d&&finalidade==='estoque'&&<>{armz.servicos?<>
      <label>Modelo de estabelecimento<select value={modelo} onChange={e=>setModelo(e.target.value)}>{MODELOS_COMERCIAIS.map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
      {modelo!=='personalizado'&&<fieldset><legend>Importar do modelo</legend><label className="mov-pagar"><input type="checkbox" checked={mercadorias} onChange={e=>setMercadorias(e.target.checked)}/> Mercadorias</label><label className="mov-pagar"><input type="checkbox" checked={servicosModelo} onChange={e=>setServicosModelo(e.target.checked)}/> Serviços</label><label className="mov-pagar"><input type="checkbox" checked={ilimitado} disabled={!mercadorias} onChange={e=>setIlimitado(e.target.checked)}/> Estoque ilimitado para mercadorias mundanas</label><p className="muted">Itens mágicos e especiais permanecem limitados. Preços ausentes ficam a negociar. Tudo pode ser editado após a criação.</p></fieldset>}
    </>:<p className="muted">Modelos e serviços ainda não estão disponíveis. É possível criar um comércio vazio.</p>}</>}
    <label>Nome<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)}/></label>
    {api?.imagemDoDeposito && <SeletorDeImagem imagem={imagem} lado={320} onChange={setImagem} icone={finalidade === "estoque" ? <Store aria-hidden="true"/> : <Package aria-hidden="true"/>}/>}
    <label>NPC responsável (opcional)<select value={npc} disabled={!npcEditavel} onChange={e => setNpc(e.target.value)}><option value="">Nenhum</option>{npcs.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
    <label>Local (opcional)<select value={local} onChange={e => setLocal(e.target.value)}><option value="">Nenhum</option>{locais.filter(l => l.id === d?.locationId || (finalidade === "estoque" ? capacidadesDoLocal(l.fields?.type).comercio : capacidadesDoLocal(l.fields?.type).inventario)).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
    {!npcEditavel && <p className="muted">Trocar o NPC responsável ainda não está disponível.</p>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

/** Liga a este NPC ou local um armazenamento que já existe (o mesmo estoque, sem duplicar). */
export function JanelaDeVinculo({ armz, finalidade, onFechar }: { armz: Armazenamentos; /** Sem finalidade: comércios e recipientes. */ finalidade?: Finalidade; onFechar: () => void }) {
  const { api, cid, executar, erro } = armz, itens = useConhecimento().items, [todos, setTodos] = useState<Deposito[]>();
  useEffect(() => { let vivo = true; void api!.todosOsDepositos!(cid!).then(l => { if (vivo) setTodos(l); }, () => { if (vivo) setTodos([]); }); return () => { vivo = false; }; }, [api, cid]);
  const candidatos = (todos ?? []).filter(d => (finalidade ? d.kind === finalidade : d.kind !== "inventario_local" && d.kind !== "grupo") && !d.offer_commerce && (armz.noteId ? d.noteId !== armz.noteId : d.locationId !== armz.locationId));
  const titulo = (id: string | null) => itens.find(x => x.id === id)?.title;
  const rotulo = (d: Deposito) => [d.name, !finalidade && (d.kind === "estoque" ? "Comércio" : "Recipiente"), titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`, titulo(d.locationId) && `Local: ${titulo(d.locationId)}`].filter(Boolean).join(" · ");
  const vincular = async (d: Deposito) => { if (await executar(() => api!.vincularDeposito!(cid!, d.id, armz.noteId ?? d.noteId, armz.locationId ?? d.locationId))) onFechar(); };
  const singular = finalidade ? TEXTO[finalidade].singular : "comércio ou recipiente";
  return <Modal titulo={`Vincular ${singular}`} onFechar={onFechar} sistema="sistema-dnd">
    {!todos ? <Carregando/> : candidatos.length === 0 ? <p className="muted" role="status">Nenhum {singular} disponível para vincular.</p>
      : <ul className="arm-vinculo-lista">{candidatos.map(d => <li key={d.id}><span>{rotulo(d)}</span><button type="button" className="btn-secondary" aria-label={`Vincular ${d.name}`} onClick={() => void vincular(d)}>Vincular</button></li>)}</ul>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

/** Local: os comércios e os recipientes vinculados a ele, nas duas visões (janela de consulta e página). */
export type ParteDoLocal = "tudo" | "inventario" | "comercio" | "recipientes";
export function ArmazenamentosDoLocal({ locationId, nome, tipo, ofertasAtivas = false, parte = "tudo" }: { locationId: string; nome: string; tipo?: string; ofertasAtivas?: boolean; parte?: ParteDoLocal }) {
  const armz = useArmazenamentos({ locationId });
  const capacidades = capacidadesDoLocal(tipo);
  const { api, cid, lista, executar } = armz;
  const [habilitado, setHabilitado] = useState(false), [aberto, setAberto] = useState(false), [criando, setCriando] = useState(false);
  useEffect(() => {
    let atual = true;
    setHabilitado(false);
    void api?.inventarioDosLocais?.().then(ok => { if (atual) setHabilitado(ok); }, () => undefined);
    return () => { atual = false; };
  }, [api]);
  const proprio = lista.find(d => d.kind === "inventario_local" && d.locationId === locationId);
  const criar = async () => {
    if (!api?.salvarDeposito || !cid) return;
    setCriando(true);
    try {
      if (await executar(() => api.salvarDeposito!(cid, null, null, { nome: [...nome.trim()].slice(0, 80).join(""), tipo: "inventario_local", local: locationId }))) setAberto(true);
    } finally { setCriando(false); }
  };
  if (armz.suportado !== true) return null;
  return <div className="arm-secoes" role="group" aria-label={`Comércios e recipientes de ${nome}`}>
    {(parte === "tudo" || parte === "inventario") && habilitado && (proprio || capacidades.inventario) && <section aria-label={`Inventário de ${nome}`}>
      {proprio
        ? <button type="button" className="btn-secondary" onClick={() => setAberto(true)}><Package size={14} aria-hidden="true"/> Abrir inventário do local</button>
        : <button type="button" className="btn-secondary" disabled={criando} onClick={()=>void criar()}><Plus size={14} aria-hidden="true"/> Criar inventário do local</button>}
      {armz.erro && !proprio && <Aviso erro t={armz.erro}/>}
      {aberto && proprio && <FichaDoDeposito armz={armz} d={proprio} titulo={`Inventário de ${nome}`} onFechar={() => setAberto(false)}/>}
    </section>}
    {parte === "comercio" && <PainelDeArmazenamentos armz={armz} finalidade="estoque" nome={nome} podeCriar={capacidades.comercio && !ofertasAtivas}/>}
    {(parte === "tudo" || parte === "recipientes") && <PainelDeArmazenamentos armz={armz} finalidade="deposito" nome={nome} podeCriar={capacidades.inventario}/>}
  </div>;
}

/** Aba Comércio do NPC: um comércio só abre direto nas mercadorias; vários aparecem como cartões. Os recipientes ficam logo abaixo. */
export function AbaComercioNpc({armz,nome,ofertasAtivas=false}:{armz:Armazenamentos;nome:string;ofertasAtivas?:boolean}){
 return <PainelDeArmazenamentos armz={armz} finalidade="estoque" nome={nome} podeCriar={!ofertasAtivas}/>;
}

function CampoDePreco({ valor, moeda, onValor, onMoeda }: { valor: string; moeda: ChaveMoeda; onValor: (v: string) => void; onMoeda: (m: ChaveMoeda) => void }) {
  return <div className="row">
    <label>Preço unitário<input type="number" inputMode="numeric" min={0} value={valor} onChange={e => onValor(e.target.value)}/></label>
    <label>Moeda<SeletorDeMoeda valor={moeda} onChange={onMoeda} rotulo="Moeda"/></label>
  </div>;
}
const lerPreco = (texto: string, u: ChaveMoeda): Preco | null | undefined => (!texto.trim() ? null : /^\d{1,9}$/.test(texto.trim()) ? { v: Number(texto), u } : undefined);
/** Preço editável na própria linha do comércio: toque no valor, digite e confirme com Enter ou saindo do campo (Esc cancela). Vazio = "A negociar". */
export function PrecoNaLinha({ nome, preco, onSalvar }: { nome: string; preco?: Preco | null; onSalvar: (p: Preco | null) => unknown }) {
  const { ativas } = useDenominacoesDaCampanha();
  const [editando, setEditando] = useState(false), [valor, setValor] = useState(""), [moeda, setMoeda] = useState<ChaveMoeda>("gp");
  const abrir = (e: React.SyntheticEvent) => { e.stopPropagation(); setValor(preco ? String(preco.v) : ""); setMoeda(preco?.u ?? "gp"); setEditando(true); };
  const confirmar = () => {
    setEditando(false);
    const novo = lerPreco(valor, moeda);
    if (novo === undefined || (novo && !ativas.includes(moeda))) return;
    if (novo?.v === preco?.v && novo?.u === preco?.u) return;
    void onSalvar(novo);
  };
  if (!editando) return <button type="button" className="comercio-preco comercio-preco-botao" title="Editar preço" aria-label={`Editar preço de ${nome}: ${textoDoPreco(preco)}`} onClick={abrir}>{textoDoPreco(preco)}</button>;
  return <span className="comercio-preco-edicao" onClick={e => e.stopPropagation()} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) confirmar(); }}>
    <input type="number" inputMode="numeric" min={0} autoFocus={focoAutomatico} aria-label={`Preço de ${nome}`} placeholder="A negociar" value={valor} onChange={e => setValor(e.target.value)} onFocus={e => e.target.select()}
      onKeyDown={e => { if (e.key === "Enter") confirmar(); if (e.key === "Escape") setEditando(false); }}/>
    <SeletorDeMoeda valor={moeda} onChange={setMoeda} rotulo={`Moeda de ${nome}`}/>
  </span>;
}

const semPrecoDoLote = (comercio: unknown) => !comercio;
type LinhaDeLote = { id: string; quantidade: number; preco: Preco | null };
/** Edição em lote: cada item selecionado com quantidade e preço digitáveis; a mesma gravação da edição individual (estoque = inventário de origem). */
function JanelaDeLote({ itens, nomeDe, precos, semPreco, onSalvar, onFechar }: { itens: ItemDeNpc[]; nomeDe: (i: ItemDeNpc) => string; precos: Deposito["prices"]; semPreco: boolean; onSalvar: (l: LinhaDeLote[]) => void | Promise<void>; onFechar: () => void }) {
  const {ativas}=useDenominacoesDaCampanha();
  const [rasc, setRasc] = useState<Record<string, { q: string; v: string; u: ChaveMoeda }>>(() => Object.fromEntries(itens.map(i => [i.id, { q: String(i.quantity), v: precos[i.id] ? String(precos[i.id].v) : "", u: precos[i.id]?.u ?? "gp" }])));
  const [moedaTodos, setMoedaTodos] = useState<ChaveMoeda>("gp"), [valorTodos, setValorTodos] = useState("");
  const linhas = itens.map(i => { const r = rasc[i.id], n = Number(r.q), p = semPreco ? null : lerPreco(r.v, r.u); return { id: i.id, ok: (semPreco||ativas.includes(r.u))&&Number.isInteger(n) && n >= 1 && n <= 9999 && p !== undefined, quantidade: n, preco: p ?? null }; });
  const ok = linhas.length > 0 && linhas.every(l => l.ok);
  const mudar = (id: string, d: Partial<{ q: string; v: string; u: ChaveMoeda }>) => setRasc(a => ({ ...a, [id]: { ...a[id], ...d } }));
  return <Modal titulo={`${semPreco ? "Quantidades" : "Preços e quantidades"} de ${itens.length} ${itens.length === 1 ? "item" : "itens"}`} onFechar={onFechar} largura={720}
    acoes={<><button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button><button type="button" className="btn-primary" disabled={!ok} onClick={() => void onSalvar(linhas.map(({ id, quantidade, preco }) => ({ id, quantidade, preco })))}>Aplicar</button></>}>
    {!semPreco && <div className="row" aria-label="Aplicar a todos"><CampoDePreco valor={valorTodos} moeda={moedaTodos} onValor={setValorTodos} onMoeda={setMoedaTodos}/>
      <button type="button" className="btn-secondary" disabled={lerPreco(valorTodos, moedaTodos) === undefined || !valorTodos.trim()} onClick={() => setRasc(a => Object.fromEntries(Object.entries(a).map(([id, r]) => [id, { ...r, v: valorTodos.trim(), u: moedaTodos }])))}>Aplicar preço a todos</button></div>}
    <ul className="ficha-pilha">{itens.map(i => { const r = rasc[i.id]; return <li key={i.id} className="row"><strong>{nomeDe(i)}</strong>
      {!i.objectId && <Quantidade rotulo={`Quantidade de ${nomeDe(i)}`} valor={r.q} onChange={q => mudar(i.id, { q })} max={9999}/>}
      {!semPreco && <><label>Preço de {nomeDe(i)}<input type="number" inputMode="numeric" min={0} value={r.v} onChange={e => mudar(i.id, { v: e.target.value })}/></label>
        <label>Moeda de {nomeDe(i)}<SeletorDeMoeda valor={r.u} onChange={u=>mudar(i.id,{u})} rotulo={`Moeda de ${nomeDe(i)}`}/></label></>}</li>; })}</ul>
  </Modal>;
}

function JanelaDePreco({ item, nome, atual, semPreco, onSalvar, onFechar }: { item: ItemDeNpc; nome: string; atual?: Preco; semPreco?: boolean; onSalvar: (quantidade: number, preco: Preco | null) => void; onFechar: () => void }) {
  const [valor, setValor] = useState(atual ? String(atual.v) : ""), [moeda, setMoeda] = useState<ChaveMoeda>(atual?.u ?? "gp"), [q, setQ] = useState(String(item.quantity));
  const {ativas}=useDenominacoesDaCampanha();
  const preco = semPreco ? null : lerPreco(valor, moeda), n = Number(q), ok = (semPreco||ativas.includes(moeda))&&preco !== undefined && Number.isInteger(n) && n >= (semPreco ? 1 : 0) && n <= 9999;
  return <Modal titulo={nome} onFechar={onFechar} sistema="sistema-dnd" acoes={<button type="button" className="btn-primary" disabled={!ok} onClick={() => onSalvar(n, preco!)}>Salvar</button>}>
    {!item.objectId && <div>Quantidade <Quantidade valor={q} onChange={setQ} max={9999}/></div>}
    {!semPreco && <><CampoDePreco valor={valor} moeda={moeda} onValor={setValor} onMoeda={setMoeda}/>
      <p className="muted">Sem preço, o item aparece como "A negociar". Quantidade 0 deixa o item na lista como "Sem estoque".</p></>}
  </Modal>;
}

/** Venda, compra, transferência e recebimento do armazenamento aberto: o mesmo fluxo para um item ou vários. O lado do armazenamento é o do contexto. */
function Movimentar({ armz, d, onFechar, onConcluir, ...pedido }: { armz: Armazenamentos; d: Deposito; onFechar: () => void; onConcluir: () => void } & ({ modo: "transferencia"; itens: string[] } | { modo: "compra" | "receber" })) {
  const { api, cid } = armz, identidades = useIdentidades(), nomeDe = useNomeDoItem(), npc = useConhecimento().items.find(x => x.id === d.noteId)?.title;
  const [emLote, setEmLote] = useState(false), [vendedor, setVendedor] = useState<{ id: string; itens: ItemDeNpc[] }>();
  useEffect(() => { let vivo = true; void (api?.movimentacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEmLote(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const personagens = [...identidades.items].filter(p => p.id !== d.noteId).sort((a, b) => Number(a.situacao === "npc") - Number(b.situacao === "npc")).map(p => ({ id: p.id, nome: nomeDeExibicao(p.nome, p.alcunha, "both") + (p.situacao === "npc" ? " (NPC)" : "") }));
  const lados = [...(d.noteId ? [{ id: d.noteId, nome: `${npc ?? "NPC"} (pessoal)` }] : []), ...personagens];
  const entrando = pedido.modo === "compra" || pedido.modo === "receber";
  if (entrando && !vendedor) return <EscolherDoPersonagem armz={armz} personagens={entrando && pedido.modo === "compra" ? personagens : lados} titulo={pedido.modo === "compra" ? "Comprar itens" : "Receber itens"} onContinuar={(id, itens) => setVendedor({ id, itens })} onFechar={onFechar}/>;
  const modo: ModoMov = pedido.modo === "compra" ? "compra" : "transferencia";
  const doArmazenamento = !entrando ? d.items.filter(i => (pedido as { itens: string[] }).itens.includes(i.id)) : [];
  const origemItens = entrando ? vendedor!.itens : doArmazenamento;
  const linhas: LinhaMov[] = origemItens.map(i => {
    const sugerido = modo === "transferencia" ? undefined : precoDoCatalogo(i.itemId) ?? { v: 0, u: "gp" as ChaveMoeda };
    return { chave: i.id, nome: nomeDe(i), imagem: <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>, disponivel: !entrando&&d.unlimited?.includes(i.id)?Infinity:i.quantity, quantidade: 1, ...(sugerido ? { preco: sugerido } : {}) };
  });
  const quem = entrando ? vendedor!.id : undefined;
  const confirmar = async (p: PedidoMov, operacao: string) => {
    const de = entrando ? p.contraparte : d.id, para = entrando ? d.id : p.contraparte;
    const preco = (x: PedidoMov["linhas"][number]) => (p.pagar && x.preco && x.preco.v > 0 ? x.preco : null);
    if (emLote && api?.negociarEmLote) await api.negociarEmLote(cid!, { de, para, pagar: p.pagar, linhas: p.linhas.map(x => ({ item: x.chave, quantidade: x.quantidade, preco: x.preco })) }, operacao);
    else { const x = p.linhas[0]; await api!.negociar!(cid!, { de, para, item: x.chave, quantidade: x.quantidade, preco: preco(x) }, operacao); }
    avisarSucesso(modo === "transferencia" ? "Itens transferidos." : p.pagar ? "Negócio concluído." : "Itens entregues.");
    avisarConhecimento(); onConcluir();
  };
  const nomeDoVendedor = personagens.find(x => x.id === quem)?.nome ?? lados.find(x => x.id === quem)?.nome;
  return <JanelaMovimentacao modo={modo} origem={entrando ? nomeDoVendedor ?? "Inventário" : d.name} sentidoRotulo={entrando ? `${nomeDoVendedor ?? "Inventário"} → ${d.name}` : d.name}
    contrapartes={lados} contraparteInicial={quem} travada={entrando}
    rotuloContraparte={modo === "compra" ? "Personagem vendedor" : entrando ? "De" : "Destinatário"}
    linhas={linhas} emLote={emLote} onConfirmar={confirmar} onFechar={onFechar}/>;
}

/** Primeira etapa de comprar ou receber: escolher o personagem e marcar, no inventário dele, o que entra. */
export function EscolherDoPersonagem({ armz, personagens, titulo, onContinuar, onFechar, lerItens }: { armz?: Armazenamentos; personagens: { id: string; nome: string }[]; titulo: string; onContinuar: (id: string, itens: ItemDeNpc[]) => void; onFechar: () => void;
  /** Quem não é mestre lê o inventário por outro caminho (ex.: inventário do grupo, com as próprias fichas). */ lerItens?: (id: string) => Promise<ItemDeNpc[]> }) {
  const { api, cid } = armz ?? {}, nomeDe = useNomeDoItem(), [quem, setQuem] = useState(personagens.length === 1 ? personagens[0].id : ""), [lista, setLista] = useState<ItemDeNpc[]>(), [erro, setErro] = useState("");
  useEffect(() => {
    if (!quem) { setLista(undefined); return; }
    let vivo = true; setLista(undefined); setErro("");
    void (lerItens ? lerItens(quem) : api!.guardador!(cid!, quem).then(r => r.items)).then(r => { if (vivo) setLista(r); }, e => { if (vivo) { setLista([]); setErro(mensagem(e)); } });
    return () => { vivo = false; };
  }, [api, cid, quem]);
  const sel = useSelecaoDe((lista ?? []).map(i => i.id));
  useEffect(() => { if (!sel.ativa) sel.entrar(); }, [sel.ativa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <Modal titulo={titulo} onFechar={onFechar} sistema="sistema-dnd" largura={640}
    acoes={<><button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={sel.n === 0} onClick={() => onContinuar(quem, (lista ?? []).filter(i => sel.marcado(i.id)))}>Continuar{sel.n ? ` (${sel.n})` : ""}</button></>}>
    <label>Personagem<select value={quem} onChange={e => setQuem(e.target.value)}><option value="">Escolher…</option>{personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
    {quem && !lista && <Carregando texto="Carregando o inventário…"/>}
    {lista && (lista.length === 0 ? <p className="muted" role="status">Este inventário está vazio.</p> : <>
      <BarraDeSelecao selecao={{ ...sel, cancelar: sel.desmarcarTodos }}/>
      <ul className="arm-escolha">{lista.map(i => <li key={i.id} className={sel.marcado(i.id) ? "selecionado" : ""}>
        <label><MarcaDeSelecao marcado={sel.marcado(i.id)} onAlternar={() => sel.alternar(i.id)} rotulo={`Selecionar ${nomeDe(i)}`}/>
          <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/><span><strong>{nomeDe(i)}</strong><small>×{i.quantity}</small></span></label></li>)}</ul></>)}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
