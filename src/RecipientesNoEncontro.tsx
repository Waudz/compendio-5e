import { CartaoDoExemplar } from "./itens/CartaoDoExemplar";
import { JanelaDoExemplar } from "./itens/JanelaDoExemplar";
// Recipientes cadastrados no Compêndio (um baú de uma masmorra, por exemplo) usados num encontro (0040).
// O encontro guarda só a referência: o conteúdo nunca é copiado. "Coletar" retira do recipiente original e acrescenta a recompensa ao encontro numa única operação;
// a distribuição seguinte é a mesma dos outros tesouros. Duplicar ou restaurar o encontro não cria estoque: a cópia aponta para o mesmo recipiente.
import { useCallback, useEffect, useRef, useState } from "react";
import { Coins, Link2, PackageMinus, Unlink } from "lucide-react";
import { ImagemDoExemplar } from "./itens/ImagemDoExemplar";
import { TabelaDeMovimentacao, type LinhaMov } from "./itens/Movimentacao";
import { alternarPeloCartao, BarraDeSelecao, MarcaDeSelecao, useSelecaoDe } from "./ui/SelecaoMultipla";
import { useCampaigns } from "./CampaignsContext";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from "./compendio/conhecimento";
import { MOEDAS } from "./moedas/moedas";
import { useNomeDoItem, type Deposito } from "./npc/Comercio";
import type { ColetaNoEncontro } from "./npc/InventarioNpc";
import type { Encontro } from "./combate";
import { Modal } from "./ui/Modal";
import { Aviso } from "./Diario";

type Pedido = { d: Deposito; chaves: string[] };
/** Coleta vários itens e moedas de um recipiente de uma vez (o mesmo desenho das outras movimentações). O conteúdo continua no recipiente original. */
function JanelaDeColeta({ d, chaves, enc, coleta, emLote, onFechar, onConcluir }: { d: Deposito; chaves: string[]; enc: Encontro; coleta: Omit<ColetaNoEncontro, "encontroId">; emLote: boolean; onFechar: () => void; onConcluir: () => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, nomeDe = useNomeDoItem(), coins = d.coins as Record<string, number>;
  const inicial: LinhaMov[] = chaves.flatMap((c): LinhaMov[] => {
    const [tipo, id] = [c.slice(0, c.indexOf(":")), c.slice(c.indexOf(":") + 1)];
    if (tipo === "item") { const i = d.items.find(x => x.id === id); return i ? [{ chave: c, nome: nomeDe(i), imagem: <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>, disponivel: i.quantity, quantidade: i.quantity }] : []; }
    const m = MOEDAS.find(x => x.chave === id);
    return m && coins[id] > 0 ? [{ chave: c, nome: m.nome, imagem: <span className="item-imagem" aria-hidden="true"><Coins aria-hidden="true"/></span>, disponivel: coins[id], quantidade: coins[id] }] : [];
  });
  const [linhas, setLinhas] = useState(inicial), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  // a mesma operação é reaproveitada se a resposta se perder: o servidor não retira duas vezes
  const ops = useRef(new Map<string, string>());
  const ok = linhas.length > 0 && coleta.pronto && (emLote || linhas.length === 1);
  const confirmar = async () => {
    setOcupado(true); setErro("");
    const entradas = linhas.map(l => { const chave = `${d.id}:${l.chave}:${l.quantidade}`; const op = ops.current.get(chave) ?? crypto.randomUUID(); ops.current.set(chave, op);
      return l.chave.startsWith("item:") ? { item: l.chave.slice(5), quantidade: l.quantidade, operacao: op, nome: l.nome } : { moeda: l.chave.slice(6), quantidade: l.quantidade, operacao: op, nome: l.nome }; });
    try {
      if (emLote && api?.coletarLoteDoDeposito) await api.coletarLoteDoDeposito(cid!, d.id, entradas, { id: enc.id, versao: coleta.versao() });
      else { const e = entradas[0]; await api!.coletarDoDeposito!(cid!, d.id, e.item ? { item: e.item } : { moeda: e.moeda }, e.quantidade, e.operacao, { id: enc.id, versao: coleta.versao(), nome: e.nome }); }
      ops.current.clear(); avisarConhecimento(); await coleta.reler(); onConcluir();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível coletar. Nada foi retirado."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Coletar do recipiente" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={720}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? "Coletando…" : "Confirmar coleta"}</button></>}>
    <div className="mov-janela">
      <p className="mov-sub">{d.name} → recompensas de {enc.nome} · {linhas.length} {linhas.length === 1 ? "selecionado" : "selecionados"}</p>
      {linhas.length === 0 ? <p className="muted" role="status">Nada para coletar.</p>
        : <TabelaDeMovimentacao linhas={linhas} comPreco={false} vocabulo="item" onMudar={(c, parte) => setLinhas(ls => ls.map(l => (l.chave === c ? { ...l, ...parte } : l)))} onRemover={c => setLinhas(ls => ls.filter(l => l.chave !== c))}/>}
      {!emLote && linhas.length > 1 && <p className="mov-ajuda" role="status">Coletar vários de uma vez exige a atualização 0041 do banco. Deixe uma linha e repita.</p>}
      {erro && <Aviso erro t={erro}/>}
    </div>
  </Modal>;
}

/** Um recipiente ligado ao encontro, com seleção múltipla para coletar vários itens e moedas numa só operação. */
function RecipienteLigado({ d, titulo, ocupado, coleta, nomeDe, onColetar, onRemover, onColetarUm }: { d: Deposito; titulo: (id: string | null) => string | undefined; ocupado: boolean; coleta?: Omit<ColetaNoEncontro, "encontroId">; nomeDe: (i: Deposito["items"][number]) => string; onColetar: (chaves: string[]) => void; onRemover: () => void; onColetarUm: (chave: string, alvo: { item?: string; moeda?: string }, quantidade: number, rotulo: string) => void }) {
  const coins = d.coins as Record<string, number>, moedas = MOEDAS.filter(m => (coins[m.chave] ?? 0) > 0 && ["cp", "sp", "gp"].includes(m.chave));
  const chaves = [...d.items.map(i => `item:${i.id}`), ...moedas.map(m => `moeda:${m.chave}`)], sel = useSelecaoDe(chaves), [vendo, setVendo] = useState<string>();
  return <section className="loot-recipiente" aria-label={`Recipiente ${d.name}`}>
    <div className="row"><h5>{d.name}</h5><small className="muted">{[titulo(d.locationId) && `Local: ${titulo(d.locationId)}`, titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`].filter(Boolean).join(" · ")}</small>
      <button type="button" className="btn-link" aria-label={`Remover ${d.name} do encontro`} onClick={onRemover}><Unlink size={13} aria-hidden="true"/> Remover do encontro</button></div>
    {chaves.length === 0 && <p className="muted">Vazio.</p>}
    {coleta && <BarraDeSelecao selecao={sel} acoes={<>
      <button type="button" className="btn-primary" disabled={ocupado || !coleta.pronto} onClick={() => onColetar([...sel.marcados])}><PackageMinus size={14} aria-hidden="true"/> Coletar</button>
    </>}/>}
    {d.items.length > 0 && <div className="ficha ficha-jogo arm-conteudo"><ul className="ficha-itens lista">{d.items.map(i => <CartaoDoExemplar key={i.id} item={i} nome={nomeDe(i)} imagem={<ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>} acoes={[]} onAbrir={() => setVendo(i.id)}
      selecao={sel.ativa ? { marcado: sel.marcado(`item:${i.id}`), onAlternar: () => sel.alternar(`item:${i.id}`) } : undefined}
      acaoRapida={<button type="button" className="btn-secondary" disabled={ocupado || !coleta?.pronto} aria-label={`Coletar ${nomeDe(i)} de ${d.name}`} onClick={() => onColetarUm(`item:${i.id}`, { item: i.id }, i.quantity, nomeDe(i))}><PackageMinus size={14} aria-hidden="true"/> Coletar</button>}/>)}</ul></div>}
    {vendo && d.items.some(i => i.id === vendo) && <JanelaDoExemplar item={d.items.find(i => i.id === vendo)!} nome={nomeDe(d.items.find(i => i.id === vendo)!)} acoes={[]} onFechar={() => setVendo(undefined)}/>}
    <ul className="npc-itens">
      {moedas.map(m => <li key={m.chave} className={sel.marcado(`moeda:${m.chave}`) ? "selecionado" : ""} onClickCapture={alternarPeloCartao(sel.ativa ? () => sel.alternar(`moeda:${m.chave}`) : undefined)}>{sel.ativa && <MarcaDeSelecao marcado={sel.marcado(`moeda:${m.chave}`)} rotulo={`Selecionar ${m.nome}`} onAlternar={() => sel.alternar(`moeda:${m.chave}`)}/>}<span><strong>{coins[m.chave]}</strong> {m.nome}</span>
        <button type="button" className="btn-secondary" disabled={ocupado || !coleta?.pronto} aria-label={`Coletar ${m.nome} de ${d.name}`} onClick={() => onColetarUm(`moeda:${m.chave}`, { moeda: m.chave }, coins[m.chave], m.nome)}><PackageMinus size={14} aria-hidden="true"/> Coletar</button></li>)}
    </ul>
  </section>;
}

export function RecipientesNoEncontro({ enc, salvar, coleta }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Omit<ColetaNoEncontro, "encontroId"> }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, itens = useConhecimento().items, nomeDe = useNomeDoItem();
  const [coletando, setColetando] = useState<Pedido>(), [emLote, setEmLote] = useState(false), [disponivel, setDisponivel] = useState<boolean>(), [todos, setTodos] = useState<Deposito[]>([]), [vinculando, setVinculando] = useState(false), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const ids = enc.armazenamentos ?? [];
  // a mesma operação é reaproveitada se a resposta se perder: o servidor não retira duas vezes
  const pendentes = useRef(new Map<string, string>());
  const operacaoDe = (chave: string) => { let op = pendentes.current.get(chave); if (!op) { op = crypto.randomUUID(); pendentes.current.set(chave, op); } return op; };
  useEffect(() => {
    let vivo = true;
    void (api?.armazenamentos?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setDisponivel(ok); }, () => { if (vivo) setDisponivel(false); });
    void (api?.movimentacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEmLote(ok); }, () => undefined);
    return () => { vivo = false; };
  }, [api]);
  const ler = useCallback(() => { if (disponivel && cid && api?.todosOsDepositos) void api.todosOsDepositos(cid).then(setTodos, e => setErro(e instanceof Error ? e.message : "Não foi possível ler os recipientes.")); }, [api, cid, disponivel]);
  useEffect(() => { ler(); window.addEventListener(EVENTO_CODEX, ler); return () => window.removeEventListener(EVENTO_CODEX, ler); }, [ler]);
  if (!disponivel) return null;
  const ligados = ids.map(id => todos.find(d => d.id === id)).filter((d): d is Deposito => !!d);
  const candidatos = todos.filter(d => d.kind === "deposito" && !ids.includes(d.id));
  const titulo = (id: string | null) => itens.find(x => x.id === id)?.title;
  const mudar = (novos: string[]) => salvar({ ...enc, ...(novos.length ? { armazenamentos: novos } : { armazenamentos: undefined }) });
  const coletar = async (d: Deposito, chave: string, alvo: { item?: string; moeda?: string }, quantidade: number, rotulo: string) => {
    if (!coleta?.pronto) return;
    setOcupado(true); setErro("");
    try {
      await api!.coletarDoDeposito!(cid!, d.id, alvo, Math.min(9999, quantidade), operacaoDe(`${d.id}:${chave}`), { id: enc.id, versao: coleta.versao(), nome: rotulo });
      pendentes.current.delete(`${d.id}:${chave}`);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível coletar. Nada foi retirado."); }
    finally { setOcupado(false); ler(); avisarConhecimento(); await coleta.reler(); }   // o local e o NPC do recipiente se atualizam na hora
  };
  return <section className="enc-loot" aria-label="Recipientes do Compêndio">
    <div className="row">
      <h4>Recipientes do Compêndio <small className="muted">({ligados.length})</small></h4>
      <button type="button" className="btn-secondary" disabled={!candidatos.length} onClick={() => setVinculando(true)}><Link2 size={14} aria-hidden="true"/> Vincular recipiente</button>
    </div>
    <p className="muted">O conteúdo continua no recipiente original: ao coletar, o item sai dele e vira recompensa deste encontro.</p>
    {erro && <Aviso erro t={erro}/>}
    {coleta && !coleta.pronto && <p className="muted" role="status">Aguardando os encontros serem salvos antes de coletar.</p>}
    {ligados.length === 0 && <p className="muted">Nenhum recipiente vinculado.</p>}
    {ligados.map(d => <RecipienteLigado key={d.id} d={d} titulo={titulo} ocupado={ocupado} coleta={coleta} nomeDe={nomeDe} onColetar={chaves => setColetando({ d, chaves })}
      onRemover={() => mudar(ids.filter(x => x !== d.id))} onColetarUm={(chave, alvo, quantidade, rotulo) => void coletar(d, chave, alvo, quantidade, rotulo)}/>)}
    {coletando && coleta && <JanelaDeColeta d={ligados.find(x => x.id === coletando.d.id) ?? coletando.d} chaves={coletando.chaves} enc={enc} coleta={coleta} emLote={emLote} onFechar={() => setColetando(undefined)} onConcluir={() => { setColetando(undefined); ler(); }}/>}
    {vinculando && <Modal titulo="Vincular recipiente" onFechar={() => setVinculando(false)} sistema="sistema-dnd">
      <ul className="arm-vinculo-lista">{candidatos.map(d => <li key={d.id}><span>{[d.name, titulo(d.locationId) && `Local: ${titulo(d.locationId)}`, titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`].filter(Boolean).join(" · ")}</span>
        <button type="button" className="btn-secondary" aria-label={`Vincular ${d.name}`} onClick={() => { mudar([...ids, d.id]); setVinculando(false); }}>Vincular</button></li>)}</ul>
    </Modal>}
  </section>;
}
