import { useEffect, useRef, useState } from "react";
import { useCodexApi } from "../compendio/conhecimento";
import { useDenominacoesDaCampanha } from "../RegistrosContext";
import { Modal } from "../ui/Modal";
import { SeletorDeMoeda, textoDoTotal, totalPorMoeda } from "../itens/Movimentacao";
import { alimentoDoServico, ehAlimentoComercial, type Servico } from "./modelosComerciais";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { dividirPagamento, ratearProporcional, valorEmCobre } from "../itens/pagamentoColetivo";
import { MOEDAS } from "../moedas/moedas";
import { avisarSucesso } from "../ui/aviso";
import { textoDoPagamento, type Saldo } from "./avisoDePagamento";
import type { Preco } from "./Comercio";

export type LinhaComercial = { item: string; nome: string; disponivel: number; preco?: Preco; itemId?: string; baseItemId?: string; imageId?: string; tipo?: "produto" | "consumo" | "servico" | "levar" };
type Destino = { id: string; nome: string };
type Origem = { comercio?: string; storage?: string; version: number };
type Entrega = LinhaComercial & { destino: string; quantidade: number; chave: number };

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

export function EntregaComercial({ cid, origem, itens, catalogo = itens, servicos = [], servicoInicial, pessoas, aoFechar, aoEntregar }: {
  cid: string; origem: Origem; itens: LinhaComercial[]; catalogo?: LinhaComercial[]; servicos?: Servico[]; servicoInicial?: Servico; pessoas: Destino[];
  aoFechar: () => void; aoEntregar: () => void;
}) {
  const codex = useCodexApi(), api = codex?.entregaComercial;
  const { ativas } = useDenominacoesDaCampanha();
  const linhaServico = (s: Servico): LinhaComercial => ({ item: s.id, nome: s.name, tipo: "servico", preco: s.price, disponivel: Infinity });
  const destinoInicial = pessoas.length === 1 ? pessoas[0].id : "";
  const [linhas, setLinhas] = useState<Entrega[]>(() => [...itens, ...(servicoInicial ? [linhaServico(servicoInicial)] : [])]
    .map((i, chave) => ({ ...i, destino: destinoInicial, quantidade: 1, chave })));
  const [pagadores, setPagadores] = useState<string[]>([]), [desconto, setDesconto] = useState(0), [cobrar, setCobrar] = useState(true);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const [modalidade, setModalidade] = useState<"individual" | "igual" | "personalizada">("individual");
  const [valores, setValores] = useState<Record<string, Partial<Record<Preco["u"], number>>>>({});
  const tentativa = useRef<{ pedido: string; id: string }>();
  const proxima = useRef(linhas.length);
  const totais = totalPorMoeda(linhas);
  const menorMoeda = MOEDAS.find(m => ativas.includes(m.chave));
  const ajustados = desconto > 0 && menorMoeda
    ? [{ u: menorMoeda.chave, v: Math.round(valorEmCobre(totais) / menorMoeda.valorEmCobre * (100 - desconto) / 100) }]
    : totais;
  const quantidades = new Map<string, number>();
  const agrupadas = new Map<string, Pick<LinhaComercial, "item" | "tipo"> & { destino: string; quantidade: number }>();
  for (const l of linhas) {
    quantidades.set(l.item, (quantidades.get(l.item) ?? 0) + l.quantidade);
    const chave = JSON.stringify([l.item, l.destino, l.tipo]);
    agrupadas.set(chave, { item: l.item, tipo: l.tipo, destino: l.destino, quantidade: (agrupadas.get(chave)?.quantidade ?? 0) + l.quantidade });
  }
  const idsPagadores = modalidade === "individual"
    ? [...new Set(linhas.filter(l => l.destino).map(l => l.destino))]
    : pagadores.filter(id => pessoas.some(p => p.id === id));
  const totalRepresentavel = Number.isSafeInteger(valorEmCobre(totais));
  const valoresPorMoeda = ajustados.map(m => {
    if (!totalRepresentavel) return idsPagadores.map(() => 0);
    if (modalidade === "individual") {
      const pesos = idsPagadores.map(id => linhas.reduce((soma, l) =>
        soma + (l.destino !== id || !l.preco ? 0 : desconto > 0
          ? valorEmCobre([l.preco]) * l.quantidade : l.preco.u === m.u ? l.preco.v * l.quantidade : 0), 0));
      return ratearProporcional(m.v, pesos);
    }
    if (modalidade === "personalizada") return idsPagadores.map(id => valores[id]?.[m.u] ?? 0);
    return idsPagadores.length ? dividirPagamento(valorEmCobre([m]), idsPagadores, [m.u]).map(p => p.cobre / valorEmCobre([{ ...m, v: 1 }])) : [];
  });
  const parcelas = idsPagadores.map((pagador, i) => ({
    pagador, moedas: ajustados.map((m, j) => ({ ...m, v: valoresPorMoeda[j][i] })),
  }));
  const somaConfere = ajustados.every(m => parcelas.reduce((s, p) => s + (p.moedas.find(x => x.u === m.u)?.v ?? 0), 0) === m.v);
  const pagamentos = cobrar ? parcelas.flatMap(p => p.moedas.flatMap(m => m.v > 0 ? [{ pagador: p.pagador, valor: m.v, moeda: m.u }] : [])) : [];
  const excedeu = linhas.some(l => (quantidades.get(l.item) ?? 0) > l.disponivel);
  const valorExcedido = !totalRepresentavel || pagamentos.some(p => p.valor > 999999999999);
  const moedaInvalida = linhas.some(l => l.preco && !ativas.includes(l.preco.u));
  const valido = !valorExcedido && !excedeu && !moedaInvalida && (!cobrar || (idsPagadores.length > 0 && pagamentos.length <= 60 && somaConfere)) && linhas.length > 0 && agrupadas.size <= 60 && linhas.every(l =>
    pessoas.some(p => p.id === l.destino) && l.quantidade >= 1 && (quantidades.get(l.item) ?? 0) <= l.disponivel
    && (!l.preco || ativas.includes(l.preco.u)));
  const alterar = (chave: number, v: Partial<Entrega>) => setLinhas(a => a.map(l => l.chave === chave ? { ...l, ...v } : l));
  const confirmar = async () => {
    if (!valido || ocupado || !api) return;
    const dados = [...agrupadas.values()], pedido = JSON.stringify([origem, dados, pagamentos]);
    if (tentativa.current?.pedido !== pedido) tentativa.current = { pedido, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    // leitura do saldo só para o aviso: se falhar, a compra segue e o aviso informa apenas o valor cobrado
    const quemPaga = [...new Set(pagamentos.map(p => p.pagador))];
    const saldos = () => Promise.all(quemPaga.map(async id => { try { return (await codex?.guardador?.(cid, id))?.coins as Saldo | undefined; } catch { return undefined; } }));
    try {
      const antes = await saldos();
      await api.entregar(cid, origem, dados, tentativa.current.id, pagamentos);
      const depois = await saldos();
      if (quemPaga.length) avisarSucesso(quemPaga.map((id, i) => textoDoPagamento(pessoas.find(p => p.id === id)?.nome ?? "Pagador",
        pagamentos.filter(p => p.pagador === id).map(p => ({ u: p.moeda as Preco["u"], v: p.valor })), antes[i], depois[i])).join("\n"));
      aoEntregar();
    }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível entregar os produtos."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Compra coletiva" largura={1080} ocupado={ocupado} onFechar={aoFechar}
    acoes={<button type="button" className="btn-primary" disabled={!valido || ocupado || !api} onClick={() => void confirmar()}>{cobrar ? "Confirmar entrega e cobrança" : "Confirmar entrega sem cobrança"}</button>}>
    {erro && <p role="alert">{erro}</p>}
    {valorExcedido && <p role="status">Uma parcela excede o limite de pagamento por moeda.</p>}
    {excedeu && <p role="status">A quantidade selecionada supera o estoque.</p>}
    {agrupadas.size > 60 && <p role="status">O pedido aceita até 60 combinações de item e destinatário.</p>}
    {moedaInvalida && <p role="status">Um preço usa uma denominação desabilitada na campanha.</p>}
    <div className="mov-comercial">
    <fieldset className="mov-mercadorias" disabled={ocupado}>
      <legend>Produtos, serviços e destinatários</legend>
      {catalogo.length + servicos.length > 0 && <label>Adicionar mercadoria ou serviço<select value="" disabled={linhas.length >= 60} onChange={e => {
        const [tipo, id] = JSON.parse(e.target.value) as [string, string];
        const s = tipo === "servico" ? servicos.find(x => x.id === id) : undefined;
        const item = s ? linhaServico(s) : catalogo.find(x => x.item === id);
        if (!item) return;
        const chave = proxima.current++;
        setLinhas(a => [...a, { ...item, chave, quantidade: 1, destino: destinoInicial }]);
      }}><option value="" disabled>Escolher</option>
        {catalogo.length > 0 && <optgroup label="Mercadorias">{catalogo.map(i => <option key={i.item} value={JSON.stringify(["produto", i.item])}>{i.nome}</option>)}</optgroup>}
        {servicos.length > 0 && <optgroup label="Serviços">{servicos.map(s => <option key={s.id} value={JSON.stringify(["servico", s.id])}>{s.name}</option>)}</optgroup>}
      </select></label>}
      {linhas.map(l => <fieldset key={l.chave}>
        <legend>{l.nome}</legend>
        {l.itemId && <span className="mov-img"><ImagemDoExemplar itemId={l.itemId} baseItemId={l.baseItemId} imageId={l.imageId}/></span>}
        <label>Quantidade<input type="number" min={1} max={Math.min(9999, l.disponivel)} value={l.quantidade} onChange={e => alterar(l.chave, { quantidade: Math.max(1, Math.min(9999, Math.floor(Number(e.target.value) || 1))) })}/></label>
        <label>Destinatário<select value={l.destino} onChange={e => alterar(l.chave, { destino: e.target.value })}>
          <option value="">Escolher</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select></label>
        {l.itemId && ehAlimentoComercial(l.itemId) && <label>Consumo<select value={l.tipo ?? "produto"} onChange={e => alterar(l.chave, { tipo: e.target.value === "consumo" ? "consumo" : "produto" })}>
          <option value="produto">Levar</option><option value="consumo">Consumir no local</option>
        </select></label>}
        {l.tipo && l.tipo !== "produto" && servicos.some(s => s.id === l.item && alimentoDoServico(s)) &&
          <label>Consumo<select value={l.tipo} onChange={e => alterar(l.chave, { tipo: e.target.value === "levar" ? "levar" : "servico" })}>
            <option value="servico">Consumir no local</option><option value="levar">Levar</option>
          </select></label>}
        <label>Preço unitário<input type="number" min={0} max={999999999}
          value={l.preco?.v ?? 0} onChange={e => alterar(l.chave, { preco: { u: l.preco?.u ?? ativas[0] ?? "gp", v: Math.max(0, Math.min(999999999, Math.trunc(Number(e.target.value) || 0))) } })}/></label>
        <SeletorDeMoeda rotulo={`Moeda de ${l.nome}`} valor={l.preco?.u ?? ativas[0] ?? "gp"} onChange={u => alterar(l.chave, { preco: { v: l.preco?.v ?? 0, u } })}/>
        <span>Subtotal: {textoDoTotal(totalPorMoeda([l]))}</span>
        <button type="button" className="btn-link" disabled={linhas.length >= 60} onClick={() => {
          const chave = proxima.current++;
          setLinhas(a => [...a, { ...l, chave, quantidade: 1, destino: "" }]);
        }}>Adicionar outro destinatário</button>
        <button type="button" className="btn-link" onClick={() => setLinhas(a => a.filter(x => x.chave !== l.chave))}>Remover linha</button>
      </fieldset>)}
    </fieldset>
    <div className="mov-rodape">
    <label>Desconto (%)<input disabled={ocupado} type="number" min={0} max={100} value={desconto} onChange={e => setDesconto(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}/></label>
    <p>Subtotal: {textoDoTotal(totais)}. Total com desconto: {textoDoTotal(ajustados)}.</p>
    <fieldset disabled={ocupado}><legend>Pagamento</legend>
      <label><input type="checkbox" checked={cobrar} onChange={e => setCobrar(e.target.checked)}/> Cobrar moedas automaticamente</label>
      {cobrar && <>
      <label>Modalidade de pagamento<select value={modalidade} onChange={e => {
        const nova = e.target.value as typeof modalidade;
        if (nova === "personalizada" && modalidade === "igual") {
          setValores(Object.fromEntries(parcelas.map(p => [p.pagador, Object.fromEntries(p.moedas.map(m => [m.u, m.v]))])));
        }
        setModalidade(nova);
      }}>
        <option value="individual">Cada um paga pelo que recebe</option>
        <option value="igual">Igualitária</option><option value="personalizada">Personalizada</option>
      </select></label>
      {modalidade !== "individual" && <>
      {pessoas.length > 1 && <button type="button" onClick={() => setPagadores(pagadores.length === pessoas.length ? [] : pessoas.map(p => p.id))}>
        {pagadores.length === pessoas.length ? "Desmarcar todos" : "Selecionar todos os aventureiros"}
      </button>}
      {pessoas.map(p => <label key={p.id}><input type="checkbox" checked={pagadores.includes(p.id)} onChange={e => setPagadores(a => e.target.checked ? [...a, p.id] : a.filter(id => id !== p.id))}/>{p.nome}</label>)}
      </>}
      {parcelas.map(p => <div key={p.pagador}>
        <p>{pessoas.find(x => x.id === p.pagador)?.nome}: {textoDoTotal(p.moedas)}</p>
        {modalidade === "personalizada" && p.moedas.map(m => <label key={m.u}>{textoDoTotal([{u:m.u,v:1}])}
          <input type="number" min={0} max={999999999} value={m.v} onChange={e => {
            const v = Math.max(0, Math.min(999999999, Math.trunc(Number(e.target.value) || 0)));
            setValores(a => ({ ...a, [p.pagador]: { ...a[p.pagador], [m.u]: v } }));
          }}/>
        </label>)}
      </div>)}
      {idsPagadores.length > 0 && !somaConfere && <p role="status">A soma das parcelas precisa corresponder ao total por moeda.</p>}
      </>}
    </fieldset>
    </div>
    </div>
  </Modal>;
}
