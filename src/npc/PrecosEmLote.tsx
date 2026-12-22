// Preços das ofertas: um clique no valor ajusta um item; a seleção ajusta vários de uma vez. Grava pela mesma operação de ofertas.
import { useState } from "react";
import { Aviso } from "../Diario";
import type { EdicaoDeOferta, OfertaDoInventario } from "../compendio/conhecimento";
import { SeletorDeMoeda } from "../itens/Movimentacao";
import { Modal } from "../ui/Modal";
import { precoDoCatalogo, type Preco } from "./Comercio";

export type OfertaComOrigem = OfertaDoInventario & { origem: string };
export type AjusteDePreco =
  | { tipo: "valor"; valor: number; moeda: Preco["u"] }
  | { tipo: "percentual"; percentual: number }
  | { tipo: "catalogo" } | { tipo: "negociar" } | { tipo: "retirar" };

const TETO = 999999999;
/** O que gravar em cada oferta. Percentual sobre quem não tem preço, e catálogo sem referência, não mudam nada. */
export function ajustarPrecos(ofertas: readonly OfertaComOrigem[], a: AjusteDePreco): EdicaoDeOferta[] {
  return ofertas.flatMap((o): EdicaoDeOferta[] => {
    const base = { origem: o.origem, exemplar: o.exemplar.id, disponivel: true };
    if (a.tipo === "retirar") return [{ ...base, disponivel: false, valor: o.valor, moeda: o.moeda }];
    if (a.tipo === "negociar") return [{ ...base, valor: null, moeda: null }];
    if (a.tipo === "valor") return [{ ...base, valor: a.valor, moeda: a.moeda }];
    if (a.tipo === "catalogo") { const p = precoDoCatalogo(o.exemplar.itemId); return p ? [{ ...base, valor: p.v, moeda: p.u }] : []; }
    return o.valor === null || o.moeda === null ? [] : [{ ...base, valor: Math.min(TETO, Math.max(0, Math.round(o.valor * (1 + a.percentual / 100)))), moeda: o.moeda }];
  });
}

export function JanelaDePrecos({ titulo, ofertas, ocupado, erro, onSalvar, onFechar }: {
  titulo: string; ofertas: OfertaComOrigem[]; ocupado: boolean; erro: string; onSalvar: (linhas: EdicaoDeOferta[]) => void; onFechar: () => void;
}) {
  const uma = ofertas.length === 1 ? ofertas[0] : undefined;
  const [tipo, setTipo] = useState<AjusteDePreco["tipo"]>("valor");
  const [valor, setValor] = useState(uma?.valor != null ? String(uma.valor) : ""), [moeda, setMoeda] = useState<Preco["u"]>(uma?.moeda ?? "gp");
  const [percentual, setPercentual] = useState("");
  const n = Number(valor), p = Number(percentual);
  const ajuste: AjusteDePreco | null = tipo === "valor" ? (valor.trim() && Number.isInteger(n) && n >= 0 && n <= TETO ? { tipo, valor: n, moeda } : null)
    : tipo === "percentual" ? (percentual.trim() && Number.isFinite(p) && p >= -100 && p <= 1000 ? { tipo, percentual: p } : null) : { tipo };
  const linhas = ajuste ? ajustarPrecos(ofertas, ajuste) : [];
  const salvar = () => { if (linhas.length && !ocupado) onSalvar(linhas); };
  return <Modal titulo={titulo} onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={ocupado || !linhas.length} onClick={salvar}>Aplicar</button></>}>
    <form onSubmit={e => { e.preventDefault(); salvar(); }} className="ficha-pilha">
      <p className="muted">Vale só para este comércio; o preço do catálogo não muda.</p>
      <label>Ajuste<select value={tipo} onChange={e => setTipo(e.target.value as AjusteDePreco["tipo"])}>
        <option value="valor">Preço unitário</option><option value="percentual">Aumentar ou reduzir em %</option>
        <option value="catalogo">Preço do catálogo</option><option value="negociar">A negociar</option><option value="retirar">Retirar da venda</option></select></label>
      {tipo === "valor" && <div className="row"><label>Preço<input inputMode="numeric" value={valor} onChange={e => setValor(e.target.value)}/></label><SeletorDeMoeda valor={moeda} rotulo="Moeda" onChange={setMoeda}/></div>}
      {tipo === "percentual" && <label>Percentual (use -10 para reduzir)<input inputMode="numeric" value={percentual} onChange={e => setPercentual(e.target.value)}/></label>}
      {ofertas.length > 1 && <p className="muted">{linhas.length} de {ofertas.length} ofertas serão alteradas.</p>}
      {erro && <Aviso erro t={erro}/>}
    </form>
  </Modal>;
}
