// Recipientes cadastrados no Compêndio (um baú de uma masmorra, por exemplo) usados num encontro (0040).
// O encontro guarda só a referência: o conteúdo nunca é copiado. "Coletar" retira do recipiente original e acrescenta a recompensa ao encontro numa única operação;
// a distribuição seguinte é a mesma dos outros tesouros. Duplicar ou restaurar o encontro não cria estoque: a cópia aponta para o mesmo recipiente.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link2, PackageMinus, Unlink } from "lucide-react";
import { useCampaigns } from "./CampaignsContext";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from "./compendio/conhecimento";
import { MOEDAS } from "./moedas/moedas";
import { useNomeDoItem, type Deposito } from "./npc/Comercio";
import type { ColetaNoEncontro } from "./npc/InventarioNpc";
import type { Encontro } from "./combate";
import { Modal } from "./ui/Modal";
import { Aviso } from "./Diario";

export function RecipientesNoEncontro({ enc, salvar, coleta }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Omit<ColetaNoEncontro, "encontroId"> }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, itens = useConhecimento().items, nomeDe = useNomeDoItem();
  const [disponivel, setDisponivel] = useState<boolean>(), [todos, setTodos] = useState<Deposito[]>([]), [vinculando, setVinculando] = useState(false), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const ids = enc.armazenamentos ?? [];
  // a mesma operação é reaproveitada se a resposta se perder: o servidor não retira duas vezes
  const pendentes = useRef(new Map<string, string>());
  const operacaoDe = (chave: string) => { let op = pendentes.current.get(chave); if (!op) { op = crypto.randomUUID(); pendentes.current.set(chave, op); } return op; };
  useEffect(() => {
    let vivo = true;
    void (api?.armazenamentos?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setDisponivel(ok); }, () => { if (vivo) setDisponivel(false); });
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
    {ligados.map(d => {
      const moedas = MOEDAS.filter(m => ((d.coins as Record<string, number>)[m.chave] ?? 0) > 0 && ["cp", "sp", "gp"].includes(m.chave));
      return <section key={d.id} className="loot-recipiente" aria-label={`Recipiente ${d.name}`}>
        <div className="row"><h5>{d.name}</h5><small className="muted">{[titulo(d.locationId) && `Local: ${titulo(d.locationId)}`, titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`].filter(Boolean).join(" · ")}</small>
          <button type="button" className="btn-link" aria-label={`Remover ${d.name} do encontro`} onClick={() => mudar(ids.filter(x => x !== d.id))}><Unlink size={13} aria-hidden="true"/> Remover do encontro</button></div>
        {d.items.length === 0 && moedas.length === 0 && <p className="muted">Vazio.</p>}
        <ul className="npc-itens">
          {d.items.map(i => <li key={i.id}><span><strong>{i.quantity}×</strong> {nomeDe(i)}</span>
            <button type="button" className="btn-secondary" disabled={ocupado || !coleta?.pronto} aria-label={`Coletar ${nomeDe(i)} de ${d.name}`} onClick={() => void coletar(d, `item:${i.id}`, { item: i.id }, i.quantity, nomeDe(i))}><PackageMinus size={14} aria-hidden="true"/> Coletar</button></li>)}
          {moedas.map(m => <li key={m.chave}><span><strong>{(d.coins as Record<string, number>)[m.chave]}</strong> {m.nome}</span>
            <button type="button" className="btn-secondary" disabled={ocupado || !coleta?.pronto} aria-label={`Coletar ${m.nome} de ${d.name}`} onClick={() => void coletar(d, `moeda:${m.chave}`, { moeda: m.chave }, (d.coins as Record<string, number>)[m.chave], m.nome)}><PackageMinus size={14} aria-hidden="true"/> Coletar</button></li>)}
        </ul>
      </section>;
    })}
    {vinculando && <Modal titulo="Vincular recipiente" onFechar={() => setVinculando(false)} sistema="sistema-dnd">
      <ul className="arm-vinculo-lista">{candidatos.map(d => <li key={d.id}><span>{[d.name, titulo(d.locationId) && `Local: ${titulo(d.locationId)}`, titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`].filter(Boolean).join(" · ")}</span>
        <button type="button" className="btn-secondary" aria-label={`Vincular ${d.name}`} onClick={() => { mudar([...ids, d.id]); setVinculando(false); }}>Vincular</button></li>)}</ul>
    </Modal>}
  </section>;
}
