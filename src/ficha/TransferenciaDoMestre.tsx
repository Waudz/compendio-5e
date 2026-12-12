import {useDenominacoesDaCampanha} from '../RegistrosContext';
/** Transferência completa do mestre (0060): itens e moedas do personagem para qualquer personagem, NPC (com ou sem ficha) ou recipiente
 *  persistente da campanha, numa única operação atômica do servidor. A janela só monta o pedido; desequipar, preservar a identificação,
 *  a aparência e as propriedades do exemplar é do banco. Jogador não usa esta janela: o banco também recusa. */
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Aviso } from "../Diario";
import { useConhecimento, useCodexApi, type LoteDeTransferencia } from "../compendio/conhecimento";
import { MOEDAS, type Carteira, type ChaveMoeda } from "../moedas/moedas";
import { TabelaDeMovimentacao, Passo, type LinhaMov } from "../itens/Movimentacao";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import { Modal } from "../ui/Modal";
import { useDestinos } from "./DialogosItem";

export type DestinoDoMestre = { id: string; nome: string; grupo: "Personagens" | "NPCs" | "Recipientes" | "Comércios"; detalhe?: string };
const GRUPOS: DestinoDoMestre["grupo"][] = ["Personagens", "NPCs", "Recipientes", "Comércios"];
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Todos os destinos possíveis do mestre, por categoria; o recipiente traz o local ao qual está vinculado. */
export function useDestinosDoMestre(campaignId: string | undefined, origem: string | undefined) {
  const { lista: personagens } = useDestinos(campaignId, origem), conhecimento = useConhecimento(), api = useCodexApi();
  const [depositos, setDepositos] = useState<DestinoDoMestre[] | null>(null);
  const itens = conhecimento.items;
  useEffect(() => {
    if (!campaignId || !api?.todosOsDepositos) { setDepositos([]); return; }
    let vivo = true;
    void api.todosOsDepositos(campaignId).then(ds => {
      if (!vivo) return;
      const nomeDe = (id: string | null) => { const e = id ? itens.find(x => x.id === id) : undefined; return e ? nomeDoRegistro(e) : undefined; };
      setDepositos(ds.map(d => ({ id: d.id, nome: d.name, grupo: d.kind === "estoque" ? "Comércios" as const : "Recipientes" as const,
        detalhe: [nomeDe(d.locationId) && `Local: ${nomeDe(d.locationId)}`, d.noteId && nomeDe(d.noteId) && `de ${nomeDe(d.noteId)}`].filter(Boolean).join(" · ") || "Sem local vinculado" })));
    }).catch(() => vivo && setDepositos([]));
    return () => { vivo = false; };
  }, [api, campaignId, itens]);
  const destinos = useMemo<DestinoDoMestre[] | null>(() => {
    if (personagens === null || depositos === null) return null;
    const comFicha = new Set(personagens.map(p => p.id));
    const npcs = itens.filter(e => e.category === "npc" && !comFicha.has(e.id) && e.id !== origem).map(e => ({ id: e.id, nome: nomeDoRegistro(e), grupo: "NPCs" as const, detalhe: "Sem ficha" }));
    const doPerfil = personagens.map(p => ({ id: p.id, nome: p.nome.replace(/ \(NPC\)$/, ""), grupo: (p.nome.endsWith("(NPC)") ? "NPCs" : "Personagens") as DestinoDoMestre["grupo"], detalhe: p.nome.endsWith("(NPC)") ? "Com ficha" : undefined }));
    return [...doPerfil, ...npcs, ...depositos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [personagens, depositos, itens, origem]);
  return destinos;
}

export function SeletorDeDestino({ destinos, valor, onChange }: { destinos: DestinoDoMestre[]; valor: string; onChange: (id: string) => void }) {
  const [busca, setBusca] = useState("");
  const q = norm(busca.trim());
  const visiveis = destinos.filter(d => !q || norm(d.nome).includes(q) || norm(d.detalhe ?? "").includes(q));
  return <div className="mov-campo">Destinatário
    <label className="mov-busca"><Search size={14} aria-hidden="true"/><input type="search" placeholder="Buscar pelo nome" aria-label="Buscar destinatário" value={busca} onChange={e => setBusca(e.target.value)}/></label>
    <div className="mov-destinos" role="listbox" aria-label="Destinatários">
      {GRUPOS.map(g => { const doGrupo = visiveis.filter(d => d.grupo === g); return doGrupo.length === 0 ? null : <div key={g} role="group" aria-label={g}>
        <small className="mov-grupo">{g}</small>
        {doGrupo.map(d => <button type="button" key={d.id} role="option" aria-selected={valor === d.id} className={"mov-destino" + (valor === d.id ? " ativo" : "")} onClick={() => onChange(d.id)}>
          <span>{d.nome}</span>{d.detalhe && <small>{d.detalhe}</small>}</button>)}
      </div>; })}
      {visiveis.length === 0 && <p className="muted" role="status">Nenhum destinatário encontrado.</p>}
    </div>
  </div>;
}

/** `linhas` já vêm no máximo (todas as unidades) quando `tudo`; o mestre ajusta ou retira o que não for. */
export function TransferenciaDoMestre({ campaignId, origemId, origemNome, linhas: iniciais, carteira, moedasMarcadas, onConfirmar, onFechar }: {
  campaignId: string; origemId: string; origemNome: string; linhas: LinhaMov[]; carteira: Carteira; /** Moedas marcadas na seleção (valem o saldo todo, ajustável). */ moedasMarcadas: Carteira;
  onConfirmar: (lote: LoteDeTransferencia, operacao: string) => Promise<void>; onFechar: () => void;
}) {
  const {ativas}=useDenominacoesDaCampanha();
  const destinos = useDestinosDoMestre(campaignId, origemId);
  const [linhas, setLinhas] = useState(iniciais), [destino, setDestino] = useState(""), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const [comMoedas, setComMoedas] = useState(Object.keys(moedasMarcadas).length > 0), [moedas, setMoedas] = useState<Partial<Record<ChaveMoeda, number>>>(() => Object.fromEntries(MOEDAS.map(m => [m.chave, moedasMarcadas[m.chave] ?? 0])));
  const operacao = useRef({ pedido: "", id: "" });
  const comSaldo = MOEDAS.filter(m => ativas.includes(m.chave)&&(carteira[m.chave] ?? 0) > 0);
  const mudar = (chave: string, parte: Partial<LinhaMov>) => setLinhas(ls => ls.map(l => l.chave === chave ? { ...l, ...parte } : l));
  const lote: LoteDeTransferencia = { de: origemId, para: destino, linhas: linhas.map(l => ({ item: l.chave, quantidade: l.quantidade })), moedas: comMoedas ? Object.fromEntries(Object.entries(moedas).filter(([k])=>ativas.includes(k as ChaveMoeda))) : undefined };
  const algumaMoeda = comMoedas && comSaldo.some(m => (moedas[m.chave] ?? 0) > 0);
  const ok = !!destino && (linhas.length > 0 || algumaMoeda) && linhas.every(l => l.quantidade >= 1 && l.quantidade <= l.disponivel);
  const unidades = linhas.reduce((n, l) => n + l.quantidade, 0);
  const confirmar = async () => {
    const assinatura = JSON.stringify(lote);
    if (operacao.current.pedido !== assinatura) operacao.current = { pedido: assinatura, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try { await onConfirmar(lote, operacao.current.id); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível concluir. Nada foi alterado."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Transferir" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={680}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? "Transferindo…" : "Confirmar transferência"}</button></>}>
    <div className="mov-janela">
      <p className="mov-sub">{origemNome} · {linhas.length} {linhas.length === 1 ? "item" : "itens"} · {unidades} {unidades === 1 ? "unidade" : "unidades"}</p>
      {destinos === null ? <p role="status">Carregando destinatários…</p> : <SeletorDeDestino destinos={destinos} valor={destino} onChange={setDestino}/>}
      {linhas.length > 0 && <>
        <div className="mov-atalhos">
          <button type="button" className="btn-secondary" onClick={() => setLinhas(ls => ls.map(l => ({ ...l, quantidade: l.disponivel })))}>Todas as unidades</button>
          <button type="button" className="btn-secondary" onClick={() => setLinhas(ls => ls.map(l => ({ ...l, quantidade: 1 })))}>Uma de cada</button>
        </div>
        <TabelaDeMovimentacao linhas={linhas} comPreco={false} vocabulo="item" onMudar={mudar} onRemover={c => setLinhas(ls => ls.filter(l => l.chave !== c))}/>
      </>}
      {comSaldo.length > 0 && <div className="mov-moedas">
        <label className="mov-pagar"><input type="checkbox" checked={comMoedas} onChange={e => setComMoedas(e.target.checked)}/> Incluir moedas na mesma operação</label>
        {comMoedas && <div className="mov-moedas-lista">{comSaldo.map(m => <span key={m.chave} className="mov-moeda-linha"><small>{m.sigla}</small>
          <Passo valor={Math.min(moedas[m.chave] ?? 0, carteira[m.chave] ?? 0)} min={0} max={carteira[m.chave] ?? 0} rotulo={`Moedas: ${m.sigla}`} onChange={n => setMoedas(c => ({ ...c, [m.chave]: n }))}/>
          <small>de {(carteira[m.chave] ?? 0).toLocaleString("pt-BR")}</small></span>)}</div>}
      </div>}
      {erro && <Aviso erro t={erro}/>}
      <p className="mov-ajuda">O que sai é desequipado e perde a sintonização. Aparência, imagem, propriedades, quantidades e identificação seguem com o item.</p>
    </div>
  </Modal>;
}
