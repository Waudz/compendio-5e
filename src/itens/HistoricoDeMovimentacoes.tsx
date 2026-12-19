/** Histórico consolidado de movimentações (0075): moedas e itens que entraram e saíram, com antes e depois, origem e quem fez.
 *  O mestre vê tudo da campanha (página Itens); o jogador vê só a própria ficha (aba Inventário). O banco filtra o que cada um lê. */
import { Esqueleto } from "../ui/Esqueleto";
import { ArrowLeftRight, Coins, FlaskConical, Gift, History, Pencil, ShoppingBag, Store } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { useCodexApi, type FiltroDeMovimentacoes, type Movimentacao, type OrigemDoMovimento } from "../compendio/conhecimento";
import { useJogadoresCampanha } from "../jogadoresCampanha";
import { useNomeDoItem } from "../npc/Comercio";
import { BarraDeFiltros } from "../ui/BarraDeFiltros";
import { Modal } from "../ui/Modal";
import { SIGLA } from "./Distribuicao";
import "./historico.css";

const ORIGENS: [OrigemDoMovimento, string][] = [["compra", "Compra"], ["venda", "Venda"], ["recompensa", "Recompensa"], ["transferencia", "Transferência"], ["consumo", "Consumo"], ["ajuste", "Ajuste"]];
const ROTULO = Object.fromEntries(ORIGENS) as Record<OrigemDoMovimento, string>;
const ICONE = { compra: ShoppingBag, venda: Store, recompensa: Gift, transferencia: ArrowLeftRight, consumo: FlaskConical, ajuste: Pencil } as const;
const PERIODOS: [string, string][] = [["tudo", "Tudo"], ["hoje", "Hoje"], ["7", "Últimos 7 dias"], ["30", "Últimos 30 dias"]];
const POR_PAGINA = 60;
const numero = new Intl.NumberFormat("pt-BR");
const dataHora = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function desde(periodo: string): string | undefined {
  if (periodo === "tudo") return undefined;
  const d = new Date();
  if (periodo === "hoje") d.setHours(0, 0, 0, 0); else d.setDate(d.getDate() - Number(periodo));
  return d.toISOString();
}
function quando(em: string) {
  const d = new Date(em); if (Number.isNaN(d.getTime())) return "";
  return d.toDateString() === new Date().toDateString() ? hora.format(d) : dataHora.format(d);
}

/** Verifica no banco se o histórico consolidado existe (0075). */
export function useHistoricoDisponivel() {
  const api = useCodexApi(), [ok, setOk] = useState(false);
  useEffect(() => { let vivo = true; void (api?.movimentacoes?.disponivel() ?? Promise.resolve(false)).then(v => { if (vivo) setOk(v); }, () => { if (vivo) setOk(false); }); return () => { vivo = false; }; }, [api]);
  return ok;
}

/** A lista com filtros. Com `alvo`, mostra só aquela ficha (sem o filtro de personagem). Carrega ao montar: monte só quando a pessoa abrir. */
export function HistoricoDeMovimentacoes({ cid, alvo }: { cid: string; alvo?: string }) {
  const api = useCodexApi(), nomeDoItem = useNomeDoItem(), jogador = useJogadoresCampanha();
  const [linhas, setLinhas] = useState<Movimentacao[]>([]), [carregando, setCarregando] = useState(true), [erro, setErro] = useState(""), [fim, setFim] = useState(false);
  const [busca, setBusca] = useState(""), [quem, setQuem] = useState(alvo ?? ""), [tipo, setTipo] = useState(""), [origem, setOrigem] = useState(""), [periodo, setPeriodo] = useState("tudo");
  const [alvos, setAlvos] = useState<Map<string, string>>(new Map());
  const filtro: FiltroDeMovimentacoes = useMemo(() => ({ alvo: quem || undefined, tipo: (tipo || undefined) as FiltroDeMovimentacoes["tipo"], origem: (origem || undefined) as OrigemDoMovimento | undefined, desde: desde(periodo), limite: POR_PAGINA }), [quem, tipo, origem, periodo]);
  const [rev, setRev] = useState(0);

  useEffect(() => {
    let vivo = true;
    if (!api?.movimentacoes) return;
    setCarregando(true); setErro("");
    api.movimentacoes.listar(cid, filtro).then(r => {
      if (!vivo) return;
      setLinhas(r); setFim(r.length < POR_PAGINA);
      setAlvos(a => { const n = new Map(a); for (const m of r) n.set(m.alvoId, m.alvoNome || "Sem nome"); return n; });
    }, () => { if (vivo) setErro("Não foi possível carregar o histórico."); }).finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [api, cid, filtro, rev]);

  const mais = () => {
    const ultimo = linhas[linhas.length - 1]; if (!ultimo || !api?.movimentacoes) return;
    setCarregando(true);
    api.movimentacoes.listar(cid, { ...filtro, antesDe: ultimo.id }).then(r => {
      setLinhas(l => [...l, ...r]); setFim(r.length < POR_PAGINA);
      setAlvos(a => { const n = new Map(a); for (const m of r) n.set(m.alvoId, m.alvoNome || "Sem nome"); return n; });
    }, () => setErro("Não foi possível carregar o histórico.")).finally(() => setCarregando(false));
  };

  const nomeDe = (m: Movimentacao) => m.tipo === "moeda" ? SIGLA[m.chave as keyof typeof SIGLA] ?? m.chave.toUpperCase() : m.item ? nomeDoItem({ ...m.item, quantity: 1 }) : "item";
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const visiveis = termo ? linhas.filter(m => [nomeDe(m), m.texto, m.alvoNome].some(t => t.toLocaleLowerCase("pt-BR").includes(termo))) : linhas;

  return <section className="hist-mov" aria-label="Histórico de movimentações">
    <BarraDeFiltros busca={busca} aoBuscar={setBusca} rotuloBusca="Pesquisar no histórico" placeholder="Pesquisar item, moeda ou texto…"
      filtros={[
        { id: "quem", rotulo: "Personagem", valor: quem, padrao: "", oculto: !!alvo, opcoes: [["", "Todos"], ...[...alvos.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))], aoMudar: setQuem },
        { id: "tipo", rotulo: "Tipo", valor: tipo, padrao: "", opcoes: [["", "Moedas e itens"], ["moeda", "Moedas"], ["item", "Itens"]], aoMudar: setTipo },
        { id: "origem", rotulo: "Origem", valor: origem, padrao: "", opcoes: [["", "Todas"], ...ORIGENS], aoMudar: setOrigem },
        { id: "periodo", rotulo: "Período", valor: periodo, padrao: "tudo", opcoes: PERIODOS, aoMudar: setPeriodo },
      ]}/>
    {erro ? <p className="muted" role="alert">{erro} <button type="button" className="btn-link" onClick={() => setRev(r => r + 1)}>Tentar de novo</button></p>
      : carregando && !linhas.length ? <Esqueleto forma="linhas" n={5} texto="Carregando o histórico…"/>
      : !visiveis.length ? <p className="muted" role="status">Nenhuma movimentação{termo || quem !== (alvo ?? "") || tipo || origem || periodo !== "tudo" ? " com esses filtros" : ""}.</p>
      : <ol className="hist-mov-lista">{visiveis.map(m => {
        const Icone = m.tipo === "moeda" && m.origem === "ajuste" ? Coins : ICONE[m.origem] ?? History, autor = m.ator ? jogador(m.ator) : undefined;
        return <li key={m.id}>
          <span className="hist-mov-icone" aria-hidden="true"><Icone size={14}/></span>
          <span className="hist-mov-texto">
            <span><strong className={m.delta > 0 ? "entrada" : "saida"}>{m.delta > 0 ? "+" : "−"}{numero.format(Math.abs(m.delta))}</strong> {nomeDe(m)} <span className="hist-mov-saldo">({numero.format(m.antes)} → {numero.format(m.depois)})</span></span>
            <small>{[!alvo && m.alvoNome, ROTULO[m.origem], m.texto && m.texto.replace("{item}", nomeDe(m)), autor && `por ${autor}`].filter(Boolean).join(" · ")}</small>
          </span>
          <time dateTime={m.em} title={new Date(m.em).toLocaleString("pt-BR")}>{quando(m.em)}</time>
        </li>;
      })}</ol>}
    {!fim && linhas.length > 0 && !termo && <button type="button" className="btn-link" disabled={carregando} onClick={mais}>{carregando ? "Carregando…" : "Carregar mais"}</button>}
  </section>;
}

/** Botão do mestre na página Itens: o histórico da campanha inteira. */
export function BotaoHistoricoDeMovimentacoes() {
  const { active } = useCampaigns(), disponivel = useHistoricoDisponivel(), [aberto, setAberto] = useState(false);
  if (active?.role !== "mestre" || !disponivel) return null;
  return <>
    <button type="button" className="btn-secondary" onClick={() => setAberto(true)}><History size={15} aria-hidden="true"/> Histórico</button>
    {aberto && <Modal titulo="Histórico de movimentações" largura={860} onFechar={() => setAberto(false)}><HistoricoDeMovimentacoes cid={active.campaign.id}/></Modal>}
  </>;
}
