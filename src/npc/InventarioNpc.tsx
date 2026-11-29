// Inventário de um NPC com ficha de criatura: pertence ao NPC (não ao modelo do Bestiário) e continua quando a ficha é trocada.
// Só o mestre. Cada mudança é gravada com versão; a coleta de loot retira daqui por uma operação única no servidor (0025).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PackageMinus, Send, Trash2 } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { EVENTO_CODEX, useCodexApi, type CodexApi } from "../compendio/conhecimento";
import { useBancoDeItens } from "../compendio/dadosDaCampanha";
import { AdicionarDescoberta, useExemplares } from "../compendio/exemplares";
import { RegistrarDoInventario } from "../compendio/RegistrarComoDescoberta";
import { registroSpec } from "../compendio/navegacao";
import type { TabSpec } from "../workspace";
import { useIdentidades } from "../compendio/consulta";
import { aplicarDaCampanha, useDefinicoes } from "../compendio/definicoes";
import { srdItem, srdItemFile } from "../catalogue/srd-2014-items";
import { itemDaCampanha } from "../catalogue/campanha";
import { normalizar } from "../catalogue/nucleo/busca";
import { CartaoMoedas } from "../moedas/CartaoMoedas";
import { MOEDAS, type ChaveMoeda } from "../moedas/moedas";
import { useMoedasDaCampanha } from "../RegistrosContext";
import { Aviso } from "../Diario";
import "../ficha/ficha.css";

export type ItemDeNpc = { id: string; itemId: string; quantity: number; equipped?: boolean; origin?: string; customName?: string; description?: string; objectId?: string; baseItemId?: string };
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

export function InventarioNpc({ noteId, nome, coleta, onOpenContent }: { noteId: string; nome: string; /** No encontro: cada linha ganha "Coletar". */ coleta?: ColetaNoEncontro; onOpenContent?: (s: TabSpec) => void }) {
  const bancoDeItens = useBancoDeItens(), exemplares = useExemplares();
  const [adicionandoDescoberta, setAdicionandoDescoberta] = useState(false), [registrando, setRegistrando] = useState<ItemDeNpc>();
  const api = useCodexApi(), { active } = useCampaigns(), cid = active?.campaign.id, suportado = useBancoDeInventarioNpc();
  const definicoes = useDefinicoes(), identidades = useIdentidades(), { ativas } = useMoedasDaCampanha(cid);
  const [inv, setInv] = useState<InventarioDeNpc>(), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false), [busca, setBusca] = useState(""), [destino, setDestino] = useState<Record<string, string>>({});
  // a mesma operação é reaproveitada se a resposta se perder: o servidor não retira duas vezes
  const pendentes = useRef(new Map<string, string>());
  const operacaoDe = (chave: string) => { let op = pendentes.current.get(chave); if (!op) { op = crypto.randomUUID(); pendentes.current.set(chave, op); } return op; };
  const ler = useCallback(() => { if (suportado && api?.lerInventarioNpc && cid) void api.lerInventarioNpc(cid, noteId).then(setInv, e => setErro(e instanceof Error ? e.message : "Não foi possível ler o inventário.")); }, [api, cid, noteId, suportado]);
  useEffect(() => { setInv(undefined); ler(); window.addEventListener("focus", ler); window.addEventListener(EVENTO_CODEX, ler); return () => { window.removeEventListener("focus", ler); window.removeEventListener(EVENTO_CODEX, ler); }; }, [ler]);
  const catalogo = useMemo(() => aplicarDaCampanha("item", srdItemFile().items, definicoes.lista), [definicoes.lista]);
  const nomeDe = (i: ItemDeNpc) => exemplares.nome(i) || i.customName || catalogo.find(c => c.id === i.itemId)?.nome || srdItem(i.itemId)?.nome || i.itemId;
  const executar = async (f: () => Promise<InventarioDeNpc>) => {
    setOcupado(true); setErro("");
    try { setInv(await f()); return true; }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível gravar. Nada foi alterado."); ler(); return false; }
    finally { setOcupado(false); }
  };
  const gravar = (items: ItemDeNpc[], coins = inv!.coins) => executar(() => api!.salvarInventarioNpc!(cid!, noteId, inv!.version, items, coins));
  const entregar = async (chave: string, alvo: { item?: string; moeda?: ChaveMoeda }, quantidade: number, personagem: string) => {
    if (await executar(() => api!.retirarDoNpc!(cid!, noteId, alvo, quantidade, operacaoDe(chave), personagem))) pendentes.current.delete(chave);
  };
  // retirada e recompensa são uma transação no servidor: ou as duas acontecem, ou nenhuma
  const coletar = async (chave: string, alvo: { item?: string; moeda?: ChaveMoeda }, quantidade: number, rotulo: string) => {
    if (!coleta?.pronto) return;
    const operacao = operacaoDe(chave);
    if (await executar(() => api!.coletarDoNpc!(cid!, noteId, alvo, Math.min(9999, quantidade), operacao, { id: coleta.encontroId, versao: coleta.versao(), nome: rotulo }))) pendentes.current.delete(chave);
    await coleta.reler();
  };

  if (suportado === false) return <section className="ficha-bloco" aria-label={`Inventário de ${nome}`}><p className="muted">O inventário de NPCs aguarda a atualização 0025 do banco. Nada é perdido.</p></section>;
  if (!inv) return <p role="status">{erro || "Carregando inventário…"}</p>;
  const termo = normalizar(busca.trim()), achados = termo ? catalogo.filter(c => normalizar(c.nome).includes(termo)).slice(0, 8) : [];
  const personagens = identidades.items.filter(p => p.id !== noteId && p.situacao !== "npc");
  const moedasComSaldo = MOEDAS.map(m => m.chave).filter(k => (inv.coins[k] ?? 0) > 0);
  return <section className="ficha-pilha inventario-npc" aria-label={`Inventário de ${nome}`}>
    {erro && <Aviso erro t={erro}/>}
    {coleta && !coleta.pronto && <p className="muted" role="status">Aguardando os encontros serem salvos antes de coletar.</p>}
    {coleta
      ? moedasComSaldo.length > 0 && <ul className="npc-itens">{moedasComSaldo.map(k => { const rotulo = MOEDAS.find(m => m.chave === k)!.nome; return <li key={k}><span><strong>{inv.coins[k]}</strong> {rotulo}</span>
        <button type="button" className="btn-secondary" disabled={ocupado || !coleta.pronto} onClick={() => void coletar(`moeda:${k}`, { moeda: k }, inv.coins[k]!, rotulo)}><PackageMinus size={14} aria-hidden="true"/> Coletar</button></li>; })}</ul>
      : <CartaoMoedas carteira={inv.coins} ativas={ativas} onDefinir={(k, n) => void gravar(inv.items, { ...inv.coins, [k]: n })}/>}
    {inv.items.length === 0 && (!coleta || !moedasComSaldo.length) && <p className="muted">Nenhum item.</p>}
    <ul className="npc-itens">{inv.items.map(i => <li key={i.id} aria-label={nomeDe(i)}>
      <span className="npc-item-nome">{exemplares.imagem(i, 40)}<strong>{nomeDe(i)}</strong> <small className="muted">×{i.quantity}{i.equipped ? " · equipado" : ""}{exemplares.oculto(i) && !itemDaCampanha(i.itemId)?.documento ? " · não identificado" : ""}</small></span>
      {onOpenContent && exemplares.descobertaDe(i) && <button type="button" className="btn-link" aria-label={`Abrir descoberta: ${nomeDe(i)}`} onClick={() => { const d = exemplares.descobertaDe(i)!; onOpenContent(registroSpec(d.entryId, d.title)); }}>Abrir descoberta</button>}
      {!coleta && bancoDeItens && onOpenContent && !exemplares.descobertaDe(i) && <button type="button" className="btn-link" aria-label={`Registrar como descoberta: ${nomeDe(i)}`} onClick={() => setRegistrando(i)}>Registrar como descoberta</button>}
      {coleta
        ? <button type="button" className="btn-secondary" disabled={ocupado || !coleta.pronto} onClick={() => void coletar(`item:${i.id}`, { item: i.id }, i.quantity, nomeDe(i))}><PackageMinus size={14} aria-hidden="true"/> Coletar</button>
        : <span className="npc-item-acoes">
          <input type="number" min={1} max={9999} aria-label={`Quantidade de ${nomeDe(i)}`} defaultValue={i.quantity} key={`${i.id}:${i.quantity}`} disabled={ocupado}
            onBlur={e => { const n = Math.min(9999, Math.max(1, Math.trunc(Number(e.target.value)) || i.quantity)); if (n !== i.quantity) void gravar(inv.items.map(x => (x.id === i.id ? { ...x, quantity: n } : x))); }}/>
          <label className="check"><input type="checkbox" checked={!!i.equipped} disabled={ocupado} onChange={e => void gravar(inv.items.map(x => (x.id === i.id ? { ...x, equipped: e.target.checked } : x)))}/> Equipado</label>
          {personagens.length > 0 && <>
            <select aria-label={`Entregar ${nomeDe(i)} a`} value={destino[i.id] ?? ""} onChange={e => setDestino(d => ({ ...d, [i.id]: e.target.value }))}><option value="">Entregar a…</option>{personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
            <button type="button" className="btn-secondary" aria-label={`Entregar ${nomeDe(i)}`} disabled={ocupado || !destino[i.id]} onClick={() => void entregar(`entrega:${i.id}:${destino[i.id]}`, { item: i.id }, i.quantity, destino[i.id])}><Send size={14} aria-hidden="true"/></button>
          </>}
          <button type="button" className="btn-secondary danger" aria-label={`Remover ${nomeDe(i)}`} disabled={ocupado} onClick={() => { if (window.confirm(`Remover ${nomeDe(i)} do inventário de ${nome}?`)) void gravar(inv.items.filter(x => x.id !== i.id)); }}><Trash2 size={14} aria-hidden="true"/></button>
        </span>}
    </li>)}</ul>
    {!coleta && bancoDeItens && <button type="button" className="btn-secondary" onClick={() => setAdicionandoDescoberta(true)}>Adicionar Descoberta</button>}
    {adicionandoDescoberta && <AdicionarDescoberta holder={noteId} destinatario={nome} onFechar={() => { setAdicionandoDescoberta(false); ler(); }}/>}
    {registrando && onOpenContent && <RegistrarDoInventario holder={noteId} instance={registrando.id} objectId={registrando.objectId} nome={nomeDe(registrando)} item={srdItem(registrando.itemId)} onFechar={() => { setRegistrando(undefined); ler(); }} onOpenContent={onOpenContent}/>}
    {!coleta && <div className="npc-adicionar">
      <label>Adicionar item do catálogo<input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome do item…"/></label>
      {achados.length > 0 && <ul className="npc-itens">{achados.map(c => <li key={c.id}><span>{c.nome}</span><button type="button" className="btn-secondary" disabled={ocupado || inv.items.length >= 200} aria-label={`Adicionar ${c.nome}`}
        onClick={() => { setBusca(""); void gravar([...inv.items, { id: crypto.randomUUID(), itemId: c.id, quantity: 1, equipped: false, origin: "acquired" }]); }}>Adicionar</button></li>)}</ul>}
    </div>}
  </section>;
}
