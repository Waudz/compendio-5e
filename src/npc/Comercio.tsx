// Depósitos, estoque e comércio de um NPC (0033). Só o mestre. Item e dinheiro mudam juntos no servidor.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Images, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from "../compendio/conhecimento";
import { useExemplares } from "../compendio/exemplares";
import { useIdentidades } from "../compendio/consulta";
import { useDocumentoDoExemplar } from "../documentos/Leitor";
import { srdItem } from "../catalogue/srd-2014-items";
import { baseDoItem, nomeIdentificado, precisaDeBase } from "../itens/identificacao";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaDeImagensDoItem, useGaleriaDeItens } from "../itens/GaleriaDoItem";
import { itemDaGaleria } from "../itens/imagensDeItens";
import { PesquisaDeItens } from "../itens/PesquisaDeItens";
import { JanelaDeBase } from "../itens/SeletorBase";
import { Quantidade } from "../itens/Entrega";
import { MOEDAS, type ChaveMoeda } from "../moedas/moedas";
import { Modal } from "../ui/Modal";
import { avisarSucesso } from "../ui/aviso";
import { Aviso } from "../Diario";
import type { ItemDeNpc, InventarioDeNpc } from "./InventarioNpc";
import "./comercio.css";

export type Preco = { v: number; u: ChaveMoeda };
export type Deposito = { id: string; noteId: string | null; name: string; kind: "deposito" | "estoque"; locationId: string | null; items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; prices: Record<string, Preco>; version: number };
export type Negocio = { de: string; para: string; item: string; quantidade: number; preco: Preco | null };

const SIGLA: Record<ChaveMoeda, string> = { cp: "pc", sp: "pp", ep: "pe", gp: "po", pp: "pl" };
export const textoDoPreco = (p?: Preco | null) => (p ? `${p.v} ${SIGLA[p.u]}` : "A negociar");
/** Sugestão do catálogo; valores quebrados ou ausentes ficam para o mestre decidir. */
export const precoDoCatalogo = (itemId: string): Preco | null => { const c = srdItem(itemId)?.custo; return c && Number.isInteger(c.v) && c.v > 0 ? { v: c.v, u: c.u as ChaveMoeda } : null; };
const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível gravar. Nada foi alterado.");

function useNomeDoItem() {
  const documentos = useDocumentoDoExemplar(), exemplares = useExemplares();
  return (i: ItemDeNpc) => documentos.de(i)?.title || exemplares.nome(i) || i.customName || nomeIdentificado(i.itemId, i.baseItemId) || srdItem(i.itemId)?.nome || i.itemId;
}

/** Depósitos do NPC: a mesma área que a página do local mostra para os depósitos ligados a ele. */
export const ComercioNpc = ({ noteId, nome }: { noteId: string; nome: string }) => <Comercio noteId={noteId} nome={nome}/>;
/** Depósitos ligados a um local (com ou sem NPC responsável): as mesmas linhas, os mesmos cartões e as mesmas operações do NPC. */
export const ComercioLocal = ({ locationId, nome }: { locationId: string; nome: string }) => <Comercio locationId={locationId} nome={nome}/>;

function Comercio({ noteId, locationId, nome }: { noteId?: string; locationId?: string; nome: string }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, itens = useConhecimento().items, locais = itens.filter(x => x.category === "location");
  const npcs = itens.filter(x => x.category === "npc");
  const [suportado, setSuportado] = useState<boolean>(), [depositos, setDepositos] = useState<Deposito[]>([]), [erro, setErro] = useState("");
  const [negocio, setNegocio] = useState<{ de: string; item?: string }>(), [editando, setEditando] = useState<Deposito | "novo">();
  useEffect(() => {
    let vivo = true;
    if (!api?.bancoDeComercio) { setSuportado(false); return; }
    void api.bancoDeComercio().then(ok => { if (vivo) setSuportado(ok); }, () => { if (vivo) setSuportado(false); });
    return () => { vivo = false; };
  }, [api]);
  const ler = useCallback(() => { if (suportado && cid && api?.depositos) void api.depositos(cid, noteId ?? null, locationId).then(setDepositos, e => setErro(mensagem(e))); }, [api, cid, noteId, locationId, suportado]);
  useEffect(() => { setDepositos([]); ler(); window.addEventListener("focus", ler); window.addEventListener(EVENTO_CODEX, ler); return () => { window.removeEventListener("focus", ler); window.removeEventListener(EVENTO_CODEX, ler); }; }, [ler]);
  if (suportado === undefined) return null;
  if (!suportado) return locationId ? null : <p className="muted">Depósitos e comércio aguardam a atualização 0033 do banco.</p>;
  const executar = async (f: () => Promise<unknown>) => {
    setErro("");
    try { await f(); return true; } catch (e) { setErro(mensagem(e)); return false; } finally { ler(); }
  };
  return <section className="comercio ficha ficha-jogo" aria-label={`Comércio de ${nome}`}>
    {locationId && <h2>Comércio e depósitos</h2>}
    <div className="row">
      <button type="button" className="btn-secondary" disabled={!noteId && !depositos.length} onClick={() => setNegocio({ de: noteId ?? depositos[0].id })}><ArrowLeftRight size={14} aria-hidden="true"/> Vender, comprar ou transferir</button>
      <button type="button" className="btn-secondary" onClick={() => setEditando("novo")}><Plus size={14} aria-hidden="true"/> Novo depósito</button>
    </div>
    {erro && <Aviso erro t={erro}/>}
    {depositos.map(d => <CartaoDeDeposito key={d.id} deposito={d} local={locationId ? (npcs.find(n => n.id === d.noteId)?.title ?? "Sem responsável") : locais.find(l => l.id === d.locationId)?.title}
      onGravar={(items, prices) => executar(() => api!.conteudoDoDeposito!(cid!, d, items, prices))}
      onNegociar={item => setNegocio({ de: d.id, item })} onEditar={() => setEditando(d)}
      onExcluir={() => { if (window.confirm(`Excluir o depósito ${d.name}?`)) void executar(() => api!.excluirDeposito!(cid!, d.id)); }}/>)}
    {!depositos.length && <div className="comercio-vazio" role="status">
      <h3>{locationId ? "Nenhum depósito neste local" : `${nome} ainda não tem depósitos`}</h3>
      <p className="muted">Um depósito guarda itens e moedas à parte: o estoque de uma loja, um baú, um cofre. Crie um para organizar as mercadorias, definir preços e vender ou transferir pelo comércio.</p>
      <button type="button" className="btn-primary" onClick={() => setEditando("novo")}><Plus size={14} aria-hidden="true"/> Criar depósito</button>
    </div>}
    {editando && <JanelaDoDeposito deposito={editando === "novo" ? undefined : editando} locais={locais} responsaveis={locationId ? npcs : undefined} onFechar={() => setEditando(undefined)} erro={erro}
      onSalvar={async dados => { if (await executar(() => api!.salvarDeposito!(cid!, editando === "novo" ? null : editando.id, locationId ? dados.responsavel : noteId!, { ...dados, local: locationId ?? dados.local }))) setEditando(undefined); }}/>}
    {negocio && <Negociar noteId={noteId} nome={nome} rotuloDosLados={!noteId} depositos={depositos} inicial={negocio} onFechar={() => { setNegocio(undefined); ler(); }}/>}
  </section>;
}

function CartaoDeDeposito({ deposito: d, local, onGravar, onNegociar, onEditar, onExcluir }: { deposito: Deposito; local?: string;
  onGravar: (items: ItemDeNpc[], prices: Deposito["prices"]) => Promise<boolean>; onNegociar: (item: string) => void; onEditar: () => void; onExcluir: () => void }) {
  const nomeDe = useNomeDoItem(), [precificando, setPrecificando] = useState<ItemDeNpc>(), [base, setBase] = useState<string>(), [adicionando, setAdicionando] = useState(false), [imagens, setImagens] = useState<string>(), comGaleria = useGaleriaDeItens();
  const adicionar = (itemId: string, _rotulo?: string, escolhida?: string) => {
    if (precisaDeBase(itemId, escolhida)) { setBase(itemId); return; }
    setBase(undefined);
    const baseItemId = baseDoItem(itemId, escolhida), id = crypto.randomUUID(), preco = precoDoCatalogo(itemId);
    void onGravar([...d.items, { id, itemId, quantity: 1, equipped: false, origin: "acquired", ...(baseItemId ? { baseItemId } : {}) }], preco ? { ...d.prices, [id]: preco } : d.prices);
  };
  return <details className="comercio-deposito">
    <summary>{d.name} <span className="muted">{[d.kind === "estoque" ? "Estoque" : "Depósito", local, `${d.items.length} ${d.items.length === 1 ? "item" : "itens"}`].filter(Boolean).join(" · ")}</span></summary>
    <div className="row">
      <button type="button" className="btn-secondary" onClick={onEditar}><Pencil size={14} aria-hidden="true"/> Editar depósito</button>
      {d.items.length === 0 && <button type="button" className="btn-secondary danger" onClick={onExcluir}><Trash2 size={14} aria-hidden="true"/> Excluir depósito</button>}
    </div>
    <ul className="ficha-itens lista">{d.items.map(i => <CartaoDoExemplar key={i.id} item={i} nome={nomeDe(i)} imagem={<ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>}
      onAbrir={() => setPrecificando(i)} extra={<span className="comercio-preco">{textoDoPreco(d.prices[i.id])}</span>}
      acoes={[
        { rotulo: "Vender ou transferir", icone: ArrowLeftRight, acao: () => onNegociar(i.id) },
        { rotulo: "Preço e quantidade", icone: Tag, acao: () => setPrecificando(i) },
        ...(comGaleria ? [{ rotulo: "Gerenciar imagens", icone: Images, acao: () => setImagens(i.id) }] : []),
        { rotulo: "Descartar", icone: Trash2, perigo: true, acao: () => { if (window.confirm(`Descartar ${nomeDe(i)}?`)) void onGravar(d.items.filter(x => x.id !== i.id), d.prices); } },
      ]}/>)}</ul>
    {!adicionando
      ? <button type="button" className="btn-secondary" onClick={() => setAdicionando(true)}><Plus size={14} aria-hidden="true"/> Adicionar item</button>
      : <><button type="button" className="btn-link" onClick={() => setAdicionando(false)}>Fechar a busca de itens</button>
        <PesquisaDeItens rotulo="Adicionar item" nomeDoCampo={`Adicionar item a ${d.name}`} permitido={() => true} documentos={[]} rotuloDoBotao={n => `Adicionar ${n}`} onAdicionar={adicionar}/></>}
    {imagens && d.items.find(x => x.id === imagens) && <JanelaDeImagensDoItem itemId={itemDaGaleria(d.items.find(x => x.id === imagens)!)} nome={nomeDe(d.items.find(x => x.id === imagens)!)} escolhida={d.items.find(x => x.id === imagens)!.imageId}
      onEscolher={id => void onGravar(d.items.map(x => (x.id === imagens ? { ...x, imageId: id } : x)), d.prices)} onFechar={() => setImagens(undefined)}/>}
    {base && <JanelaDeBase itemId={base} onEscolher={b => adicionar(base, undefined, b)} onFechar={() => setBase(undefined)}/>}
    {precificando && <JanelaDePreco item={precificando} nome={nomeDe(precificando)} atual={d.prices[precificando.id]} onFechar={() => setPrecificando(undefined)}
      onSalvar={async (quantity, preco) => {
        const prices = { ...d.prices };
        if (preco) prices[precificando.id] = preco; else delete prices[precificando.id];
        if (await onGravar(d.items.map(x => (x.id === precificando.id ? { ...x, quantity } : x)), prices)) setPrecificando(undefined);
      }}/>}
  </details>;
}

function CampoDePreco({ valor, moeda, onValor, onMoeda }: { valor: string; moeda: ChaveMoeda; onValor: (v: string) => void; onMoeda: (m: ChaveMoeda) => void }) {
  return <div className="row">
    <label>Preço unitário<input type="number" inputMode="numeric" min={0} value={valor} onChange={e => onValor(e.target.value)}/></label>
    <label>Moeda<select value={moeda} onChange={e => onMoeda(e.target.value as ChaveMoeda)}>{MOEDAS.map(m => <option key={m.chave} value={m.chave}>{m.nome}</option>)}</select></label>
  </div>;
}
const lerPreco = (texto: string, u: ChaveMoeda): Preco | null | undefined => (!texto.trim() ? null : /^\d{1,9}$/.test(texto.trim()) ? { v: Number(texto), u } : undefined);

function JanelaDePreco({ item, nome, atual, onSalvar, onFechar }: { item: ItemDeNpc; nome: string; atual?: Preco; onSalvar: (quantidade: number, preco: Preco | null) => void; onFechar: () => void }) {
  const [valor, setValor] = useState(atual ? String(atual.v) : ""), [moeda, setMoeda] = useState<ChaveMoeda>(atual?.u ?? "gp"), [q, setQ] = useState(String(item.quantity));
  const preco = lerPreco(valor, moeda), n = Number(q), ok = preco !== undefined && Number.isInteger(n) && n >= 1 && n <= 9999;
  return <Modal titulo={nome} onFechar={onFechar} sistema="sistema-dnd" acoes={<button type="button" className="btn-primary" disabled={!ok} onClick={() => onSalvar(n, preco!)}>Salvar</button>}>
    {!item.objectId && <div>Quantidade <Quantidade valor={q} onChange={setQ} max={9999}/></div>}
    <CampoDePreco valor={valor} moeda={moeda} onValor={setValor} onMoeda={setMoeda}/>
    <p className="muted">Sem preço, o item aparece como "A negociar".</p>
  </Modal>;
}

function JanelaDoDeposito({ deposito, locais, responsaveis, erro, onSalvar, onFechar }: { deposito?: Deposito; locais: { id: string; title: string }[]; /** No local: o NPC responsável é opcional. */ responsaveis?: { id: string; title: string }[]; erro: string; onSalvar: (d: { nome: string; tipo: Deposito["kind"]; local: string | null; responsavel: string | null }) => void; onFechar: () => void }) {
  const [nome, setNome] = useState(deposito?.name ?? ""), [tipo, setTipo] = useState<Deposito["kind"]>(deposito?.kind ?? "deposito"), [local, setLocal] = useState(deposito?.locationId ?? ""), [resp, setResp] = useState(deposito?.noteId ?? "");
  return <Modal titulo={deposito ? "Editar depósito" : "Novo depósito"} onFechar={onFechar} sistema="sistema-dnd"
    acoes={<button type="button" className="btn-primary" disabled={!nome.trim()} onClick={() => onSalvar({ nome: nome.trim(), tipo, local: local || null, responsavel: resp || null })}>Salvar depósito</button>}>
    <label>Nome<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)}/></label>
    <label>Uso<select value={tipo} onChange={e => setTipo(e.target.value as Deposito["kind"])}><option value="deposito">Depósito</option><option value="estoque">Estoque à venda</option></select></label>
    {responsaveis
      ? <label>NPC responsável<select value={resp} onChange={e => setResp(e.target.value)}><option value="">Sem responsável</option>{responsaveis.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
      : <label>Local da campanha<select value={local} onChange={e => setLocal(e.target.value)}><option value="">Nenhum</option>{locais.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

function Negociar({ noteId, nome, rotuloDosLados, depositos, inicial, onFechar }: { noteId?: string; nome: string; rotuloDosLados?: boolean; depositos: Deposito[]; inicial: { de: string; item?: string }; onFechar: () => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, identidades = useIdentidades(), nomeDe = useNomeDoItem();
  const [de, setDe] = useState(inicial.de), [item, setItem] = useState(inicial.item ?? ""), [para, setPara] = useState("");
  const [lista, setLista] = useState<ItemDeNpc[]>(), [q, setQ] = useState("1"), [valor, setValor] = useState(""), [moeda, setMoeda] = useState<ChaveMoeda>("gp");
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const lados = [...(noteId ? [{ id: noteId, nome: `${nome} (pessoal)` }] : []), ...depositos.map(d => ({ id: d.id, nome: rotuloDosLados ? d.name : `${nome}: ${d.name}` }))];
  const personagens = identidades.items.filter(p => p.id !== noteId);
  const todos = [...lados, ...personagens.map(p => ({ id: p.id, nome: p.nome }))];
  const doNpc = (id: string) => lados.some(l => l.id === id);
  useEffect(() => {
    let vivo = true; setLista(undefined); setErro("");
    void api!.guardador!(cid!, de).then(r => { if (vivo) setLista(r.items); }, e => { if (vivo) { setLista([]); setErro(mensagem(e)); } });
    return () => { vivo = false; };
  }, [api, cid, de]);
  const atual = lista?.find(i => i.id === item);
  // o preço sugerido vem do estoque e, sem ele, do catálogo; entre os lugares do próprio NPC não há pagamento
  useEffect(() => {
    if (!atual) return;
    const sugerido = depositos.find(d => d.id === de)?.prices[atual.id] ?? precoDoCatalogo(atual.itemId);
    setValor(sugerido ? String(sugerido.v) : ""); setMoeda(sugerido?.u ?? "gp"); setQ("1");
  }, [atual?.id, de]);
  const interno = doNpc(de) && doNpc(para), n = Number(q), preco = interno ? null : lerPreco(valor, moeda);
  const ok = !!atual && !!para && para !== de && Number.isInteger(n) && n >= 1 && n <= atual.quantity && preco !== undefined;
  // a mesma operação só é repetida para o mesmo pedido: se a resposta se perder, nada é vendido duas vezes
  const operacao = useRef({ pedido: "", id: "" });
  const confirmar = async () => {
    const pedido: Negocio = { de, para, item, quantidade: n, preco: preco && preco.v > 0 ? preco : null }, chave = JSON.stringify(pedido);
    if (operacao.current.pedido !== chave) operacao.current = { pedido: chave, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try { await api!.negociar!(cid!, pedido, operacao.current.id); avisarSucesso(pedido.preco ? "Negócio concluído." : "Item transferido."); avisarConhecimento(); onFechar(); }
    catch (e) { setErro(mensagem(e)); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Vender, comprar ou transferir" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? "Gravando…" : "Confirmar"}</button>}>
    <label>De<select value={de} onChange={e => { setDe(e.target.value); setItem(""); }}>{todos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
    <label>Item<select value={item} onChange={e => setItem(e.target.value)} disabled={!lista}><option value="">{lista && !lista.length ? "Nenhum item" : "Escolher…"}</option>{lista?.map(i => <option key={i.id} value={i.id}>{nomeDe(i)} (×{i.quantity})</option>)}</select></label>
    <label>Para<select value={para} onChange={e => setPara(e.target.value)}><option value="">Escolher…</option>{todos.filter(p => p.id !== de).map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
    {atual && atual.quantity > 1 && <div>Quantidade <Quantidade valor={q} onChange={setQ} max={atual.quantity}/></div>}
    {!interno && <>
      <CampoDePreco valor={valor} moeda={moeda} onValor={setValor} onMoeda={setMoeda}/>
      <p className="muted">{preco && preco.v > 0 ? `Quem recebe paga ${textoDoPreco({ v: preco.v * (n || 0), u: preco.u })} a quem entrega.` : "Sem preço, a transferência é gratuita."}</p>
    </>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
