import { useEffect, useRef, useState } from "react";
import { useCodexApi } from "../compendio/conhecimento";
import { useDenominacoesDaCampanha } from "../RegistrosContext";
import { Modal } from "../ui/Modal";
import { textoDoTotal, totalPorMoeda } from "../itens/Movimentacao";
import { alimentoDoServico, ehAlimentoComercial, type Servico } from "./modelosComerciais";
import type { Preco } from "./Comercio";

type Linha = { item: string; nome: string; disponivel: number; preco?: Preco; itemId?: string; tipo?: "produto" | "consumo" | "servico" | "levar" };
type Destino = { id: string; nome: string };
type Origem = { comercio?: string; storage?: string; version: number };
type Entrega = Linha & { destino: string; quantidade: number; chave: number };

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

export function EntregaComercial({ cid, origem, itens, servicos = [], pessoas, aoFechar, aoEntregar }: {
  cid: string; origem: Origem; itens: Linha[]; servicos?: Servico[]; pessoas: Destino[];
  aoFechar: () => void; aoEntregar: () => void;
}) {
  const api = useCodexApi()?.entregaComercial;
  const { ativas } = useDenominacoesDaCampanha();
  const [linhas, setLinhas] = useState<Entrega[]>(() => itens.map((i, chave) => ({ ...i, destino: pessoas.length === 1 ? pessoas[0].id : "", quantidade: 1, chave })));
  const [novoServico, setNovoServico] = useState("");
  const [pagadores, setPagadores] = useState<string[]>([]), [desconto, setDesconto] = useState(0), [cobrar, setCobrar] = useState(false);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const tentativa = useRef<{ pedido: string; id: string }>();
  const proxima = useRef(itens.length);
  const totais = totalPorMoeda(linhas);
  const ajustados = totais.map(p => ({ ...p, v: Math.round(p.v * (100 - desconto) / 100) }));
  const quantidades = new Map<string, number>();
  const agrupadas = new Map<string, Pick<Linha, "item" | "tipo"> & { destino: string; quantidade: number }>();
  for (const l of linhas) {
    quantidades.set(l.item, (quantidades.get(l.item) ?? 0) + l.quantidade);
    const chave = JSON.stringify([l.item, l.destino, l.tipo]);
    agrupadas.set(chave, { item: l.item, tipo: l.tipo, destino: l.destino, quantidade: (agrupadas.get(chave)?.quantidade ?? 0) + l.quantidade });
  }
  const parcelas = pagadores.map((pagador, i) => ({ pagador, moedas: ajustados.map(p => ({ ...p, v: Math.floor(p.v / pagadores.length) + (i < p.v % pagadores.length ? 1 : 0) })) }));
  const pagamentos = cobrar ? parcelas.flatMap(p => p.moedas.flatMap(m => m.v > 0 ? [{ pagador: p.pagador, valor: m.v, moeda: m.u }] : [])) : [];
  const excedeu = linhas.some(l => (quantidades.get(l.item) ?? 0) > l.disponivel);
  const moedaInvalida = linhas.some(l => l.preco && !ativas.includes(l.preco.u));
  const valido = !excedeu && !moedaInvalida && (!cobrar || (pagadores.length > 0 && pagamentos.length <= 60)) && linhas.length > 0 && agrupadas.size <= 60 && linhas.every(l =>
    pessoas.some(p => p.id === l.destino) && l.quantidade >= 1 && (quantidades.get(l.item) ?? 0) <= l.disponivel
    && (!l.preco || ativas.includes(l.preco.u)));
  const alterar = (chave: number, v: Partial<Entrega>) => setLinhas(a => a.map(l => l.chave === chave ? { ...l, ...v } : l));
  const confirmar = async () => {
    if (!valido || ocupado || !api) return;
    const dados = [...agrupadas.values()], pedido = JSON.stringify([origem, dados, pagamentos]);
    if (tentativa.current?.pedido !== pedido) tentativa.current = { pedido, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try { await api.entregar(cid, origem, dados, tentativa.current.id, pagamentos); aoEntregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível entregar os produtos."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Entrega coletiva" ocupado={ocupado} onFechar={aoFechar}
    acoes={<button type="button" className="btn-primary" disabled={!valido || ocupado || !api} onClick={() => void confirmar()}>{cobrar ? "Confirmar entrega e cobrança" : "Confirmar entrega sem cobrança"}</button>}>
    {erro && <p role="alert">{erro}</p>}
    {excedeu && <p role="status">A quantidade selecionada supera o estoque.</p>}
    {agrupadas.size > 60 && <p role="status">O pedido aceita até 60 combinações de item e destinatário.</p>}
    {moedaInvalida && <p role="status">Um preço usa uma denominação desabilitada na campanha.</p>}
    <fieldset disabled={ocupado}>
      <legend>Produtos, serviços e destinatários</legend>
      {servicos.length > 0 && <label>Adicionar serviço<select value={novoServico} onChange={e => {
        const id = e.target.value, s = servicos.find(x => x.id === id);
        setNovoServico("");
        if (!s || linhas.length >= 60) return;
        const chave = proxima.current++;
        setLinhas(a => [...a, { item: s.id, nome: s.name, tipo: "servico", preco: s.price, disponivel: Infinity, chave, quantidade: 1, destino: "" }]);
      }}><option value="">Escolher</option>{servicos.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {linhas.map(l => <fieldset key={l.chave}>
        <legend>{l.nome}</legend>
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
        {l.preco && <span>Preço unitário: {textoDoTotal([l.preco])}</span>}
        <button type="button" className="btn-link" disabled={linhas.length >= 60} onClick={() => {
          const chave = proxima.current++;
          setLinhas(a => [...a, { ...l, chave, quantidade: 1, destino: "" }]);
        }}>Adicionar outro destinatário</button>
        <button type="button" className="btn-link" onClick={() => setLinhas(a => a.filter(x => x.chave !== l.chave))}>Remover linha</button>
      </fieldset>)}
    </fieldset>
    <label>Desconto (%)<input disabled={ocupado} type="number" min={0} max={100} value={desconto} onChange={e => setDesconto(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}/></label>
    <p>Subtotal: {textoDoTotal(totais)}. Total com desconto: {textoDoTotal(ajustados)}.</p>
    <fieldset disabled={ocupado}><legend>Dividir o pagamento para conferência</legend>
      {pessoas.map(p => <label key={p.id}><input type="checkbox" checked={pagadores.includes(p.id)} onChange={e => setPagadores(a => e.target.checked ? [...a, p.id] : a.filter(id => id !== p.id))}/>{p.nome}</label>)}
      {parcelas.map(p => <p key={p.pagador}>{pessoas.find(x => x.id === p.pagador)?.nome}: {textoDoTotal(p.moedas)}</p>)}
      <label><input type="checkbox" checked={cobrar} onChange={e => setCobrar(e.target.checked)}/> Cobrar moedas automaticamente</label>
    </fieldset>
  </Modal>;
}
