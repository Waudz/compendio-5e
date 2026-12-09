/** "Distribuir tesouro": a mesma janela para o loot dos encontros e da Iniciativa. Itens e moedas escolhidos na lista de origem seguem juntos
 *  para vários destinatários, numa única confirmação e numa única operação do servidor (0041). Cada item pode ter destinatário próprio; uma
 *  linha pode ser dividida entre personagens sem passar do que resta; as moedas se dividem sem criar nem destruir nenhuma. */
import { Eye, Palette, ScanEye, Split, X } from "lucide-react";
import { JanelaDoExemplar } from "./JanelaDoExemplar";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { useEffect, useMemo, useRef, useState } from "react";
import { Aviso } from "../Diario";
import { avisarConhecimento, useCodexApi, type Mascara } from "../compendio/conhecimento";
import { useAlvosDeLoot, useOpcoesDeEntrega, type ColetaDoEncontro } from "../compendio/lootDeDescobertas";
import { useCampaigns } from "../CampaignsContext";
import { restante, type LinhaLoot, type Moeda } from "../loot";
import { avisarRegistros } from "../registrosStore";
import type { EntradaDeLoot } from "../npc/Comercio";
import { Modal } from "../ui/Modal";
import { avisarSucesso } from "../ui/aviso";
import { ImagemDoTesouro } from "./ImagemDoExemplar";
import { Passo, type LinhaMov } from "./Movimentacao";
import "./movimentacao.css";

type Parte = { id: string; linhaId: string; quantidade: number; destino: string };
type Opcoes = { envio: Mascara | null; faltaBase: boolean; semNome: boolean };
const SIGLA: Record<Moeda, string> = { cp: "PC", sp: "PP", gp: "PO" };
const novoId = () => crypto.randomUUID();

/** Reporta ao pai o que a linha pede (máscara, base faltando); o painel é a mesma interface de sempre, uma vez por linha. */
function OpcoesDaLinha({ linha, nome, quantidade, onOpcoes, aberto }: { linha: LinhaLoot; nome: string; quantidade: number; onOpcoes: (id: string, o: Opcoes) => void; aberto: boolean }) {
  const o = useOpcoesDeEntrega(linha, nome, quantidade, aberto), chave = JSON.stringify([o.envio, o.faltaBase, o.semNome]);
  useEffect(() => { onOpcoes(linha.id, { envio: o.envio, faltaBase: o.faltaBase, semNome: o.semNome }); }, [chave]);   // eslint-disable-line react-hooks/exhaustive-deps
  return o.painel;
}

export function JanelaDistribuicao({ encontroId, linhas, nomeDe, origemDe, subtitulo, coleta, onFechar, onConcluido }: {
  encontroId: string; linhas: LinhaLoot[]; nomeDe: (l: LinhaLoot) => string; origemDe?: (l: LinhaLoot) => string; subtitulo: string; coleta: ColetaDoEncontro; onFechar: () => void; onConcluido: () => void;
}) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, { personagens, todos, carregando } = useAlvosDeLoot();
  const [originais] = useState(() => linhas);
  const atuais = new Map(linhas.map(l => [l.id, l]));
  const mudou = originais.some(l => {
    const atual = atuais.get(l.id);
    return !atual || atual.quantidade !== l.quantidade || atual.distribuida !== l.distribuida || atual.baseItemId !== l.baseItemId
      || atual.imageId !== l.imageId || atual.itemId !== l.itemId || atual.nome !== l.nome;
  });
  const deRecipiente = (l: LinhaLoot) => l.origem.tipo === "recompensa" ? l.origem.armazenamentoId : undefined;
  const temRecipientes = originais.some(l => deRecipiente(l));
  const itens = originais.filter(l => !l.moeda), moedas = originais.filter(l => l.moeda);
  const [emLote, setEmLote] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const [partes, setPartes] = useState<Parte[]>(() => itens.map(l => ({ id: novoId(), linhaId: l.id, quantidade: restante(l), destino: "" })));
  const [opcoes, setOpcoes] = useState<Record<string, Opcoes>>({}), [abertas, setAbertas] = useState<Record<string, boolean>>({}), [vendo, setVendo] = useState<string>();
  const [dividir, setDividir] = useState(true), [escolhidos, setEscolhidos] = useState<string[] | null>(null), [manuais, setManuais] = useState<Record<string, Record<string, number>>>({});
  // sem escolha do mestre, todos recebem: a lista de personagens chega depois que a janela abre
  const alvosDeMoeda = escolhidos ?? personagens.map(p => p.id);
  const pendentes = useRef(new Map<string, string>());
  useEffect(() => { let vivo = true; void (api?.movimentacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEmLote(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const linhaDe = (id: string) => originais.find(l => l.id === id)!;
  const usado = (linhaId: string, exceto?: string) => partes.filter(p => p.linhaId === linhaId && p.id !== exceto).reduce((n, p) => n + p.quantidade, 0);
  const teto = (p: Parte) => (linhaDe(p.linhaId).descobertaId ? 1 : Math.max(1, restante(linhaDe(p.linhaId)) - usado(p.linhaId, p.id)));
  const mudar = (id: string, parte: Partial<Parte>) => setPartes(ps => ps.map(p => (p.id === id ? { ...p, ...parte } : p)));
  const nomeAlvo = (id: string) => todos.find(a => a.id === id)?.nome ?? "";

  // moedas: por padrão divididas por igual entre os escolhidos; a sobra nunca sai do tesouro
  const quantasPessoas = Math.max(1, alvosDeMoeda.length);
  const valorDeMoeda = (l: LinhaLoot, alvo: string) => (dividir ? Math.floor(restante(l) / quantasPessoas) : manuais[l.id]?.[alvo] ?? 0);
  const somaDeMoeda = (l: LinhaLoot) => alvosDeMoeda.reduce((n, a) => n + valorDeMoeda(l, a), 0);
  const sobra = (l: LinhaLoot) => restante(l) - somaDeMoeda(l);

  const entradas = useMemo(() => {
    const itensEntrada = partes.filter(p => p.destino && p.quantidade >= 1).map(p => ({ chave: `${p.id}:${p.linhaId}:${p.destino}:${p.quantidade}:${linhaDe(p.linhaId).distribuida}`, linhaId: p.linhaId, destino: p.destino, quantidade: p.quantidade, mask: opcoes[p.linhaId]?.envio ?? null }));
    const moedasEntrada = moedas.flatMap(l => alvosDeMoeda.filter(a => valorDeMoeda(l, a) > 0).map(a => ({ chave: `moeda:${l.id}:${a}:${valorDeMoeda(l, a)}:${l.distribuida}`, linhaId: l.id, destino: a, quantidade: valorDeMoeda(l, a), mask: null as Mascara | null })));
    return [...itensEntrada, ...moedasEntrada];
  }, [partes, opcoes, alvosDeMoeda, dividir, manuais]);   // eslint-disable-line react-hooks/exhaustive-deps
  const semDestino = partes.some(p => !p.destino), faltaBase = itens.some(l => opcoes[l.id]?.faltaBase), semNomeLongo = partes.some(p => opcoes[p.linhaId]?.semNome && p.quantidade > 20);
  const moedaExcedida = moedas.some(l => sobra(l) < 0);
  const unico = temRecipientes ? !!api?.distribuirOrigens : emLote || entradas.length <= 1;
  const ok = entradas.length > 0 && !semDestino && !faltaBase && !semNomeLongo && !moedaExcedida && unico && !mudou && coleta.pronto && !!cid;

  const confirmar = async () => {
    if (!ok || !api || !cid) return;
    setOcupado(true); setErro("");
    // a mesma entrega repetida (resposta perdida) reaproveita a operação: o servidor não entrega duas vezes
    const operacaoDe = (chave: string) => {
      const op = pendentes.current.get(chave) ?? novoId();
      pendentes.current.set(chave, op);
      return op;
    };
    const lote: EntradaDeLoot[] = entradas.map(e => {
      const linha = linhaDe(e.linhaId), armazenamento = deRecipiente(linha);
      return { linhaId: e.linhaId, destino: e.destino, quantidade: e.quantidade, mask: e.mask, operacao: operacaoDe(e.chave),
        ...(armazenamento ? { origemPersistente: { id: armazenamento, item: linha.moeda ? undefined : linha.lootId, moeda: linha.moeda, nome: nomeDe(linha) } } : {}) };
    });
    try {
      if (temRecipientes && api.distribuirOrigens) {
        await api.distribuirOrigens(cid, { encontroId, entradas: lote, versao: coleta.versao(), operacao: operacaoDe(`lote:${lote.map(l => l.operacao).join(",")}`) });
      } else if (emLote && api.distribuirLote) await api.distribuirLote(cid, { encontroId, entradas: lote, versao: coleta.versao() });
      else { const e = lote[0]; await api.distribuirLoot!(cid, { encontroId, linhaId: e.linhaId, destino: e.destino, quantidade: e.quantidade, mask: e.mask, operacao: e.operacao, versao: coleta.versao() }); }
      pendentes.current.clear(); avisarRegistros(); avisarConhecimento(); avisarSucesso("Tesouro distribuído."); await coleta.reler(); onConcluido();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível distribuir. Nada foi movido."); await coleta.reler(); }
    finally { setOcupado(false); }
  };

  const rotuloDaMoeda = (l: LinhaLoot) => [nomeDe(l), origemDe?.(l)].filter(Boolean).join(" · ");
  const alvos = (valor: string, onChange: (v: string) => void, rotulo: string, vazio = "Escolher…") => <select aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value)}><option value="">{vazio}</option>{todos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>;
  const linhasMov: Record<string, LinhaMov> = {};
  for (const l of itens) linhasMov[l.id] = { chave: l.id, nome: nomeDe(l), imagem: <ImagemDoTesouro linha={l}/>, disponivel: restante(l), quantidade: 1 };

  return <Modal titulo="Distribuir tesouro" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={860}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? "Distribuindo…" : "Confirmar distribuição"}</button></>}>
    <div className="mov-janela">
      {vendo && (() => { const l = linhaDe(vendo); return l.itemId
        ? <JanelaDoExemplar item={{ id: l.id, itemId: l.itemId, baseItemId: l.baseItemId, imageId: l.imageId, quantity: l.quantidade, customName: l.nome, description: l.descricao }} nome={nomeDe(l)} acoes={[]} onFechar={() => setVendo(undefined)}/>
        : <Modal titulo={nomeDe(l)} onFechar={() => setVendo(undefined)} largura={480} sistema="sistema-dnd"><div className="janela-exemplar"><ImagemDoTesouro linha={l}/>{l.descricao && <p>{l.descricao}</p>}<p>Quantidade: {l.quantidade}</p></div></Modal>; })()}
      <p className="mov-sub">{subtitulo}</p>
      {mudou && <Aviso erro t="O tesouro mudou enquanto a janela estava aberta. Feche e selecione as origens novamente."/>}
      {itens.length > 0 && <>
        <label className="mov-campo">Destinatário geral
          {alvos("", v => { if (v) setPartes(ps => ps.map(p => ({ ...p, destino: v }))); }, "Destinatário geral", "Definir para todos")}</label>
        <div className="mov-tabela dist" role="table" aria-label="Itens a distribuir">
          <div className="mov-cabeca" role="row"><span role="columnheader">Item</span><span role="columnheader">Quantidade</span><span role="columnheader">Destinatário</span><span role="columnheader" className="sr-only">Ações</span></div>
          <div className="mov-corpo">{partes.map(p => {
            const l = linhaDe(p.linhaId), m = linhasMov[l.id];
            const primeira = partes.find(x => x.linhaId === l.id)?.id === p.id;
            const livre = restante(l) - usado(l.id);
            const dividivel = !l.descobertaId && (livre > 0 || p.quantidade > 1);
            return <div key={p.id} className="dist-linha-com-opcoes"><div className="mov-linha" role="row">
              <span className="mov-nome" role="cell">{m.imagem}<span><strong title={m.nome}>{m.nome}</strong><small>{restante(l)} {restante(l) === 1 ? "disponível" : "disponíveis"} {origemDe ? `· ${origemDe(l)}` : "na origem"}</small></span></span>
              <span className="mov-celula mov-qtd" role="cell"><Passo valor={p.quantidade} min={1} max={teto(p)} rotulo={`Quantidade de ${m.nome}`} onChange={n => mudar(p.id, { quantidade: n })}/></span>
              <span className="dist-destino" role="cell">{alvos(p.destino, v => mudar(p.id, { destino: v }), `Destinatário de ${m.nome}`)}</span>
              <span className="mov-remover dist-acoes" role="cell">
                <MenuDeAcoes titulo={m.nome} rotulo={`Ações de ${m.nome}`} acoes={[
                  ...(!l.descobertaId ? [{ rotulo: "Consultar item", icone: Eye, acao: () => setVendo(l.id) }] : []),
                  ...(!deRecipiente(l) && opcoes[l.id] ? [{ rotulo: "Alterar aparência", icone: Palette, acao: () => setAbertas(a => ({ ...a, [l.id]: true })) }, { rotulo: "Configurar identificação", icone: ScanEye, acao: () => setAbertas(a => ({ ...a, [l.id]: true })) }] : []),
                  { rotulo: "Dividir entre destinatários", icone: Split, desabilitada: !dividivel, motivo: "Nada a dividir", acao: () => setPartes(ps => { const k = ps.findIndex(x => x.id === p.id); return [...ps.slice(0, k), { ...p, quantidade: p.quantidade - (livre > 0 ? 0 : 1) }, { id: novoId(), linhaId: l.id, quantidade: 1, destino: "" }, ...ps.slice(k + 1)]; }) },
                  { rotulo: "Remover da distribuição", icone: X, perigo: true, separa: true, acao: () => setPartes(ps => ps.filter(x => x.id !== p.id)) },
                ]}/></span>
            </div>
              {primeira && !deRecipiente(l) && <div hidden={!abertas[l.id] && !opcoes[l.id]?.faltaBase}><OpcoesDaLinha linha={l} nome={nomeDe(l)} quantidade={p.quantidade} aberto={!!abertas[l.id]}
                onOpcoes={(id, o) => setOpcoes(a => JSON.stringify(a[id]) === JSON.stringify(o) ? a : { ...a, [id]: o })}/></div>}
            </div>;
          })}</div>
        </div>

      </>}
      {moedas.length > 0 && <section className="dist-moedas" aria-label="Moedas">
        <h3>Moedas <span>{moedas.map(l => `${restante(l)} ${SIGLA[l.moeda!]}${origemDe && moedas.length > 1 ? ` de ${origemDe(l)}` : ""}`).join(" · ")}</span></h3>
        {carregando ? <p className="mov-ajuda" role="status">Carregando personagens…</p> : !personagens.length ? <p className="mov-ajuda">Nenhum personagem na campanha para receber moedas.</p> : <>
        <label className="mov-pagar"><input type="checkbox" checked={dividir} onChange={e => setDividir(e.target.checked)}/> Dividir igualmente entre {alvosDeMoeda.length} {alvosDeMoeda.length === 1 ? "personagem" : "personagens"}</label>
        <div className="dist-destinatarios" role="group" aria-label="Quem recebe moedas">{personagens.map(p => <label key={p.id} className={alvosDeMoeda.includes(p.id) ? "ativo" : ""}>
          <input type="checkbox" checked={alvosDeMoeda.includes(p.id)} onChange={() => setEscolhidos(alvosDeMoeda.includes(p.id) ? alvosDeMoeda.filter(x => x !== p.id) : [...alvosDeMoeda, p.id])}/> {p.nome}</label>)}</div>
        </>}
        {!dividir && <div className="dist-partes">{alvosDeMoeda.map(a => <div key={a} className="dist-parte"><span>{nomeAlvo(a)}</span>
          {moedas.map(l => <Passo key={l.id} valor={manuais[l.id]?.[a] ?? 0} min={0} max={restante(l)} rotulo={`${rotuloDaMoeda(l)} para ${nomeAlvo(a)}`} onChange={n => setManuais(m => ({ ...m, [l.id]: { ...m[l.id], [a]: n } }))}/>)}</div>)}</div>}
        {moedas.map(l => <p key={l.id} className="mov-ajuda" role="status">{origemDe && moedas.length > 1 && <strong>{origemDe(l)} · </strong>}{dividir && alvosDeMoeda.length ? `${valorDeMoeda(l, alvosDeMoeda[0])} ${SIGLA[l.moeda!]} para cada personagem · ` : ""}{sobra(l) < 0 ? `Passa ${-sobra(l)} ${SIGLA[l.moeda!]} do que há no tesouro.` : `${sobra(l)} ${SIGLA[l.moeda!]} ${sobra(l) === 1 ? "permanece" : "permanecem"} no tesouro.`}</p>)}
      </section>}
      <div className="mov-rodape">

        {!unico && <p className="mov-ajuda" role="status">Distribuir para vários destinatários de uma vez exige a atualização 0041 do banco. Deixe uma única entrega e repita.</p>}
        {semNomeLongo && <p className="mov-ajuda" role="status">Um item não identificado só pode ser entregue em até 20 unidades por vez.</p>}
        {!coleta.pronto && <p className="mov-ajuda" role="status">Aguardando os encontros serem salvos.</p>}
        {erro && <Aviso erro t={erro}/>}
      </div>
    </div>
  </Modal>;
}
