// Caixa do comércio ("Realizar venda"): o mestre monta o pedido de cada personagem e o sistema calcula quanto cada um paga,
// com a bolsa de cada pagador antes e depois (troco incluído) ANTES de confirmar. Pagamento e entrega são independentes:
// quem paga não precisa receber. Modalidades: Venda (entrega e desconta as moedas) e Entrega (só entrega; o jogador paga por conta).
// A operação é do servidor (0066/0067), atômica e idempotente; depois dela fica um recibo na tela até o mestre fechar.
import { useEffect, useMemo, useRef, useState } from "react";
import { Gift, Search, Users, X } from "lucide-react";
import { useCodexApi, type AparenciaDaLinha } from "../compendio/conhecimento";
import { itemDaCampanha } from "../catalogue/campanha";
import { personalizacaoDaVariacao, type VariacaoDeItem } from "../itens/personalizacao";
import { useDenominacoesDaCampanha } from "../RegistrosContext";
import { Modal } from "../ui/Modal";
import { Passo, SeletorDeMoeda, PRECO_MAXIMO, textoDoTotal } from "../itens/Movimentacao";
import { alimentoDoServico, ehAlimentoComercial, type Servico } from "./modelosComerciais";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import type { Carteira } from "../moedas/moedas";
import type { Preco } from "./Comercio";
import {
  bolsaDepois, cobreDe, comDesconto, emMoedas, moedasDaBolsa, movimentoDaBolsa, pagamentosDoPedido, parcelasEmCobre,
  subtotalDaLinha, unidadeDaCampanha, type QuemPaga,
} from "./caixa";
import "../itens/movimentacao.css";
import "./caixa.css";

export type LinhaComercial = { item: string; nome: string; disponivel: number; preco?: Preco; itemId?: string; baseItemId?: string; imageId?: string; tipo?: "produto" | "consumo" | "servico" | "levar"; /** Serviço: como este comerciante o chama (0080). */ detalhe?: string };
type Destino = { id: string; nome: string };
type Origem = { comercio?: string; storage?: string; version: number };
type Entrega = LinhaComercial & { destino: string; quantidade: number; chave: number; gratis?: boolean; /** 0075: variação do catálogo escolhida nesta linha. */ variacao?: string };
type Modalidade = "venda" | "entrega";
type Recibo = { pagadores: { nome: string; pago: Preco[]; saiu?: Preco[]; troco?: Preco[]; saldo?: Preco[] }[]; entregas: { nome: string; itens: string[] }[]; cobrou: boolean };

export function useEntregaComercial() {
  const api = useCodexApi()?.entregaComercial;
  const [pronta, setPronta] = useState(false);
  useEffect(() => {
    let vivo = true;
    setPronta(false);
    void api?.disponivel().then(ok => { if (vivo) setPronta(ok); }, () => {});
    return () => { vivo = false; };
  }, [api]);
  return pronta ? api : undefined;
}

const QUEM_PAGA: { valor: QuemPaga; rotulo: string }[] = [
  { valor: "recebe", rotulo: "Cada um paga o que recebe" },
  { valor: "um", rotulo: "Uma pessoa paga tudo" },
  { valor: "igual", rotulo: "Dividir igualmente" },
  { valor: "manual", rotulo: "Valores personalizados" },
];
const limitar = (n: number, max: number) => Math.max(0, Math.min(max, Math.trunc(Number(n) || 0)));

export function EntregaComercial({ cid, origem, itens, catalogo = itens, servicos = [], servicoInicial, servicosIniciais = [], pessoas, npcs = [], aoFechar, aoEntregar }: {
  cid: string; origem: Origem; itens: LinhaComercial[]; catalogo?: LinhaComercial[]; servicos?: Servico[]; servicoInicial?: Servico; servicosIniciais?: Servico[]; pessoas: Destino[];
  /** NPCs que podem pagar (acompanhantes); só com a 0073. Não recebem itens pelo caixa. */ npcs?: Destino[];
  aoFechar: () => void; aoEntregar: () => void;
}) {
  const codex = useCodexApi(), api = codex?.entregaComercial;
  const { ativas } = useDenominacoesDaCampanha();
  const linhaServico = (s: Servico): LinhaComercial => ({ item: s.id, nome: s.name, tipo: "servico", preco: s.price, disponivel: Infinity, detalhe: s.variation });
  const destinoInicial = pessoas.length === 1 ? pessoas[0].id : "";
  const [linhas, setLinhas] = useState<Entrega[]>(() => [...itens, ...(servicoInicial ? [linhaServico(servicoInicial)] : []), ...servicosIniciais.map(linhaServico)]
    .map((i, chave) => ({ ...i, destino: destinoInicial, quantidade: 1, chave })));
  const [modalidade, setModalidade] = useState<Modalidade>("venda");
  const [quemPaga, setQuemPaga] = useState<QuemPaga>("recebe");
  const [pagadores, setPagadores] = useState<string[]>([]);
  const [manual, setManual] = useState<Record<string, Preco>>({});
  const [desconto, setDesconto] = useState(0);
  const [busca, setBusca] = useState("");
  const [bolsas, setBolsas] = useState<Record<string, Carteira | null>>({});
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(""), [recibo, setRecibo] = useState<Recibo>();
  const tentativa = useRef<{ pedido: string; id: string }>();
  const proxima = useRef(linhas.length);
  const [v0073, setV0073] = useState(false);
  useEffect(() => { let vivo = true; void api?.v0073?.().then(ok => { if (vivo) setV0073(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const npcsPagadores = v0073 ? npcs : [];
  const [v0075, setV0075] = useState(false);
  useEffect(() => { let vivo = true; void api?.v0075?.().then(ok => { if (vivo) setV0075(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  /** Variações narrativas do catálogo para a linha: mercadoria que sai da loja ou refeição para levar (não no comércio antigo por ofertas). */
  const variacoesDe = (l: Entrega): VariacaoDeItem[] => {
    if (!v0075 || origem.comercio) return [];
    const id = (l.tipo ?? "produto") === "produto" ? l.itemId : l.tipo === "levar" ? servicos.find(s => s.id === l.item)?.catalogId : undefined;
    const c = id && !id.startsWith("unid-") ? itemDaCampanha(id) : undefined;
    return c && !c.mascara ? c.variacoes ?? [] : [];
  };
  const variacaoDe = (l: Entrega) => l.variacao ? variacoesDe(l).find(v => v.id === l.variacao) : undefined;
  const aparenciaDe = (l: Entrega): AparenciaDaLinha | undefined => {
    const v = variacaoDe(l); if (!v) return undefined;
    const p = personalizacaoDaVariacao(v, l.nome);
    const a = Object.fromEntries(Object.entries({ customName: p.customName, description: p.description, imageId: p.imageId }).filter(([, x]) => typeof x === "string" && x)) as AparenciaDaLinha;
    return Object.keys(a).length ? a : undefined;
  };
  const quemPodePagar = [...pessoas, ...npcsPagadores];
  const nomeDe = (id: string) => quemPodePagar.find(p => p.id === id)?.nome ?? "Personagem";
  const cobrar = modalidade === "venda";

  // contas: tudo em cobre
  const unidade = unidadeDaCampanha(ativas);
  const subtotal = linhas.reduce((s, l) => s + subtotalDaLinha(l), 0);
  const total = comDesconto(subtotal, desconto, ativas);
  const idsPagadores = quemPaga === "recebe" ? [] : pagadores.filter(id => quemPodePagar.some(p => p.id === id));
  const parcelas = cobrar && total > 0
    ? parcelasEmCobre(linhas, total, quemPaga, quemPaga === "um" ? idsPagadores.slice(0, 1) : idsPagadores, ativas,
      Object.fromEntries(Object.entries(manual).map(([id, p]) => [id, cobreDe(p)])))
    : [];
  const pagamentos = pagamentosDoPedido(parcelas.filter(p => p.cobre > 0), ativas);
  const somaManual = parcelas.reduce((s, p) => s + p.cobre, 0);

  // a bolsa de quem paga é lida ao entrar na lista de pagadores (uma leitura por pessoa)
  const quemPrecisa = useMemo(() => [...new Set(parcelas.map(p => p.pagador))].sort().join(","), [parcelas]);
  useEffect(() => {
    const faltam = quemPrecisa.split(",").filter(id => id && !(id in bolsas));
    if (!faltam.length || !codex?.guardador) return;
    setBolsas(b => ({ ...b, ...Object.fromEntries(faltam.map(id => [id, null])) }));
    for (const id of faltam) void codex.guardador(cid, id).then(r => setBolsas(b => ({ ...b, [id]: (r.coins ?? {}) as Carteira })), () => undefined);
  }, [quemPrecisa, codex, cid, bolsas]);

  const previa = parcelas.map(p => {
    const bolsa = bolsas[p.pagador];
    const depois = bolsa ? bolsaDepois(bolsa, pagamentos.filter(x => x.pagador === p.pagador), ativas, v0073) : undefined;
    return { ...p, bolsa, depois, falta: !!bolsa && !depois };
  });

  // validação
  const quantidades = new Map<string, number>();
  const agrupadas = new Map<string, { item: string; tipo?: Entrega["tipo"]; destino: string; quantidade: number; aparencia?: AparenciaDaLinha }>();
  for (const l of linhas) {
    quantidades.set(l.item, (quantidades.get(l.item) ?? 0) + l.quantidade);
    const aparencia = aparenciaDe(l), chave = JSON.stringify([l.item, l.destino, l.tipo, aparencia?.customName ?? null]);
    agrupadas.set(chave, { item: l.item, tipo: l.tipo, destino: l.destino, quantidade: (agrupadas.get(chave)?.quantidade ?? 0) + l.quantidade, ...(aparencia ? { aparencia } : {}) });
  }
  const problemas: string[] = [];
  if (!linhas.length) problemas.push("Adicione ao menos uma mercadoria ou serviço.");
  if (linhas.some(l => !pessoas.some(p => p.id === l.destino))) problemas.push("Escolha quem recebe cada linha.");
  if (linhas.some(l => (quantidades.get(l.item) ?? 0) > l.disponivel)) problemas.push("A quantidade pedida supera o estoque.");
  if (agrupadas.size > 60) problemas.push("O pedido aceita até 60 combinações de produto e destinatário.");
  if (cobrar && linhas.some(l => !l.gratis && l.preco && !ativas.includes(l.preco.u))) problemas.push("Um preço usa uma moeda desabilitada na campanha.");
  if (cobrar && total > 0) {
    if (!Number.isSafeInteger(total) || total > 999_999_999_999) problemas.push("O total excede o limite de pagamento.");
    else if (total % unidade) problemas.push("O total não pode ser pago com as moedas ativas da campanha.");
    if (quemPaga !== "recebe" && !idsPagadores.length) problemas.push(quemPaga === "um" ? "Escolha quem paga." : "Escolha quem divide o pagamento.");
    if (quemPaga === "manual" && idsPagadores.length && somaManual !== total) problemas.push(`As parcelas somam ${textoDoTotal(emMoedas(somaManual, ativas))}; o total é ${textoDoTotal(emMoedas(total, ativas))}.`);
    if (pagamentos.length > 60) problemas.push("Pagadores demais para uma só operação.");
    for (const p of previa) if (p.falta) problemas.push(`${nomeDe(p.pagador)} não tem moedas suficientes.`);
  }
  const valido = problemas.length === 0 && !!api;

  const alterar = (chave: number, v: Partial<Entrega>) => setLinhas(a => a.map(l => l.chave === chave ? { ...l, ...v } : l));
  const adicionar = (base: LinhaComercial, destino = destinoInicial) => {
    const chave = proxima.current++;
    setLinhas(a => [...a, { ...base, chave, quantidade: 1, destino }]);
  };
  const umParaCada = (l: Entrega) => setLinhas(a => {
    const tem = new Set(a.filter(x => x.item === l.item && x.tipo === l.tipo).map(x => x.destino));
    const primeira = !l.destino ? pessoas.find(p => !tem.has(p.id)) : undefined;
    if (primeira) tem.add(primeira.id);
    const novas = pessoas.filter(p => !tem.has(p.id)).map(p => ({ ...l, destino: p.id, quantidade: 1, chave: proxima.current++ }));
    return [...a.map(x => x.chave === l.chave && primeira ? { ...x, destino: primeira.id } : x), ...novas];
  });

  const opcoes = useMemo(() => [
    ...catalogo.map(i => ({ chave: "p:" + i.item, nome: i.nome, grupo: "Mercadoria", linha: i })),
    ...servicos.map(s => ({ chave: "s:" + s.id, nome: s.name, grupo: s.category || "Serviço", linha: linhaServico(s) })),
  ], [catalogo, servicos]); // eslint-disable-line react-hooks/exhaustive-deps
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const encontradas = termo ? opcoes.filter(o => o.nome.toLocaleLowerCase("pt-BR").includes(termo)).slice(0, 8) : [];

  const confirmar = async () => {
    if (!valido || ocupado || !api) return;
    const dados = [...agrupadas.values()], pedido = JSON.stringify([origem, dados, pagamentos]);
    if (tentativa.current?.pedido !== pedido) tentativa.current = { pedido, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    const quem = [...new Set(pagamentos.map(p => p.pagador))];
    try {
      const antes = quem.map(id => bolsas[id] ?? undefined);
      await api.entregar(cid, origem, dados, tentativa.current.id, pagamentos);
      // releitura só para o recibo: se falhar, o recibo mostra apenas o valor cobrado
      const depois = await Promise.all(quem.map(async id => { try { return (await codex?.guardador?.(cid, id))?.coins as Carteira | undefined; } catch { return undefined; } }));
      const porDestino = new Map<string, string[]>();
      for (const l of linhas) porDestino.set(l.destino, [...(porDestino.get(l.destino) ?? []), `${l.quantidade}× ${variacaoDe(l)?.nome ?? l.nome}${l.gratis ? " (cortesia)" : ""}`]);
      setRecibo({
        cobrou: pagamentos.length > 0,
        entregas: [...porDestino].map(([id, itens]) => ({ nome: nomeDe(id), itens })),
        pagadores: quem.map((id, i) => {
          const pago = emMoedas(parcelas.find(p => p.pagador === id)?.cobre ?? 0, ativas), a = antes[i], d = depois[i];
          if (!a || !d) return { nome: nomeDe(id), pago };
          const mov = movimentoDaBolsa(a, d);
          return { nome: nomeDe(id), pago, saiu: mov.saiu, troco: mov.troco, saldo: moedasDaBolsa(d, ativas) };
        }),
      });
      setBolsas({});
    }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível concluir. Nada foi alterado."); }
    finally { setOcupado(false); }
  };

  if (recibo) return <Modal titulo={recibo.cobrou ? "Venda concluída" : "Entrega concluída"} largura={720} onFechar={aoEntregar}
    acoes={<button type="button" className="btn-primary" onClick={aoEntregar}>Concluir</button>}>
    <div className="caixa-recibo" role="status">
      {recibo.pagadores.length > 0 && <section aria-label="Moedas que saíram">
        <h3>Moedas que saíram</h3>
        <ul>{recibo.pagadores.map(p => <li key={p.nome}>
          <strong>{p.nome}</strong> pagou {textoDoTotal(p.pago)}.
          {p.saiu && p.saiu.length > 0 && <> Saíram {textoDoTotal(p.saiu)}{p.troco && p.troco.length > 0 && <>, troco de {textoDoTotal(p.troco)}</>}.</>}
          {p.saldo && <span className="muted"> Saldo agora: {p.saldo.length ? textoDoTotal(p.saldo) : "sem moedas"}.</span>}
        </li>)}</ul>
      </section>}
      {!recibo.cobrou && <p className="muted">Nenhuma moeda foi movimentada. Os jogadores pagam por conta própria, na ficha.</p>}
      <section aria-label="Entregue">
        <h3>Entregue</h3>
        <ul>{recibo.entregas.map(e => <li key={e.nome}><strong>{e.nome}</strong>: {e.itens.join(", ")}</li>)}</ul>
      </section>
    </div>
  </Modal>;

  return <Modal titulo="Realizar venda" largura={1080} ocupado={ocupado} onFechar={aoFechar}
    acoes={<button type="button" className="btn-primary" disabled={!valido || ocupado} onClick={() => void confirmar()}>
      {ocupado ? "Confirmando…" : cobrar ? `Confirmar venda${total > 0 ? ` · ${textoDoTotal(emMoedas(total, ativas))}` : ""}` : "Confirmar entrega"}</button>}>
    <div className="caixa">
      <section className="caixa-pedido" aria-label="Pedido">
        <div className="caixa-busca">
          <Search size={15} aria-hidden="true"/>
          <input type="search" name="busca-produto" autoComplete="off" aria-label="Adicionar mercadoria ou serviço" placeholder="Adicionar mercadoria ou serviço…" value={busca}
            disabled={ocupado || linhas.length >= 60} onChange={e => setBusca(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && encontradas[0]) { e.preventDefault(); adicionar(encontradas[0].linha); setBusca(""); } }}/>
        </div>
        {termo && <ul className="caixa-sugestoes" aria-label="Resultados">
          {encontradas.length ? encontradas.map(o => <li key={o.chave}><button type="button" onClick={() => { adicionar(o.linha); setBusca(""); }}>
            <span>{o.nome}</span><small>{o.grupo} · {o.linha.preco ? textoDoTotal([o.linha.preco]) : "a negociar"}</small>
          </button></li>) : <li className="muted">Nada encontrado.</li>}
        </ul>}
        {linhas.length === 0 && !termo && <p className="muted caixa-vazio">Pesquise acima para montar o pedido.</p>}
        <ul className="caixa-linhas">{linhas.map(l => {
          const sub = subtotalDaLinha(l), alimento = l.itemId && ehAlimentoComercial(l.itemId);
          const servicoComida = l.tipo && l.tipo !== "produto" && l.tipo !== "consumo" && servicos.some(s => s.id === l.item && alimentoDoServico(s));
          return <li key={l.chave} className={"caixa-linha" + (l.gratis ? " gratis" : "")} aria-label={l.nome}>
            <div className="caixa-produto">
              {l.itemId ? <span className="caixa-img"><ImagemDoExemplar itemId={l.itemId} baseItemId={l.baseItemId} imageId={l.imageId}/></span> : null}
              <span><strong>{l.nome}</strong><small>{l.tipo === "servico" ? (l.detalhe ? `Serviço · ${l.detalhe}` : "Serviço") : Number.isFinite(l.disponivel) ? `${l.disponivel} em estoque` : "Estoque ilimitado"}</small></span>
            </div>
            <span className="caixa-campo caixa-para"><small>Para</small>
              <select aria-label={`Destinatário de ${l.nome}`} value={l.destino} onChange={e => alterar(l.chave, { destino: e.target.value })}>
                <option value="">Escolher</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </span>
            <div className="caixa-detalhes">
              {(alimento || servicoComida) && <span className="caixa-campo caixa-consumo"><small>Consumo</small>
                {alimento
                  ? <select aria-label={`Consumo de ${l.nome}`} value={l.tipo ?? "produto"} onChange={e => alterar(l.chave, { tipo: e.target.value === "consumo" ? "consumo" : "produto" })}>
                    <option value="produto">Levar</option><option value="consumo">No local</option></select>
                  : <select aria-label={`Consumo de ${l.nome}`} value={l.tipo} onChange={e => alterar(l.chave, { tipo: e.target.value === "levar" ? "levar" : "servico" })}>
                    <option value="servico">No local</option><option value="levar">Levar</option></select>}
              </span>}
              {variacoesDe(l).length > 0 && (l.tipo ?? "produto") !== "consumo" && l.tipo !== "servico" && <span className="caixa-campo caixa-variacao"><small>Variação</small>
                <select aria-label={`Variação de ${l.nome}`} value={l.variacao ?? ""} onChange={e => alterar(l.chave, { variacao: e.target.value || undefined })}>
                  <option value="">{l.nome}</option>{variacoesDe(l).map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}</select></span>}
              <span className="caixa-campo caixa-qtd"><small>Qtd.</small>
                <Passo valor={l.quantidade} min={1} max={Math.min(9999, l.disponivel)} rotulo={`Quantidade de ${l.nome}`} onChange={n => alterar(l.chave, { quantidade: n })}/></span>
              {cobrar && <span className="caixa-campo caixa-preco"><small>Preço unit.</small>
                <Passo valor={l.preco?.v ?? 0} min={0} max={PRECO_MAXIMO} rotulo={`Preço unitário de ${l.nome}`}
                  onChange={v => alterar(l.chave, { preco: { u: l.preco?.u ?? ativas[0] ?? "gp", v: limitar(v, PRECO_MAXIMO) } })}
                  filho={<SeletorDeMoeda rotulo={`Moeda de ${l.nome}`} valor={l.preco?.u ?? ativas[0] ?? "gp"} onChange={u => alterar(l.chave, { preco: { v: l.preco?.v ?? 0, u } })}/>}/></span>}
              {cobrar && <span className="caixa-subtotal" aria-label={`Subtotal de ${l.nome}`}>{sub > 0 ? textoDoTotal(emMoedas(sub, ativas)) : "Grátis"}</span>}
            </div>
            <span className="caixa-acoes">
              {cobrar && <button type="button" className="mov-x" aria-pressed={!!l.gratis} aria-label={`Cortesia: ${l.nome} sai de graça`} title="Cortesia (grátis)" onClick={() => alterar(l.chave, { gratis: !l.gratis })}><Gift size={15} aria-hidden="true"/></button>}
              {pessoas.length > 1 && <button type="button" className="mov-x" aria-label={`Um para cada: ${l.nome}`} title="Um para cada personagem" disabled={linhas.length + pessoas.length > 60} onClick={() => umParaCada(l)}><Users size={15} aria-hidden="true"/></button>}
              <button type="button" className="mov-x" aria-label={`Retirar ${l.nome} do pedido`} title="Retirar do pedido" onClick={() => setLinhas(a => a.filter(x => x.chave !== l.chave))}><X size={15} aria-hidden="true"/></button>
            </span>
          </li>;
        })}</ul>
      </section>

      <aside className="caixa-resumo" aria-label="Resumo e pagamento">
        <div className="ficha-filtro-acao" role="group" aria-label="Modalidade">
          {(["venda", "entrega"] as const).map(m => <button key={m} type="button" aria-pressed={modalidade === m} className={modalidade === m ? "ativo" : ""} onClick={() => setModalidade(m)}>
            {m === "venda" ? "Venda" : "Entrega"}</button>)}
        </div>
        <p className="muted caixa-ajuda">{cobrar ? "Entrega os produtos e desconta as moedas de quem paga, com troco." : "Só entrega os produtos. Nenhuma moeda é movimentada: o jogador paga por conta própria."}</p>

        {cobrar && <>
          <dl className="caixa-totais">
            <dt>Subtotal</dt><dd>{textoDoTotal(emMoedas(subtotal, ativas))}</dd>
            <dt><label htmlFor="caixa-desconto">Desconto</label></dt>
            <dd className="caixa-desconto"><input id="caixa-desconto" type="number" inputMode="decimal" min={0} max={100} step="any" aria-label="Desconto (%)" value={desconto || ""} placeholder="0"
              onChange={e => setDesconto(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}/> %</dd>
            <dt className="caixa-total">Total</dt><dd className="caixa-total">{textoDoTotal(emMoedas(total, ativas))}</dd>
          </dl>

          <span className="caixa-campo"><small>Quem paga</small>
            <select aria-label="Quem paga" value={quemPaga} onChange={e => {
              const novo = e.target.value as QuemPaga;
              if (novo === "manual") setManual(Object.fromEntries(parcelas.map(p => [p.pagador, emMoedas(p.cobre, ativas).length === 1 ? emMoedas(p.cobre, ativas)[0] : { v: p.cobre / unidade, u: ativas[0] ?? "cp" }])));
              if (novo === "um" && pagadores.length > 1) setPagadores(pagadores.slice(0, 1));
              setQuemPaga(novo);
            }}>{QUEM_PAGA.map(q => <option key={q.valor} value={q.valor}>{q.rotulo}</option>)}</select>
          </span>
          {quemPaga === "um" && <span className="caixa-campo"><small>Pagador</small>
            <select aria-label="Pagador" value={pagadores[0] ?? ""} onChange={e => setPagadores(e.target.value ? [e.target.value] : [])}>
              <option value="">Escolher</option>
              {npcsPagadores.length ? <optgroup label="Personagens">{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</optgroup> : pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
              {npcsPagadores.length > 0 && <optgroup label="NPCs">{npcsPagadores.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</optgroup>}
            </select></span>}
          {(quemPaga === "igual" || quemPaga === "manual") && <fieldset className="caixa-pagadores">
            <legend>Quem divide</legend>
            {pessoas.length > 1 && <button type="button" className="btn-link" onClick={() => setPagadores(pagadores.length === pessoas.length ? [] : pessoas.map(p => p.id))}>
              {pagadores.length === pessoas.length ? "Desmarcar todos" : "Selecionar todos"}</button>}
            {[...pessoas, ...npcsPagadores.filter(n => pagadores.includes(n.id))].map(p => <label key={p.id}><input type="checkbox" checked={pagadores.includes(p.id)}
              onChange={e => setPagadores(a => e.target.checked ? [...a, p.id] : a.filter(id => id !== p.id))}/>{p.nome}</label>)}
            {npcsPagadores.some(n => !pagadores.includes(n.id)) && <select aria-label="Incluir NPC" value="" onChange={e => { const id = e.target.value; if (id) setPagadores(a => [...a, id]); }}>
              <option value="">Incluir NPC…</option>{npcsPagadores.filter(n => !pagadores.includes(n.id)).map(n => <option key={n.id} value={n.id}>{n.nome}</option>)}
            </select>}
          </fieldset>}

          {previa.length > 0 && <ul className="caixa-parcelas" aria-label="Quanto cada um paga">{previa.map(p => <li key={p.pagador} className={p.falta ? "falta" : ""}>
            <div className="caixa-parcela-topo"><strong>{nomeDe(p.pagador)}</strong>
              {quemPaga === "manual"
                ? <Passo valor={manual[p.pagador]?.v ?? 0} min={0} max={PRECO_MAXIMO} rotulo={`Parcela de ${nomeDe(p.pagador)}`}
                  onChange={v => setManual(m => ({ ...m, [p.pagador]: { u: m[p.pagador]?.u ?? ativas[0] ?? "gp", v } }))}
                  filho={<SeletorDeMoeda rotulo={`Moeda da parcela de ${nomeDe(p.pagador)}`} valor={manual[p.pagador]?.u ?? ativas[0] ?? "gp"} onChange={u => setManual(m => ({ ...m, [p.pagador]: { v: m[p.pagador]?.v ?? 0, u } }))}/>}/>
                : <span className="caixa-valor">{textoDoTotal(emMoedas(p.cobre, ativas))}</span>}
            </div>
            <small className="caixa-bolsa">{p.bolsa === undefined || p.bolsa === null ? "Lendo a bolsa…"
              : p.falta ? `Moedas insuficientes. Tem ${textoDoTotal(moedasDaBolsa(p.bolsa, ativas))}.`
              : `Bolsa: ${textoDoTotal(moedasDaBolsa(p.bolsa, ativas))} → ${textoDoTotal(moedasDaBolsa(p.depois!, ativas))}`}</small>
          </li>)}</ul>}
        </>}

        {problemas.length > 0 && linhas.length > 0 && <ul className="caixa-problemas" role="status">{problemas.map(t => <li key={t}>{t}</li>)}</ul>}
        {erro && <p role="alert" className="caixa-erro">{erro}</p>}
      </aside>
    </div>
  </Modal>;
}
