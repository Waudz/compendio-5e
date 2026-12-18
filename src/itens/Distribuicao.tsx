import {useDenominacoesDaCampanha} from '../RegistrosContext';
/** "Distribuir tesouro": a mesma janela para o loot dos encontros e da Iniciativa. Itens e moedas escolhidos na lista de origem seguem juntos
 *  para vários destinatários, numa única confirmação e numa única operação do servidor (0041). Cada item pode ter destinatário próprio; uma
 *  linha pode ser dividida entre personagens sem passar do que resta; as moedas se dividem sem criar nem destruir nenhuma. */
import { Eye, Layers, Palette, ScanEye, Split, X } from "lucide-react";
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
import { QuemRecebeMoedas, useQuemRecebeMoedas } from "./QuemRecebeMoedas";
import "./movimentacao.css";

type Parte = { id: string; linhaId: string; quantidade: number; destino: string };
export type Opcoes = { envio: Mascara | null; faltaBase: boolean; semNome: boolean };
export const SIGLA: Record<Moeda, string> = { cp: "PC", sp: "PP", ep: "PE", gp: "PO", pp: "PL" };
const novoId = () => crypto.randomUUID();

/** Reporta ao pai o que a linha pede (máscara, base faltando); o painel é a mesma interface de sempre, uma vez por linha. */
export function OpcoesDaLinha({ linha, nome, quantidade, onOpcoes, aberto }: { linha: LinhaLoot; nome: string; quantidade: number; onOpcoes: (id: string, o: Opcoes) => void; aberto: boolean }) {
  const o = useOpcoesDeEntrega(linha, nome, quantidade, aberto), chave = JSON.stringify([o.envio, o.faltaBase, o.semNome]);
  useEffect(() => { onOpcoes(linha.id, { envio: o.envio, faltaBase: o.faltaBase, semNome: o.semNome }); }, [chave]);   // eslint-disable-line react-hooks/exhaustive-deps
  return o.painel;
}

export function JanelaDistribuicao({ encontroId, linhas, nomeDe, origemDe, subtitulo, coleta, onFechar, onConcluido }: {
  encontroId: string; linhas: LinhaLoot[]; nomeDe: (l: LinhaLoot) => string; origemDe?: (l: LinhaLoot) => string; subtitulo: string; coleta: ColetaDoEncontro; onFechar: () => void; onConcluido: () => void;
}) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, { personagens, todos, carregando } = useAlvosDeLoot();
  const {ativas}=useDenominacoesDaCampanha();
  const [baseOriginais] = useState(() => linhas);
  const originais=baseOriginais.filter(l=>!l.moeda||ativas.includes(l.moeda));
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
  // itens equivalentes (mesmo item, base, aparência e descrição) viram uma linha só; cada quantidade continua ligada à sua origem
  const chaveEq = (l: LinhaLoot) => JSON.stringify([l.itemId ?? null, l.baseItemId ?? null, l.imageId ?? null, l.itemId ? l.apelido ?? null : l.nome, l.descricao ?? null, l.descobertaId ? l.id : null, !!deRecipiente(l)]);
  const gruposDe = (agrupado: boolean) => { const m = new Map<string, LinhaLoot[]>(); for (const l of itens) (m.get(agrupado ? chaveEq(l) : l.id) ?? m.set(agrupado ? chaveEq(l) : l.id, []).get(agrupado ? chaveEq(l) : l.id)!).push(l); return [...m.values()]; };
  const iniciais = (agrupado: boolean): Parte[] => gruposDe(agrupado).map(g => ({ id: novoId(), linhaId: g[0].id, quantidade: g.reduce((n, l) => n + restante(l), 0), destino: "" }));
  const [agrupar, setAgrupar] = useState(true), [origensAbertas, setOrigensAbertas] = useState<Record<string, boolean>>({});
  const grupos = gruposDe(agrupar), haGrupos = gruposDe(true).length < itens.length;
  const membros = (rep: string) => grupos.find(g => g[0].id === rep) ?? [originais.find(l => l.id === rep)!];
  const totalDe = (rep: string) => membros(rep).reduce((n, l) => n + restante(l), 0);
  const [partes, setPartes] = useState<Parte[]>(() => iniciais(true));
  const [opcoes, setOpcoes] = useState<Record<string, Opcoes>>({}), [abertas, setAbertas] = useState<Record<string, boolean>>({}), [vendo, setVendo] = useState<string>();
  const [dividindo, setDividindo] = useState<{ id: string; n: number }>();
  const [manuais, setManuais] = useState<Record<string, Record<string, number>>>({});
  const quemRecebe = useQuemRecebeMoedas(personagens), alvosDeMoeda = quemRecebe.alvos;
  const pendentes = useRef(new Map<string, string>());
  useEffect(() => { let vivo = true; void (api?.movimentacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEmLote(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const linhaDe = (id: string) => originais.find(l => l.id === id)!;
  const usado = (linhaId: string, exceto?: string) => partes.filter(p => p.linhaId === linhaId && p.id !== exceto).reduce((n, p) => n + p.quantidade, 0);
  const teto = (p: Parte) => (linhaDe(p.linhaId).descobertaId ? 1 : Math.max(1, totalDe(p.linhaId) - usado(p.linhaId, p.id)));
  const mudar = (id: string, parte: Partial<Parte>) => setPartes(ps => ps.map(p => (p.id === id ? { ...p, ...parte } : p)));
  const dividir = (id: string, n: number) => setPartes(ps => { const k = ps.findIndex(x => x.id === id); if (k < 0) return ps; const p = ps[k], base = Math.floor(p.quantidade / n), sobra = p.quantidade % n;
    return [...ps.slice(0, k), ...Array.from({ length: n }, (_, i) => ({ ...(i === 0 ? p : { id: novoId(), linhaId: p.linhaId, destino: "" }), quantidade: base + (i < sobra ? 1 : 0) })), ...ps.slice(k + 1)]; });
  const nomeAlvo = (id: string) => todos.find(a => a.id === id)?.nome ?? "";

  // moedas: por padrão divididas por igual entre os escolhidos; a sobra nunca sai do tesouro
  const { dividirAutomaticamente } = quemRecebe;
  const quantasPessoas = Math.max(1, alvosDeMoeda.length);
  const valorDeMoeda = (l: LinhaLoot, alvo: string) => (dividirAutomaticamente ? Math.floor(restante(l) / quantasPessoas) : manuais[l.id]?.[alvo] ?? 0);
  const somaDeMoeda = (l: LinhaLoot) => alvosDeMoeda.reduce((n, a) => n + valorDeMoeda(l, a), 0);
  const sobra = (l: LinhaLoot) => restante(l) - somaDeMoeda(l);

  const entradas = useMemo(() => {
    // cada parte consome as origens do grupo em ordem; o que já foi tomado por uma parte anterior não é contado de novo
    const tomado = new Map<string, number>();
    const itensEntrada = partes.filter(p => p.destino && p.quantidade >= 1).flatMap(p => {
      let falta = p.quantidade; const saida: { chave: string; linhaId: string; destino: string; quantidade: number; mask: Mascara | null }[] = [];
      for (const m of membros(p.linhaId)) {
        const tira = Math.min(restante(m) - (tomado.get(m.id) ?? 0), falta);
        if (tira <= 0) continue;
        tomado.set(m.id, (tomado.get(m.id) ?? 0) + tira); falta -= tira;
        saida.push({ chave: `${p.id}:${m.id}:${p.destino}:${tira}:${m.distribuida}`, linhaId: m.id, destino: p.destino, quantidade: tira, mask: opcoes[p.linhaId]?.envio ?? null });
      }
      return saida;
    });
    const moedasEntrada = moedas.flatMap(l => alvosDeMoeda.filter(a => valorDeMoeda(l, a) > 0).map(a => ({ chave: `moeda:${l.id}:${a}:${valorDeMoeda(l, a)}:${l.distribuida}`, linhaId: l.id, destino: a, quantidade: valorDeMoeda(l, a), mask: null as Mascara | null })));
    return [...itensEntrada, ...moedasEntrada];
  }, [partes, opcoes, alvosDeMoeda.join(), dividirAutomaticamente, manuais, agrupar]);   // eslint-disable-line react-hooks/exhaustive-deps
  const semDestinoN = partes.filter(p => !p.destino).length, faltaBase = itens.some(l => opcoes[l.id]?.faltaBase), semNomeLongo = partes.some(p => opcoes[p.linhaId]?.semNome && p.quantidade > 20);
  const moedaExcedida = moedas.some(l => sobra(l) < 0);
  const unico = temRecipientes ? !!api?.distribuirOrigens : emLote || entradas.length <= 1;
  const ok = entradas.length > 0 && !faltaBase && !semNomeLongo && !moedaExcedida && unico && !mudou && coleta.pronto && !!cid;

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

  const porOrigem = new Map<string, LinhaLoot[]>(); for (const l of moedas) { const k = origemDe?.(l) ?? ""; (porOrigem.get(k) ?? porOrigem.set(k, []).get(k)!).push(l); }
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
        {haGrupos && <label className="mov-pagar"><input type="checkbox" checked={agrupar} onChange={e => { setAgrupar(e.target.checked); setPartes(iniciais(e.target.checked)); setOrigensAbertas({}); }}/> Agrupar itens idênticos</label>}
        <div className="mov-tabela dist" role="table" aria-label="Itens a distribuir">
          <div className="mov-cabeca" role="row"><span role="columnheader">Item</span><span role="columnheader">Quantidade</span><span role="columnheader">Destinatário</span><span role="columnheader" className="sr-only">Ações</span></div>
          <div className="mov-corpo">{partes.map(p => {
            const l = linhaDe(p.linhaId), m = linhasMov[l.id];
            const primeira = partes.find(x => x.linhaId === l.id)?.id === p.id;
            const livre = totalDe(l.id) - usado(l.id);
            const dividivel = !l.descobertaId && (livre > 0 || p.quantidade > 1);
            return <div key={p.id} className="dist-linha-com-opcoes"><div className="mov-linha" role="row">
              <span className="mov-nome" role="cell">{m.imagem}<span><strong title={m.nome}>{m.nome}</strong><small>{totalDe(l.id)} {totalDe(l.id) === 1 ? "disponível" : "disponíveis"} {membros(l.id).length > 1 ? <button type="button" className="btn-link dist-origens-botao" aria-expanded={!!origensAbertas[l.id]} onClick={() => setOrigensAbertas(a => ({ ...a, [l.id]: !a[l.id] }))}>· {membros(l.id).length} origens {origensAbertas[l.id] ? "▴" : "▾"}</button> : origemDe ? `· ${origemDe(l)}` : "na origem"}</small>
                {origensAbertas[l.id] && membros(l.id).length > 1 && <ul className="dist-origens" aria-label={`Origens de ${m.nome}`}>{membros(l.id).map(o => <li key={o.id}>{origemDe?.(o) ?? "Origem"}: {restante(o)} {restante(o) === 1 ? "unidade" : "unidades"}</li>)}</ul>}</span></span>
              <span className="mov-celula mov-qtd" role="cell"><Passo valor={p.quantidade} min={1} max={teto(p)} rotulo={`Quantidade de ${m.nome}`} onChange={n => mudar(p.id, { quantidade: n })}/></span>
              <span className="dist-destino" role="cell">{alvos(p.destino, v => mudar(p.id, { destino: v }), `Destinatário de ${m.nome}`)}</span>
              <span className="mov-remover dist-acoes" role="cell">
                <MenuDeAcoes titulo={m.nome} rotulo={`Ações de ${m.nome}`} acoes={[
                  ...(!l.descobertaId ? [{ rotulo: "Consultar item", icone: Eye, acao: () => setVendo(l.id) }] : []),
                  ...(membros(l.id).length > 1 ? [{ rotulo: "Consultar origens", icone: Layers, acao: () => setOrigensAbertas(a => ({ ...a, [l.id]: !a[l.id] })) }] : []),
                  ...(!deRecipiente(l) && opcoes[l.id] ? [{ rotulo: "Alterar aparência", icone: Palette, acao: () => setAbertas(a => ({ ...a, [l.id]: true })) }, { rotulo: "Configurar identificação", icone: ScanEye, acao: () => setAbertas(a => ({ ...a, [l.id]: true })) }] : []),
                  { rotulo: "Dividir entre destinatários", icone: Split, desabilitada: !dividivel, motivo: "Nada a dividir", acao: () => (p.quantidade > 1 ? setDividindo({ id: p.id, n: Math.min(2, p.quantidade) }) : setPartes(ps => { const k = ps.findIndex(x => x.id === p.id); return [...ps.slice(0, k + 1), { id: novoId(), linhaId: l.id, quantidade: 1, destino: "" }, ...ps.slice(k + 1)]; })) },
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
        <h3>Moedas</h3>
        {[...porOrigem.entries()].map(([origem, ls]) => <div key={origem} className="dist-moeda-origem" role="group" aria-label={origem || "Moedas"}>
          {origem && <strong>{origem}</strong>}
          <div className="dist-moeda-chips">{ls.map(l => <span key={l.id} data-moeda={l.moeda}>{restante(l)} {SIGLA[l.moeda!]}</span>)}</div></div>)}
        {carregando ? <p className="mov-ajuda" role="status">Carregando personagens…</p> : !personagens.length ? <p className="mov-ajuda">Nenhum personagem disponível para receber moedas. Todas as moedas permanecerão na origem.</p> : <>
        <QuemRecebeMoedas personagens={personagens} estado={quemRecebe}/>
        {!dividirAutomaticamente && <div className="dist-partes">{alvosDeMoeda.map(a => <div key={a} className="dist-parte"><span>{nomeAlvo(a)}</span>
          {moedas.map(l => <Passo key={l.id} valor={manuais[l.id]?.[a] ?? 0} min={0} max={restante(l)} rotulo={`${rotuloDaMoeda(l)} para ${nomeAlvo(a)}`} onChange={n => setManuais(m => ({ ...m, [l.id]: { ...m[l.id], [a]: n } }))}/>)}</div>)}</div>}
        {[...porOrigem.entries()].map(([origem, ls]) => { const passa = ls.find(l => sobra(l) < 0), fica = ls.filter(l => sobra(l) > 0).map(l => `${sobra(l)} ${SIGLA[l.moeda!]}`).join(" · ");
          return <p key={origem} className="mov-ajuda" role="status">{passa ? `Passa ${-sobra(passa)} ${SIGLA[passa.moeda!]} do que há na origem.` : `${dividirAutomaticamente && alvosDeMoeda.length ? `${alvosDeMoeda.length === 1 ? `${nomeAlvo(alvosDeMoeda[0])} recebe` : "Cada personagem"}: ${ls.map(l => `${valorDeMoeda(l, alvosDeMoeda[0])} ${SIGLA[l.moeda!]}`).join(" · ")}. ` : ""}${fica ? `Permanecem na origem: ${fica}.` : "Nada permanece na origem."}`}</p>; })}
        </>}
      </section>}
      <div className="mov-rodape">

        {semDestinoN > 0 && entradas.length > 0 && <p className="mov-ajuda" role="status">{semDestinoN} {semDestinoN === 1 ? "item sem destinatário permanece" : "itens sem destinatário permanecem"} na origem.</p>}
        {!entradas.length && partes.length > 0 && <p className="mov-ajuda" role="status">Escolha um destinatário para pelo menos um item, ou deixe as moedas serem divididas.</p>}
        {!unico && <p className="mov-ajuda" role="status">Distribuir para vários destinatários de uma vez não está disponível nesta campanha. Deixe uma única entrega e repita.</p>}
        {semNomeLongo && <p className="mov-ajuda" role="status">Um item não identificado só pode ser entregue em até 20 unidades por vez.</p>}
        {!coleta.pronto && <p className="mov-ajuda" role="status">Aguardando os encontros serem salvos.</p>}
        {erro && <Aviso erro t={erro}/>}
      </div>
    </div>
    {dividindo && (() => { const p = partes.find(x => x.id === dividindo.id); if (!p) return null; const m = linhaDe(p.linhaId), base = Math.floor(p.quantidade / dividindo.n), sobra = p.quantidade % dividindo.n;
      return <Modal titulo="Dividir entre destinatários" largura={400} onFechar={() => setDividindo(undefined)} acoes={<><button type="button" className="btn-secondary" onClick={() => setDividindo(undefined)}>Cancelar</button><button type="button" className="btn-primary" onClick={() => { dividir(p.id, dividindo.n); setDividindo(undefined); }}>Dividir</button></>}>
        <p className="mov-ajuda">{p.quantidade} {m.nome} em quantas partes?</p>
        <Passo valor={dividindo.n} min={2} max={p.quantidade} rotulo="Número de partes" onChange={n => setDividindo({ id: p.id, n })}/>
        <p className="mov-ajuda" role="status">{sobra ? `${sobra} ${sobra === 1 ? "parte fica" : "partes ficam"} com ${base + 1}, as outras com ${base}.` : `Cada parte fica com ${base}.`} Depois escolha o destinatário de cada linha.</p>
      </Modal>; })()}
  </Modal>;
}
