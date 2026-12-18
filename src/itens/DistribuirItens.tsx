/** "Distribuir itens" da página Itens: o mestre escolhe itens do catálogo (a mesma janela de seleção do tesouro das criaturas, com pesquisa e
 *  filtros que mantêm a seleção) e moedas das denominações habilitadas; depois escolhe quem recebe o quê, com quantidade por personagem, e
 *  confirma uma vez. Os exemplares nascem nos inventários numa só transação (0071), com as regras de identificação de sempre; nada sai de
 *  comércio nem de outro inventário. A entrega individual pelo menu do item continua igual. */
import { ArrowLeft, Eye, Gift, Palette, ScanEye, Split, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { useDenominacoesDaCampanha } from "../RegistrosContext";
import { avisarConhecimento, useCodexApi, type Mascara } from "../compendio/conhecimento";
import { useAlvosDeLoot } from "../compendio/lootDeDescobertas";
import type { ChaveMoeda } from "../moedas/moedas";
import type { LinhaLoot } from "../loot";
import { avisarRegistros } from "../registrosStore";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { Modal } from "../ui/Modal";
import { avisarSucesso } from "../ui/aviso";
import { OpcoesDaLinha, SIGLA, type Opcoes } from "./Distribuicao";
import { FichaDoExemplar } from "./FichaDoExemplar";
import { ImagemDoExemplar } from "./ImagemDoExemplar";
import { JanelaAdicionarItem, type ItemParaAdicionar } from "./JanelaAdicionarItem";
import { Passo } from "./Movimentacao";
import { DividirQuantidade } from "./DividirQuantidade";
import { QuemRecebeMoedas, useQuemRecebeMoedas } from "./QuemRecebeMoedas";
import "./movimentacao.css";

type Moedas = Partial<Record<ChaveMoeda, number>>;
type Escolhido = ItemParaAdicionar & { chave: string };
type Parte = { id: string; chave: string; quantidade: number; destino: string };
const novoId = () => crypto.randomUUID();
const ORDEM: ChaveMoeda[] = ["pp", "gp", "ep", "sp", "cp"];
/** Máximo por entrega: o não identificado vira um exemplar por unidade. */
const MAXIMO = 1000, MAXIMO_OCULTO = 20;

export function BotaoDistribuirItens() {
  const { active } = useCampaigns(), api = useCodexApi(), [aberto, setAberto] = useState(false), [pronto, setPronto] = useState<boolean>();
  useEffect(() => { let vivo = true; void (api?.distribuicaoDoCatalogo?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setPronto(ok); }, () => { if (vivo) setPronto(false); }); return () => { vivo = false; }; }, [api]);
  if (active?.role !== "mestre" || !api?.distribuirDoCatalogo) return null;
  return <>
    <button type="button" className="btn-secondary" disabled={pronto === false} title={pronto === false ? "Ainda não está disponível nesta campanha." : "Entregar itens e moedas a vários personagens"} onClick={() => setAberto(true)}>
      <Gift size={15} aria-hidden="true"/> Distribuir itens</button>
    {aberto && <DistribuirItens onFechar={() => setAberto(false)}/>}
  </>;
}

export function DistribuirItens({ onFechar, itensIniciais }: { onFechar: () => void; /** Itens já escolhidos (ex.: o item recém-criado em "Criar e distribuir"). */ itensIniciais?: ItemParaAdicionar[] }) {
  const { lista } = useDenominacoesDaCampanha();
  const [itens, setItens] = useState<Escolhido[]>(() => (itensIniciais ?? []).map(i => ({ ...i, chave: novoId() }))), [moedas, setMoedas] = useState<Moedas>({}), [etapa, setEtapa] = useState<"escolher" | "destinos">("escolher");
  const seguindo = useRef(false);
  // o que já foi distribuído (destino, quantidade, divisões) sobrevive a "Voltar à seleção"
  const [partes, setPartes] = useState<Parte[]>([]), [manuais, setManuais] = useState<Record<string, Record<string, number>>>({});
  // no celular as moedas começam recolhidas, para a lista de itens aparecer
  const [estreita] = useState(() => !!window.matchMedia?.("(max-width:700px)").matches);
  const comMoedas = Object.values(moedas).filter(v => (v ?? 0) > 0).length;
  if (etapa === "destinos") return <JanelaDestinos itens={itens} moedas={moedas} partes={partes} setPartes={setPartes} manuais={manuais} setManuais={setManuais} onVoltar={() => setEtapa("escolher")} onFechar={onFechar}/>;
  return <JanelaAdicionarItem titulo="Distribuir itens" nomeDoCampo="Pesquisar itens para distribuir" inicial={itens} outrosSelecionados={comMoedas}
    rotuloConfirmar={n => `Escolher destinatários (${n})`}
    topo={lista.length > 0 && (estreita
      ? <details className="dist-escolha-moedas" aria-label="Moedas a distribuir">
        <summary>Moedas{comMoedas ? `: ${ORDEM.filter(m => (moedas[m] ?? 0) > 0).map(m => `${moedas[m]} ${SIGLA[m]}`).join(" · ")}` : ""}</summary>
        <div className="dist-parte">{lista.filter(m => ORDEM.includes(m.chave)).sort((a, b) => ORDEM.indexOf(a.chave) - ORDEM.indexOf(b.chave)).map(m =>
        <label key={m.chave} className="dist-moeda-campo">{SIGLA[m.chave]}<Passo valor={moedas[m.chave] ?? 0} min={0} max={999999} rotulo={`Moedas a distribuir em ${SIGLA[m.chave]}`} onChange={n => setMoedas(a => ({ ...a, [m.chave]: n }))}/></label>)}</div>
      </details>
      : <div className="dist-escolha-moedas em-linha" role="group" aria-label="Moedas a distribuir"><strong>Moedas</strong>{lista.filter(m => ORDEM.includes(m.chave)).sort((a, b) => ORDEM.indexOf(a.chave) - ORDEM.indexOf(b.chave)).map(m =>
        <label key={m.chave} className="dist-moeda-campo">{SIGLA[m.chave]}<Passo valor={moedas[m.chave] ?? 0} min={0} max={999999} rotulo={`Moedas a distribuir em ${SIGLA[m.chave]}`} onChange={n => setMoedas(a => ({ ...a, [m.chave]: n }))}/></label>)}</div>)}
    onAdicionar={selecionados => {
      seguindo.current = true;
      // o item que já estava na lista mantém a chave (e as linhas de destino); só o item novo entra vazio
      const usadas = new Set<string>(), mesmo = (a: ItemParaAdicionar, b: ItemParaAdicionar) => a.itemId === b.itemId && a.baseItemId === b.baseItemId && a.imageId === b.imageId && a.customName === b.customName && a.description === b.description;
      const novos = selecionados.map(i => { const antigo = itens.find(o => !usadas.has(o.chave) && mesmo(o, i)); if (antigo) usadas.add(antigo.chave); return { ...i, chave: antigo?.chave ?? novoId() }; });
      setPartes(ps => novos.flatMap(i => { const dele = ps.filter(p => p.chave === i.chave); return dele.length && dele.reduce((n, p) => n + p.quantidade, 0) === i.quantity ? dele : [{ id: novoId(), chave: i.chave, quantidade: i.quantity, destino: "" }]; }));
      setItens(novos); setEtapa("destinos"); return true;
    }}
    onFechar={() => { if (seguindo.current) { seguindo.current = false; return; } onFechar(); }}/>;
}

function JanelaDestinos({ itens, moedas, partes, setPartes, manuais, setManuais, onVoltar, onFechar }: { itens: Escolhido[]; moedas: Moedas; partes: Parte[]; setPartes: Dispatch<SetStateAction<Parte[]>>; manuais: Record<string, Record<string, number>>; setManuais: Dispatch<SetStateAction<Record<string, Record<string, number>>>>; onVoltar: () => void; onFechar: () => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, { comNpcs: personagens, carregando } = useAlvosDeLoot();
  const [opcoes, setOpcoes] = useState<Record<string, Opcoes>>({}), [abertas, setAbertas] = useState<Record<string, boolean>>({}), [vendo, setVendo] = useState<string>();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const [operacao, setOperacao] = useState(novoId);
  const quemRecebe = useQuemRecebeMoedas(personagens), alvosDeMoeda = quemRecebe.alvos, { dividirAutomaticamente } = quemRecebe;
  const itemDe = (chave: string) => itens.find(i => i.chave === chave)!;
  // a mesma linha de loot da distribuição do encontro: as opções de entrega (identificação, aparência, imagem) são as mesmas
  const linhas = useMemo(() => Object.fromEntries(itens.map(i => [i.chave, { id: i.chave, lootId: i.chave, origem: { tipo: "recompensa" }, itemId: i.itemId, baseItemId: i.baseItemId, imageId: i.imageId,
    nome: i.customName ?? i.nome, descricao: i.description, quantidade: i.quantity, coletada: 0, distribuida: 0 } satisfies LinhaLoot])), [itens]);
  const denominacoes = ORDEM.filter(m => (moedas[m] ?? 0) > 0);
  const quantasPessoas = Math.max(1, alvosDeMoeda.length);
  const valorDeMoeda = (m: ChaveMoeda, alvo: string) => (dividirAutomaticamente ? Math.floor((moedas[m] ?? 0) / quantasPessoas) : manuais[m]?.[alvo] ?? 0);
  const sobra = (m: ChaveMoeda) => (moedas[m] ?? 0) - alvosDeMoeda.reduce((n, a) => n + valorDeMoeda(m, a), 0);
  const [dividindo, setDividindo] = useState<{ id: string }>();
  const dividir = (id: string, destinos: string[]) => setPartes(ps => { const k = ps.findIndex(x => x.id === id); if (k < 0) return ps; const p = ps[k], n = destinos.length, base = Math.floor(p.quantidade / n), sobra = p.quantidade % n;
    return [...ps.slice(0, k), ...destinos.map((destino, i) => ({ ...(i === 0 ? p : { id: novoId(), chave: p.chave }), destino, quantidade: base + (i < sobra ? 1 : 0) })), ...ps.slice(k + 1)]; });
  const ehNpc = (id: string) => !!personagens.find(a => a.id === id)?.npc;
  const nomeAlvo = (id: string) => personagens.find(a => a.id === id)?.nome ?? "";
  const mudar = (id: string, p: Partial<Parte>) => setPartes(ps => ps.map(x => (x.id === id ? { ...x, ...p } : x)));
  const maximo = (chave: string) => (opcoes[chave]?.semNome ? MAXIMO_OCULTO : MAXIMO);

  /** O que a entrega leva além da quantidade: a máscara do não identificado ou, identificado, o nome e a descrição próprios e a imagem. */
  const mascara = (i: Escolhido): Mascara | null => {
    const o = opcoes[i.chave], base = o?.envio ?? null;
    if (o?.semNome) return i.imageId && !base?.imageId ? { ...(base ?? { nome: "", identificado: true }), imageId: i.imageId } : base;
    const extra = { ...(i.imageId && !base?.imageId ? { imageId: i.imageId } : {}), ...(i.customName ? { customName: i.customName } : {}), ...(i.description ? { description: i.description } : {}) };
    return Object.keys(extra).length ? { ...(base ?? { nome: "", identificado: true }), ...extra } : base;
  };
  const entregas = partes.filter(p => p.destino && p.quantidade >= 1);
  const entregasDeMoedas = alvosDeMoeda.map(a => ({ personagem: a, moedas: Object.fromEntries(denominacoes.map(m => [m, valorDeMoeda(m, a)]).filter(([, v]) => (v as number) > 0)) as Moedas }))
    .filter(e => Object.keys(e.moedas).length > 0);
  const semDestino = partes.filter(p => !p.destino).length;
  const moedaExcedida = denominacoes.some(m => sobra(m) < 0);
  const acimaDoLimite = partes.some(p => p.quantidade > maximo(p.chave));
  const faltaBase = itens.some(i => opcoes[i.chave]?.faltaBase);
  const ok = (entregas.length > 0 || entregasDeMoedas.length > 0) && !moedaExcedida && !acimaDoLimite && !faltaBase && !!cid && !!api?.distribuirDoCatalogo;

  // mudar qualquer escolha depois de uma falha gera outra operação; repetir a mesma (resposta perdida) não entrega duas vezes
  const assinatura = JSON.stringify([entregas.map(p => [p.chave, p.destino, p.quantidade, mascara(itemDe(p.chave))]), entregasDeMoedas]);
  const ultima = useRef(assinatura);
  useEffect(() => { if (ultima.current !== assinatura) { ultima.current = assinatura; setOperacao(novoId()); } }, [assinatura]);

  const confirmar = async () => {
    if (!ok || !api?.distribuirDoCatalogo || !cid) return;
    setOcupado(true); setErro("");
    try {
      await api.distribuirDoCatalogo(cid, { itens: entregas.map(p => { const i = itemDe(p.chave); return { personagem: p.destino, ...(ehNpc(p.destino) ? { npc: true } : {}), definicao: i.itemId, quantidade: p.quantidade, mask: mascara(i) }; }), moedas: entregasDeMoedas.map(m => (ehNpc(m.personagem) ? { ...m, npc: true } : m)) }, operacao);
      avisarRegistros(); avisarConhecimento();
      const n = new Set([...entregas.map(p => p.destino), ...entregasDeMoedas.map(e => e.personagem)]).size;
      avisarSucesso(`Distribuído a ${n} ${n === 1 ? "personagem" : "personagens"}.`); onFechar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível distribuir. Nada foi entregue."); setOcupado(false); }
  };

  const alvos = (valor: string, onChange: (v: string) => void, rotulo: string, vazio = "Escolher…") => <select aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value)}><option value="">{vazio}</option>{personagens.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>;
  const paraTodos = () => setPartes(ps => { const feitas = new Set<string>(); return ps.flatMap(p => { if (feitas.has(p.chave)) return []; feitas.add(p.chave); return personagens.map(a => ({ id: novoId(), chave: p.chave, quantidade: p.quantidade, destino: a.id })); }); });
  const vendoItem = vendo ? itemDe(vendo) : undefined;

  return <Modal titulo="Distribuir itens" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={860}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onVoltar}><ArrowLeft size={14} aria-hidden="true"/> Voltar à seleção</button>
      <button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? "Distribuindo…" : "Confirmar distribuição"}</button></>}>
    <div className="mov-janela">
      {vendoItem && <Modal titulo={vendoItem.customName ?? vendoItem.nome} onFechar={() => setVendo(undefined)} sistema="sistema-dnd" largura={560}>
        <div className="janela-exemplar"><FichaDoExemplar item={{ id: "consulta", itemId: vendoItem.itemId, baseItemId: vendoItem.baseItemId, quantity: 1 }} imagem={<ImagemDoExemplar itemId={vendoItem.itemId} baseItemId={vendoItem.baseItemId} imageId={vendoItem.imageId}/>}/></div></Modal>}
      <p className="mov-sub">Os itens são criados nos inventários escolhidos; nada sai de comércio ou de outro inventário.</p>
      {carregando ? <p className="mov-ajuda" role="status">Carregando personagens…</p> : !personagens.length && <Aviso erro t="Nenhum personagem na campanha para receber itens."/>}
      {partes.length > 0 && <>
        <label className="mov-campo">Destinatário geral
          <select aria-label="Destinatário geral" value="" onChange={e => { const v = e.target.value; if (v === "*") paraTodos(); else if (v) setPartes(ps => ps.map(p => ({ ...p, destino: v }))); }}>
            <option value="">Definir para todos</option>{personagens.length > 1 && <option value="*">Cada personagem recebe a quantidade</option>}{personagens.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
        <div className="mov-tabela dist" role="table" aria-label="Itens a distribuir">
          <div className="mov-cabeca" role="row"><span role="columnheader">Item</span><span role="columnheader">Quantidade</span><span role="columnheader">Destinatário</span><span role="columnheader" className="sr-only">Ações</span></div>
          <div className="mov-corpo">{partes.map(p => {
            const i = itemDe(p.chave), nome = i.customName ?? i.nome, primeira = partes.find(x => x.chave === p.chave)?.id === p.id;
            const o = opcoes[p.chave];
            return <div key={p.id} className="dist-linha-com-opcoes"><div className="mov-linha" role="row">
              <span className="mov-nome" role="cell"><ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/><span><strong title={nome}>{nome}</strong>{o?.semNome && <small>Não identificado</small>}</span></span>
              <span className="mov-celula mov-qtd" role="cell"><Passo valor={p.quantidade} min={1} max={maximo(p.chave)} rotulo={`Quantidade de ${nome}`} onChange={n => mudar(p.id, { quantidade: n })}/></span>
              <span className="dist-destino" role="cell">{alvos(p.destino, v => mudar(p.id, { destino: v }), `Destinatário de ${nome}`)}</span>
              <span className="mov-remover dist-acoes" role="cell">
                <MenuDeAcoes titulo={nome} rotulo={`Ações de ${nome}`} acoes={[
                  { rotulo: "Consultar item", icone: Eye, acao: () => setVendo(i.chave) },
                  ...(o ? [{ rotulo: "Alterar aparência", icone: Palette, acao: () => setAbertas(a => ({ ...a, [i.chave]: true })) }, { rotulo: "Configurar identificação", icone: ScanEye, acao: () => setAbertas(a => ({ ...a, [i.chave]: true })) }] : []),
                  { rotulo: "Dividir entre destinatários", icone: Split, acao: () => (p.quantidade > 1 ? setDividindo({ id: p.id }) : setPartes(ps => { const k = ps.findIndex(x => x.id === p.id); return [...ps.slice(0, k + 1), { id: novoId(), chave: p.chave, quantidade: 1, destino: "" }, ...ps.slice(k + 1)]; })) },
                  { rotulo: "Remover da distribuição", icone: X, perigo: true, separa: true, acao: () => setPartes(ps => ps.filter(x => x.id !== p.id)) },
                ]}/></span>
            </div>
              {primeira && <div hidden={!abertas[i.chave] && !o?.faltaBase}><OpcoesDaLinha linha={linhas[i.chave]} nome={nome} quantidade={p.quantidade} aberto={!!abertas[i.chave]}
                onOpcoes={(id, novo) => setOpcoes(a => JSON.stringify(a[id]) === JSON.stringify(novo) ? a : { ...a, [id]: novo })}/></div>}
            </div>;
          })}</div>
        </div>
      </>}
      {denominacoes.length > 0 && <section className="dist-moedas" aria-label="Moedas">
        <h3>Moedas</h3>
        <div className="dist-moeda-chips">{denominacoes.map(m => <span key={m} data-moeda={m}>{moedas[m]} {SIGLA[m]}</span>)}</div>
        {carregando ? <p className="mov-ajuda" role="status">Carregando personagens…</p> : personagens.length > 0 && <>
          <QuemRecebeMoedas personagens={personagens} estado={quemRecebe}/>
          {!dividirAutomaticamente && <div className="dist-partes">{alvosDeMoeda.map(a => <div key={a} className="dist-parte"><span>{nomeAlvo(a)}</span>
            {denominacoes.map(m => <Passo key={m} valor={manuais[m]?.[a] ?? 0} min={0} max={moedas[m] ?? 0} rotulo={`${SIGLA[m]} para ${nomeAlvo(a)}`} onChange={n => setManuais(x => ({ ...x, [m]: { ...x[m], [a]: n } }))}/>)}</div>)}</div>}
          <p className="mov-ajuda" role="status">{(() => {
            const passa = denominacoes.find(m => sobra(m) < 0);
            if (passa) return `Passa ${-sobra(passa)} ${SIGLA[passa]} do que foi escolhido.`;
            if (!alvosDeMoeda.length) return "Escolha quem recebe as moedas.";
            const cada = dividirAutomaticamente ? `${alvosDeMoeda.length === 1 ? `${nomeAlvo(alvosDeMoeda[0])} recebe` : "Cada personagem"}: ${denominacoes.map(m => `${valorDeMoeda(m, alvosDeMoeda[0])} ${SIGLA[m]}`).join(" · ")}. ` : "";
            const fica = denominacoes.filter(m => sobra(m) > 0).map(m => `${sobra(m)} ${SIGLA[m]}`).join(" · ");
            return `${cada}${fica ? `Não entregues (divisão não exata): ${fica}.` : ""}`;
          })()}</p>
        </>}
      </section>}
      <div className="mov-rodape">
        {semDestino > 0 && <p className="mov-ajuda" role="status">{semDestino} {semDestino === 1 ? "linha sem destinatário não será entregue" : "linhas sem destinatário não serão entregues"}.</p>}
        {acimaDoLimite && <p className="mov-ajuda" role="status">Um item não identificado só pode ser entregue em até {MAXIMO_OCULTO} unidades por personagem.</p>}
        {erro && <Aviso erro t={erro}/>}
      </div>
    </div>
    {dividindo && (() => { const p = partes.find(x => x.id === dividindo.id); if (!p) return null;
      return <DividirQuantidade nome={itens.find(x => x.chave === p.chave)?.nome ?? "unidades"} quantidade={p.quantidade} alvos={personagens} onFechar={() => setDividindo(undefined)} onConfirmar={d => { dividir(p.id, d); setDividindo(undefined); }}/>; })()}
  </Modal>;
}
