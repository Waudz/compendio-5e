import {useDenominacoesDaCampanha} from '../RegistrosContext';
/** Infraestrutura visual única das movimentações de itens do mestre: venda, compra, transferência, coleta e distribuição de loot.
 *  Aqui ficam as peças (passo numérico, preço, linha, totais, seleção) e a janela de venda/compra/transferência; a distribuição de loot
 *  (`Distribuicao.tsx`) usa as mesmas peças. As operações em si são do servidor (0033 e 0041): a janela só monta o pedido. */
import { Minus, Plus, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Aviso } from "../Diario";
import { MOEDAS, type ChaveMoeda } from "../moedas/moedas";
import type { Preco } from "../npc/Comercio";
import { Modal } from "../ui/Modal";
import "./movimentacao.css";

export type LinhaMov = {
  chave: string; nome: string; imagem: ReactNode;
  /** Quanto há na origem: o teto da quantidade. */ disponivel: number;
  quantidade: number; /** Preço unitário negociado (só venda e compra); não altera o preço cadastrado. */ preco?: Preco;
};
export const PRECO_MAXIMO = 999_999_999;
const SIGLA = Object.fromEntries(MOEDAS.map(m => [m.chave, m.sigla])) as Record<ChaveMoeda, string>;
export const textoDoValor = (p: Preco) => `${p.v.toLocaleString("pt-BR")} ${SIGLA[p.u]}`;
/** Soma por denominação, sem conversão: 68 PO 5 PP 1 PC. A ordem é da maior moeda para a menor. */
export function totalPorMoeda(linhas: readonly { quantidade: number; preco?: Preco }[]): Preco[] {
  const soma = new Map<ChaveMoeda, number>();
  for (const l of linhas) if (l.preco && l.preco.v > 0) soma.set(l.preco.u, (soma.get(l.preco.u) ?? 0) + l.preco.v * l.quantidade);
  return [...MOEDAS].reverse().flatMap(m => (soma.get(m.chave) ? [{ v: soma.get(m.chave)!, u: m.chave }] : []));
}
export const textoDoTotal = (t: readonly Preco[]) => (t.length ? t.map(textoDoValor).join(" ") : "0 PO");

/** Menos, número editável e mais. Digitar fora dos limites é corrigido na hora; o campo nunca fica inválido. */
export function Passo({ valor, min, max, onChange, rotulo, filho }: { valor: number; min: number; max: number; onChange: (n: number) => void; rotulo: string; /** Controle extra entre o número e o botão de mais (a moeda). */ filho?: ReactNode }) {
  const [texto, setTexto] = useState<string | null>(null);
  const limitar = (n: number) => Math.min(max, Math.max(min, Math.trunc(n)));
  const passo = (d: number) => { setTexto(null); onChange(limitar(valor + d)); };
  return <span className="mov-passo">
    <button type="button" className="mov-mini" aria-label={`Diminuir: ${rotulo}`} disabled={valor <= min} onClick={() => passo(-1)}><Minus size={13} aria-hidden="true"/></button>
    <input type="number" inputMode="numeric" min={min} max={max} aria-label={rotulo} value={texto ?? String(valor)}
      onChange={e => {
        const bruto = e.target.value, n = Number(bruto);
        if (bruto === "" || !Number.isFinite(n)) { setTexto(bruto); return; }
        const c = limitar(n); setTexto(c !== n ? String(c) : bruto); onChange(c);
      }}
      onBlur={() => setTexto(null)}/>
    {filho}
    <button type="button" className="mov-mini" aria-label={`Aumentar: ${rotulo}`} disabled={valor >= max} onClick={() => passo(1)}><Plus size={13} aria-hidden="true"/></button>
  </span>;
}

export function SeletorDeMoeda({ valor, onChange, rotulo }: { valor: ChaveMoeda; onChange: (m: ChaveMoeda) => void; rotulo: string }) {
  const {lista}=useDenominacoesDaCampanha();
  return <select className="mov-moeda" aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value as ChaveMoeda)}>{!lista.some(m=>m.chave===valor)&&<option value={valor} disabled>Moeda desabilitada — escolha outra</option>}{lista.map(m => <option key={m.chave} value={m.chave}>{m.sigla}</option>)}</select>;
}

/** Uma linha por item no desktop (imagem e nome, quantidade, preço, subtotal, remover); duas ou mais no celular. */
export function TabelaDeMovimentacao({ linhas, comPreco, onMudar, onRemover, vocabulo = "mercadoria" }: {
  linhas: LinhaMov[]; comPreco: boolean; onMudar: (chave: string, parte: Partial<LinhaMov>) => void; onRemover: (chave: string) => void; vocabulo?: string;
}) {
  return <div className={"mov-tabela" + (comPreco ? " com-preco" : "")} role="table" aria-label="Itens da operação">
    <div className="mov-cabeca" role="row"><span role="columnheader">{vocabulo === "mercadoria" ? "Mercadoria" : "Item"}</span><span role="columnheader" className="mov-centro">Quantidade</span>{comPreco && <><span role="columnheader" className="mov-centro">Preço unit.</span><span role="columnheader" className="mov-direita">Subtotal</span></>}<span role="columnheader" className="sr-only">Remover</span></div>
    <div className="mov-corpo">{linhas.map(l => {
      const sub = l.preco ? { v: l.preco.v * l.quantidade, u: l.preco.u } : null;
      return <div key={l.chave} className="mov-linha" role="row">
        <span className="mov-nome" role="cell">{l.imagem}<span><strong title={l.nome}>{l.nome}</strong><small>{Number.isFinite(l.disponivel)?l.disponivel:"∞"} {l.disponivel === 1 ? "disponível" : "disponíveis"}</small></span></span>
        <span className="mov-celula mov-qtd" role="cell"><small className="mov-rot" aria-hidden="true">Quantidade</small><Passo valor={l.quantidade} min={1} max={Math.min(9999,l.disponivel)} rotulo={`Quantidade de ${l.nome}`} onChange={n => onMudar(l.chave, { quantidade: n })}/></span>
        {comPreco && l.preco && <>
          <span className="mov-celula mov-prc" role="cell"><small className="mov-rot" aria-hidden="true">Preço unit.</small><Passo valor={l.preco.v} min={0} max={PRECO_MAXIMO} rotulo={`Preço unitário de ${l.nome}`} onChange={v => onMudar(l.chave, { preco: { ...l.preco!, v } })}
            filho={<SeletorDeMoeda valor={l.preco.u} rotulo={`Moeda de ${l.nome}`} onChange={u => onMudar(l.chave, { preco: { ...l.preco!, u } })}/>}/></span>
          <span className="mov-subtotal mov-direita" role="cell" aria-label={`Subtotal de ${l.nome}`}>{sub && sub.v > 0 ? textoDoValor(sub) : "Grátis"}</span>
        </>}
        <span className="mov-remover" role="cell"><button type="button" className="mov-x" aria-label={`Retirar ${l.nome} da operação`} title="Retirar da operação" onClick={() => onRemover(l.chave)}><X size={15} aria-hidden="true"/></button></span>
      </div>;
    })}</div>
  </div>;
}

export type ModoMov = "venda" | "compra" | "transferencia";
const TEXTOS: Record<ModoMov, { titulo: string; unidade: string; total: string; confirmar: string; ocupado: string; pagar?: string; ajuda?: [string, string] }> = {
  venda: { titulo: "Vender itens", unidade: "mercadoria", total: "Total da venda", confirmar: "Confirmar venda", ocupado: "Vendendo…", pagar: "Descontar moedas automaticamente", ajuda: ["Transferir somente os itens.", "Transferir itens e movimentar moedas automaticamente."] },
  compra: { titulo: "Comprar itens", unidade: "item", total: "Total da compra", confirmar: "Confirmar compra", ocupado: "Comprando…", pagar: "Pagar automaticamente", ajuda: ["Transferir somente os itens.", "Transferir itens e movimentar moedas automaticamente."] },
  transferencia: { titulo: "Transferir itens", unidade: "item", total: "Total da transferência", confirmar: "Confirmar transferência", ocupado: "Transferindo…" },
};
export type PedidoMov = { contraparte: string; pagar: boolean; linhas: { chave: string; quantidade: number; preco: Preco | null }[] };

/** Venda, compra e transferência: a mesma janela, com as colunas de preço só onde há dinheiro. A origem é a do contexto (o comércio ou
 *  recipiente aberto, o inventário); o mestre escolhe só o outro lado. Uma única confirmação, uma única operação no servidor. */
export function JanelaMovimentacao({ modo, origem, contrapartes, contraparteInicial, travada, rotuloContraparte, linhas: iniciais, emLote, onConfirmar, onFechar, sentidoRotulo, semPagamento = false }: {
  modo: ModoMov; /** Nome do comércio, recipiente ou inventário de origem. */ origem: string;
  contrapartes: { id: string; nome: string }[]; contraparteInicial?: string; /** O outro lado já foi escolhido numa etapa anterior. */ travada?: boolean; rotuloContraparte: string; linhas: LinhaMov[];
  /** Falso (banco sem a 0041): só uma linha por operação. */ emLote: boolean;
  onConfirmar: (pedido: PedidoMov, operacao: string) => Promise<void>; onFechar: () => void; sentidoRotulo?: string; semPagamento?: boolean;
}) {
  const {ativas,pronto}=useDenominacoesDaCampanha();
  const t = TEXTOS[modo], comPreco = modo !== "transferencia";
  const [linhas, setLinhas] = useState(iniciais), [contraparte, setContraparte] = useState(contraparteInicial ?? ""), [pagar, setPagar] = useState(comPreco && !semPagamento), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  // a mesma operação é repetida enquanto o pedido for o mesmo: se a resposta se perder, nada é movido duas vezes
  const operacao = useRef({ pedido: "", id: "" });
  const mudar = (chave: string, parte: Partial<LinhaMov>) => setLinhas(ls => ls.map(l => (l.chave === chave ? { ...l, ...parte } : l)));
  const unidades = linhas.reduce((n, l) => n + l.quantidade, 0), total = totalPorMoeda(linhas);
  const unico = emLote || linhas.length <= 1;
  const ok = pronto&&linhas.every(l=>!comPreco||!l.preco||ativas.includes(l.preco.u))&&linhas.length > 0 && !!contraparte && unico && linhas.every(l => Number.isInteger(l.quantidade) && l.quantidade >= 1 && l.quantidade <= Math.min(9999,l.disponivel) && (Number.isFinite(l.disponivel)||!!l.preco&&l.preco.v>0) && (!comPreco || (l.preco && l.preco.v >= 0)));
  const confirmar = async () => {
    const pedido: PedidoMov = { contraparte, pagar: comPreco && !semPagamento && pagar, linhas: linhas.map(l => ({ chave: l.chave, quantidade: l.quantidade, preco: comPreco && l.preco ? l.preco : null })) };
    const assinatura = JSON.stringify(pedido);
    if (operacao.current.pedido !== assinatura) operacao.current = { pedido: assinatura, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try { await onConfirmar(pedido, operacao.current.id); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível concluir. Nada foi alterado."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo={t.titulo} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={comPreco ? 1100 : 620}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void confirmar()}>{ocupado ? t.ocupado : t.confirmar}</button></>}>
    <div className={"mov-janela" + (comPreco ? " mov-comercial" : "")}>
      <p className="mov-sub">{sentidoRotulo ?? origem} · {linhas.length} {linhas.length === 1 ? t.unidade : t.unidade + "s"} {linhas.length === 1 ? "selecionada" : "selecionadas"}</p>
      <div className="mov-mercadorias"><label className="mov-campo">{rotuloContraparte}
        <select value={contraparte} disabled={travada} onChange={e => setContraparte(e.target.value)}><option value="">Escolher…</option>{contrapartes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      {linhas.length === 0 ? <p className="muted" role="status">Nenhum item na operação.</p>
        : <TabelaDeMovimentacao linhas={linhas} comPreco={comPreco} vocabulo={t.unidade} onMudar={mudar} onRemover={c => setLinhas(ls => ls.filter(l => l.chave !== c))}/>}
      </div><div className="mov-rodape">
        <div className="mov-resumo"><div><strong>{t.total}</strong><small>{unidades} {unidades === 1 ? "unidade" : "unidades"}</small></div>
          {comPreco && <span className="mov-total" aria-label={t.total}>{textoDoTotal(total)}</span>}</div>
        {comPreco && !semPagamento && <><label className="mov-pagar"><input type="checkbox" checked={pagar} disabled={ocupado} onChange={e=>setPagar(e.target.checked)}/> Descontar moedas automaticamente</label><p className="mov-ajuda">{pagar ? "O pagamento será descontado automaticamente na confirmação." : "Pagamento manual: as moedas não serão movimentadas pelo sistema."}</p></>}
        {!unico && <p className="mov-ajuda" role="status">Mover vários itens de uma vez exige a atualização 0041 do banco. Retire as outras linhas e repita para cada item.</p>}
        {erro && <Aviso erro t={erro}/>}
      </div>
    </div>
  </Modal>;
}
