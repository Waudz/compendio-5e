import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { comPersonalizacao, JanelaPersonalizar } from "../itens/PersonalizarExemplar";
import { itemDaCampanha } from "../catalogue/campanha";
import { nomeDeExibicao } from "../rules/nome-exibicao";
// Inventário de um NPC com ficha de criatura: pertence ao NPC (não ao modelo do Bestiário) e continua quando a ficha é trocada.
// Só o mestre. Cada mudança é gravada com versão; a coleta de loot retira daqui por uma operação única no servidor (0025).
import { useCallback, useEffect, useRef, useState } from "react";
import { Pencil, ArrowLeftRight, BookOpen, BookOpenText, Images, Info, PackageMinus, ScrollText, ShieldCheck, ShieldOff, Sparkles, Trash2 } from "lucide-react";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaDeImagensDoItem, useGaleriaDeItens } from "../itens/GaleriaDoItem";
import { itemDaGaleria } from "../itens/imagensDeItens";
import { JanelaDoExemplar } from "../itens/JanelaDoExemplar";
import { JanelaAdicionarItem, type ItemParaAdicionar } from "../itens/JanelaAdicionarItem";
import { Quantidade } from "../itens/Entrega";
import { JanelaMovimentacao, type LinhaMov, type PedidoMov } from "../itens/Movimentacao";
import { BarraDeSelecao, useSelecaoDe } from "../ui/SelecaoMultipla";
import { empilha } from "../itens/exemplar";
import { nomeIdentificado } from "../itens/identificacao";
import { ImagemDoDocumento, LeitorDocumento, useDocumentoDoExemplar } from "../documentos/Leitor";
import { AquisicaoDeDocumento, useDocumentosParaAdicionar } from "../documentos/AquisicaoDeDocumento";
import type { Documento } from "../compendio/conhecimento";
import { podeEquipar } from "../ficha/estadoJogo";
import { ExcluirItem, podeUsar } from "../ficha/DialogosItem";
import { idDasRegras } from "../catalogue/srd-2014-items";
import { avisarSucesso } from "../ui/aviso";
import { Modal } from "../ui/Modal";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import { useCampaigns } from "../CampaignsContext";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, type CodexApi } from "../compendio/conhecimento";
import { useExemplares } from "../compendio/exemplares";
import { registroSpec } from "../compendio/navegacao";
import type { TabSpec } from "../workspace";
import { useIdentidades } from "../compendio/consulta";
import { srdItem } from "../catalogue/srd-2014-items";
import { createPortal } from "react-dom";
import { CartaoMoedas } from "../moedas/CartaoMoedas";
import { MOEDAS, type ChaveMoeda } from "../moedas/moedas";
import { useMoedasDaCampanha } from "../RegistrosContext";
import { Aviso } from "../Diario";
import { ordenarItens, useOrdemDoInventario } from "../itens/ordenacao";
import { CabecalhoDoInventario, filtrarItens, FiltrosDoInventario, type FiltroInv, type VistaInv } from "../itens/CabecalhoDoInventario";
import "../ficha/ficha.css";

export type ItemDeNpc = { id: string; /** 0061: cargas gastas, levadas junto do exemplar. */ gasto?: number; itemId: string; quantity: number; equipped?: boolean; origin?: string; customName?: string; description?: string; objectId?: string; baseItemId?: string; imageId?: string; sintonia?: boolean; raridade?: import("../catalogue/item-schema").SrdItem["raridade"]; efeitos?: string; proprio?: import("../itens/proprio").DadosProprios };
export type InventarioDeNpc = { items: ItemDeNpc[]; coins: Partial<Record<ChaveMoeda, number>>; version: number };
/** Encontro em que a coleta acontece. `versao` é a dos encontros salvos; `pronto` é falso enquanto houver alteração não confirmada. */
export type ColetaNoEncontro = { encontroId: string; pronto: boolean; versao: () => number; /** Relê os encontros: a recompensa já foi gravada no servidor. */ reler: () => Promise<void> | void };

/** O banco guarda inventário de NPC (0025)? Nulo enquanto não se sabe. */
export function useBancoDeInventarioNpc(): boolean | null {
  const api = useCodexApi();
  const [estado, setEstado] = useState<{ api: CodexApi | null; ok: boolean }>();
  useEffect(() => {
    let vivo = true;
    if (!api?.inventarioNpc) { setEstado({ api, ok: false }); return; }
    void api.inventarioNpc().then(ok => { if (vivo) setEstado({ api, ok }); }, () => { if (vivo) setEstado({ api, ok: false }); });
    return () => { vivo = false; };
  }, [api]);
  return estado && estado.api === api ? estado.ok : null;
}

export function InventarioNpc({ noteId, nome, coleta, onOpenContent, moedasEm }: { noteId: string; nome: string; /** Onde mostrar o bloco de moedas (fora de seções recolhíveis). Sem alvo, fica junto dos itens. */ moedasEm?: HTMLElement | null; /** No encontro: cada linha ganha "Coletar". */ coleta?: ColetaNoEncontro; onOpenContent?: (s: TabSpec) => void }) {
  const exemplares = useExemplares();
  const [documentoAberto, setDocumentoAberto] = useState<Documento>();
  const [adicionando, setAdicionando] = useState(false), [imagens, setImagens] = useState<string>(), comGaleria = useGaleriaDeItens();
  const [aberto, setAberto] = useState<{ tipo: "detalhes" | "transferir" | "descartar"; id: string }>();
  const [personalizando, setPersonalizando] = useState<string>();
  const documentos = useDocumentoDoExemplar(), paraAdicionar = useDocumentosParaAdicionar(true);
  const api = useCodexApi(), { active } = useCampaigns(), cid = active?.campaign.id, suportado = useBancoDeInventarioNpc();
  const identidades = useIdentidades(), { ativas } = useMoedasDaCampanha(cid);
  const [inv, setInv] = useState<InventarioDeNpc>(), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const [transferindo, setTransferindo] = useState<string[]>(), [emLote, setEmLote] = useState(false);
  useEffect(() => { let vivo = true; void (api?.movimentacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEmLote(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const sel = useSelecaoDe((inv?.items ?? []).map(i => i.id));
  const [vista, setVista] = useState<VistaInv>("lista"), [busca, setBusca] = useState(""), [filtro, setFiltro] = useState<FiltroInv>("todos");
  const [ordem, setOrdem] = useOrdemDoInventario("npc");
  // a mesma operação é reaproveitada se a resposta se perder: o servidor não retira duas vezes
  const pendentes = useRef(new Map<string, string>());
  const operacaoDe = (chave: string) => { let op = pendentes.current.get(chave); if (!op) { op = crypto.randomUUID(); pendentes.current.set(chave, op); } return op; };
  const ler = useCallback(() => { if (suportado && api?.lerInventarioNpc && cid) void api.lerInventarioNpc(cid, noteId).then(setInv, e => setErro(e instanceof Error ? e.message : "Não foi possível ler o inventário.")); }, [api, cid, noteId, suportado]);
  useEffect(() => { setInv(undefined); ler(); const semFoco = aoVoltarParaAJanela(ler); window.addEventListener(EVENTO_CODEX, ler); return () => { semFoco(); window.removeEventListener(EVENTO_CODEX, ler); }; }, [ler]);
  const nomeDe = (i: ItemDeNpc) => documentos.de(i)?.title || exemplares.nome(i) || i.customName || nomeIdentificado(i.itemId, i.baseItemId) || srdItem(i.itemId)?.nome || i.itemId;
  const executar = async (f: () => Promise<InventarioDeNpc>) => {
    setOcupado(true); setErro("");
    try { setInv(await f()); return true; }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível gravar. Nada foi alterado."); ler(); return false; }
    finally { setOcupado(false); }
  };
  const gravar = (items: ItemDeNpc[], coins = inv!.coins) => executar(() => api!.salvarInventarioNpc!(cid!, noteId, inv!.version, items, coins));
  const entregar = async (chave: string, alvo: { item?: string; moeda?: ChaveMoeda }, quantidade: number, personagem: string) => {
    const ok = await executar(() => api!.retirarDoNpc!(cid!, noteId, alvo, quantidade, operacaoDe(chave), personagem));
    if (ok) { pendentes.current.delete(chave); avisarSucesso(`Entregue a ${personagens.find(p => p.id === personagem)?.nome ?? "o personagem"}.`); }
    return ok;
  };
  // retirada e recompensa são uma transação no servidor: ou as duas acontecem, ou nenhuma
  const coletar = async (chave: string, alvo: { item?: string; moeda?: ChaveMoeda }, quantidade: number, rotulo: string) => {
    if (!coleta?.pronto) return;
    const operacao = operacaoDe(chave);
    if (await executar(() => api!.coletarDoNpc!(cid!, noteId, alvo, Math.min(9999, quantidade), operacao, { id: coleta.encontroId, versao: coleta.versao(), nome: rotulo }))) pendentes.current.delete(chave);
    await coleta.reler();
  };

  if (suportado === false) return <section className="ficha-bloco" aria-label={`Inventário de ${nome}`}><p className="muted">O inventário de NPCs ainda não está disponível nesta campanha. Nada é perdido.</p></section>;
  if (!inv) return <p role="status">{erro || "Carregando inventário…"}</p>;
  const atual = aberto && inv.items.find(i => i.id === aberto.id);
  const trocar = (i: ItemDeNpc, patch: Partial<ItemDeNpc>) => void gravar(inv.items.map(x => (x.id === i.id ? { ...x, ...patch } : x)));
  const equipar = (i: ItemDeNpc) => trocar(i, { equipped: !i.equipped });
  const quantidadeDe = (i: ItemDeNpc, n: number) => trocar(i, { quantity: n });
  const maisUm = (i: ItemDeNpc) => empilha(i) ? quantidadeDe(i, Math.min(9999, i.quantity + 1)) : void gravar([...inv.items, { id: crypto.randomUUID(), itemId: i.itemId, quantity: 1, equipped: false, origin: "acquired", ...(i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.imageId ? { imageId: i.imageId } : {}) }]);
  const remover = (i: ItemDeNpc) => void gravar(inv.items.filter(x => x.id !== i.id));
  const descartar = (i: ItemDeNpc) => setAberto({ tipo: "descartar", id: i.id });
  const adicionar = async (selecionados: ItemParaAdicionar[]) => {
    const novos: ItemDeNpc[] = selecionados.map(({ nome, ...item }) => ({ ...item, id: crypto.randomUUID(), equipped: false, origin: "acquired" }));
    const ok = await gravar([...inv.items, ...novos]);
    if (ok) avisarSucesso("Itens adicionados.");
    return ok;
  };
  const acoes = (i: ItemDeNpc): AcaoDeMenu[] => {
    const doc = documentos.de(i), descoberta = exemplares.descobertaDe(i);
    return [
      { rotulo: doc ? "Ler" : "Ver detalhes", icone: doc ? BookOpenText : Info, acao: () => setAberto({ tipo: "detalhes", id: i.id }) },
      ...(!doc && descoberta && onOpenContent ? [{ rotulo: "Abrir descoberta", icone: BookOpen, acao: () => onOpenContent(registroSpec(descoberta.entryId, descoberta.title)) }] : []),
      ...(!doc && podeEquipar(idDasRegras(i)) ? [{ rotulo: i.equipped ? "Desequipar" : "Equipar", icone: i.equipped ? ShieldOff : ShieldCheck, acao: () => equipar(i) }] : []),
      ...(!doc && podeUsar(i.itemId) ? [{ rotulo: "Usar", icone: Sparkles, acao: () => (i.quantity > 1 ? quantidadeDe(i, i.quantity - 1) : remover(i)) }] : []),
      ...(!doc && !descoberta && comGaleria && !coleta ? [{ rotulo: "Gerenciar imagens", icone: Images, acao: () => setImagens(i.id) }] : []),
      ...(personagens.length ? [{ rotulo: "Transferir", icone: ArrowLeftRight, acao: () => (janelaUnica ? setTransferindo([i.id]) : setAberto({ tipo: "transferir", id: i.id })) }] : []),
      ...(!doc && !i.objectId && srdItem(i.itemId) && !itemDaCampanha(i.itemId)?.mascara ? [{ rotulo: "Personalizar exemplar", icone: Pencil, acao: () => setPersonalizando(i.id) }] : []),
      { rotulo: "Descartar", icone: Trash2, perigo: true, acao: () => descartar(i) },
    ];
  };
  const personagens = identidades.items.filter(p => p.id !== noteId && p.situacao !== "npc").map(p => ({ id: p.id, nome: nomeDeExibicao(p.nome, p.alcunha, "both") }));
  // a janela única de movimentação serve quando o banco tem as operações de comércio (0033); antes disso vale a entrega simples de sempre
  const janelaUnica = !!api?.negociar && !coleta;
  const confirmarTransferencia = async (p: PedidoMov, operacao: string) => {
    if (emLote && api!.negociarEmLote) await api!.negociarEmLote(cid!, { de: noteId, para: p.contraparte, pagar: false, linhas: p.linhas.map(x => ({ item: x.chave, quantidade: x.quantidade, preco: null })) }, operacao);
    else { const x = p.linhas[0]; await api!.negociar!(cid!, { de: noteId, para: p.contraparte, item: x.chave, quantidade: x.quantidade, preco: null }, operacao); }
    avisarSucesso("Itens transferidos."); avisarConhecimento(); setTransferindo(undefined); sel.limpar(); ler();
  };
  const moedasComSaldo = MOEDAS.map(m => m.chave).filter(k => ativas.includes(k)&&(inv.coins[k] ?? 0) > 0);
  const blocoDeMoedas = <section className="ficha-bloco ficha-moedas-area" aria-label="Moedas"><div className="ficha-titulo"><h2>Moedas</h2></div>
    <CartaoMoedas carteira={inv.coins} ativas={ativas} onDefinir={(k, n) => void gravar(inv.items, { ...inv.coins, [k]: n })}/></section>;
  return <section className="ficha-pilha inventario-npc ficha ficha-jogo" aria-label={`Inventário de ${nome}`}>
    {erro && <Aviso erro t={erro}/>}
    {coleta && !coleta.pronto && <p className="muted" role="status">Aguardando os encontros serem salvos antes de coletar.</p>}
    {coleta
      ? moedasComSaldo.length > 0 && <ul className="npc-itens">{moedasComSaldo.map(k => { const rotulo = MOEDAS.find(m => m.chave === k)!.nome; return <li key={k}><span><strong>{inv.coins[k]}</strong> {rotulo}</span>
        <button type="button" className="btn-secondary" disabled={ocupado || !coleta.pronto} onClick={() => void coletar(`moeda:${k}`, { moeda: k }, inv.coins[k]!, rotulo)}><PackageMinus size={14} aria-hidden="true"/> Coletar</button></li>; })}</ul>
      : moedasEm !== undefined && !moedasEm ? null : moedasEm ? createPortal(blocoDeMoedas, moedasEm) : blocoDeMoedas}
    <section className={coleta ? "ficha-pilha" : "ficha-bloco"} aria-label="Itens">
    {!coleta && <CabecalhoDoInventario titulo="Itens" adicionando={false} onAdicionar={() => setAdicionando(true)} vista={vista} onVista={setVista} ordem={ordem} onOrdem={setOrdem} semOrdens={["novos"]}/>}
    {!coleta && inv.items.length > 0 && <FiltrosDoInventario documento={i => documentos.de(i)} itens={inv.items} texto={busca} onTexto={setBusca} filtro={filtro} onFiltro={setFiltro}/>}
    {inv.items.length === 0 && (!coleta || !moedasComSaldo.length) && <p className="muted">Nenhum item.</p>}
    {janelaUnica && personagens.length > 0 && <BarraDeSelecao selecao={sel} acoes={<>
      <button type="button" className="btn-primary" onClick={() => setTransferindo([...sel.marcados])}><ArrowLeftRight size={14} aria-hidden="true"/> Transferir</button>
    </>}/>}
    <ul className={"ficha-itens " + (coleta ? "lista" : vista)}>{(coleta ? inv.items : ordenarItens(filtrarItens(inv.items, { texto: busca, filtro, nome: nomeDe, documento: i => documentos.de(i) }), ordem, { nome: nomeDe })).map(i => {
      const doc = documentos.de(i), rotulo = nomeDe(i), capa = exemplares.imagem(i), abrir = () => setAberto({ tipo: "detalhes", id: i.id });
      return <CartaoDoExemplar key={i.id} item={i} nome={rotulo} quantidade={coleta || doc || i.objectId ? undefined : { max: 9999, onAjustar: d => quantidadeDe(i, Math.max(1, Math.min(9999, i.quantity + d))), onZerar: () => descartar(i) }} documento={doc?.type} acoes={coleta ? [] : acoes(i)} onAbrir={abrir} selecao={janelaUnica && personagens.length > 0 && sel.ativa ? { marcado: sel.marcado(i.id), onAlternar: () => sel.alternar(i.id) } : undefined}
        imagem={doc ? <ImagemDoDocumento doc={doc} tamanho={64}/> : capa === undefined ? <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/> : capa === null ? <span className="item-imagem"><ScrollText aria-hidden="true"/></span> : capa}
        acaoRapida={coleta
          ? <button type="button" className="btn-secondary" disabled={ocupado || !coleta.pronto} onClick={() => void coletar(`item:${i.id}`, { item: i.id }, i.quantity, rotulo)}><PackageMinus size={14} aria-hidden="true"/> Coletar</button>
          : doc ? <button type="button" className="item-acao" aria-label={`Ler ${rotulo}`} onClick={abrir}>Ler</button>
            : podeEquipar(idDasRegras(i)) ? <button type="button" className={"item-acao" + (i.equipped ? " ativa" : "")} aria-pressed={!!i.equipped} aria-label={i.equipped ? `Equipado: ${rotulo}` : `Equipar ${rotulo}`} disabled={ocupado} onClick={() => equipar(i)}>{i.equipped ? "Equipado" : "Equipar"}</button> : undefined}/>;
    })}</ul>
    </section>
    {adicionando && <JanelaAdicionarItem titulo={`Adicionar item a ${nome}`} documentos={paraAdicionar} onAdicionar={adicionar} onDocumento={setDocumentoAberto} onFechar={() => setAdicionando(false)}/>}
    {inv.items.filter(i => i.id === personalizando).map(i => <JanelaPersonalizar key={i.id} item={i} onFechar={() => setPersonalizando(undefined)}
      onSalvar={v => { void gravar(inv.items.map(x => x.id === i.id ? comPersonalizacao(x, v) : x)); setPersonalizando(undefined); }}/>)}
    {documentoAberto && <AquisicaoDeDocumento doc={documentoAberto} destino={{ id: noteId, nome }} mestre onFechar={() => { setDocumentoAberto(undefined); ler(); }}/>}
    {atual && aberto?.tipo === "detalhes" && <JanelaDoExemplar item={atual} nome={nomeDe(atual)} onFechar={() => setAberto(undefined)}
      acoes={acoes(atual).filter(a => !["Ver detalhes", "Ler", "Abrir descoberta"].includes(a.rotulo))}
      documento={documentos.de(atual) && <LeitorDocumento doc={documentos.de(atual)!}/>}
      quantidade={coleta || atual.objectId ? undefined : { menos: atual.quantity > 1 && !ocupado ? () => quantidadeDe(atual, atual.quantity - 1) : undefined, mais: ocupado ? undefined : () => maisUm(atual) }}/>}
    {transferindo && <JanelaMovimentacao modo="transferencia" origem={`Inventário de ${nome}`} rotuloContraparte="Destinatário" contrapartes={personagens} emLote={emLote}
      linhas={inv.items.filter(i => transferindo.includes(i.id)).map((i): LinhaMov => ({ chave: i.id, nome: nomeDe(i), imagem: <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>, disponivel: i.quantity, quantidade: 1 }))}
      onConfirmar={confirmarTransferencia} onFechar={() => setTransferindo(undefined)}/>}
    {atual && aberto?.tipo === "transferir" && <TransferirDoNpc nome={nomeDe(atual)} maximo={atual.quantity} personagens={personagens} ocupado={ocupado} erro={erro} onFechar={() => setAberto(undefined)}
      onTransferir={async (destino, q) => { if (await entregar(`entrega:${atual.id}:${destino}`, { item: atual.id }, q, destino)) setAberto(undefined); }}/>}
    {atual && aberto?.tipo === "descartar" && <ExcluirItem item={{ ...atual, equipped: !!atual.equipped, origin: "acquired" }} restrito={false} onExcluir={() => remover(atual)} onFechar={() => setAberto(undefined)}/>}
    {imagens && inv.items.find(i => i.id === imagens) && <JanelaDeImagensDoItem itemId={itemDaGaleria(inv.items.find(i => i.id === imagens)!)} nome={nomeDe(inv.items.find(i => i.id === imagens)!)} escolhida={inv.items.find(i => i.id === imagens)!.imageId}
      onEscolher={id => trocar(inv.items.find(i => i.id === imagens)!, { imageId: id })} onFechar={() => setImagens(undefined)}/>}
  </section>;
}

function TransferirDoNpc({ nome, maximo, personagens, ocupado, erro, onTransferir, onFechar }: { nome: string; maximo: number; personagens: { id: string; nome: string }[]; ocupado: boolean; erro: string; onTransferir: (destino: string, quantidade: number) => void; onFechar: () => void }) {
  const [destino, setDestino] = useState(""), [texto, setTexto] = useState("1"), n = Number(texto), valida = Number.isInteger(n) && n >= 1 && n <= maximo;
  return <Modal titulo={`Transferir ${nome}`} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<button type="button" className="btn-primary" disabled={!destino || !valida || ocupado} onClick={() => onTransferir(destino, n)}>{ocupado ? "Transferindo…" : "Transferir"}</button>}>
    <label>Destinatário<select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Escolher…</option>{personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
    {maximo > 1 && <div>Quantidade <Quantidade valor={texto} onChange={setTexto} max={maximo}/></div>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
