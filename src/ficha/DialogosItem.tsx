// Ações de um item do inventário: detalhes, usar (consumir), transferir, alterar quantidade e excluir. Cada uma numa janela curta;
// consumo e transferência são operações atômicas (o resultado vem do servidor), sem criar itens nem repetir o efeito.
import { RodapeFormulario } from "../ui/RodapeFormulario";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import { presentation } from "../rules/public-identity";
import { useEffect, useState } from "react";
import { srdItem, rotuloRecarga } from "../catalogue/srd-2014-items";
import { nomeIdentificado } from "../itens/identificacao";
import { useCampaigns } from "../CampaignsContext";
import { useConhecimento } from "../compendio/conhecimento";
import { nomeIndisponivel } from "../catalogue/campanha";
import { cartaoPublico, ehGuiado } from "../fichas";
import { useRegistros } from "../RegistrosContext";
import type { InventoryEntry } from "../rules/character-domain";
import { Modal } from "../ui/Modal";
import { JanelaMovimentacao } from "../itens/Movimentacao";
import { AVISO_MONTARIA, ehMontaria } from "../itens/CabecalhoDoInventario";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { imagemDoItem } from "./imagensCatalogo";
import { kg } from "../itens/exemplar";
import { avisarSucesso } from "../ui/aviso";
import { MOEDAS, type Carteira, type ChaveMoeda } from "../moedas/moedas";

export const nomeDaInstancia = (i: InventoryEntry) => (typeof i.customName === "string" && i.customName ? i.customName : nomeIdentificado(i.itemId, i.baseItemId) ?? nomeIndisponivel(i.itemId));
export { kg };

/** Itens mundanos que se gastam ao usar (sem efeito automatizado no catálogo). */
const GASTAVEIS = new Set(["rations-1-day", "torch", "candle", "oil-flask", "acid-vial", "alchemists-fire-flask", "antitoxin-vial", "holy-water-flask", "poison-basic-vial", "block-of-incense", "chalk-1-piece", "paper-one-sheet", "parchment-one-sheet", "soap", "perfume-vial", "sealing-wax"]);
export function podeUsar(itemId: string): boolean {
  const d = srdItem(itemId);
  return !!d && d.consumivel !== false && (d.categoria === "pocao" || d.categoria === "pergaminho" || !!d.cura || GASTAVEIS.has(itemId));
}
/** Menor e maior resultado de uma fórmula de cura como `2d4+2`, e o modificador fixo. */
export function faixaDaFormula(formula: string): { min: number; max: number; bonus: number } | null {
  const m = /^\s*(\d+)d(\d+)\s*(?:\+\s*(\d+))?\s*$/i.exec(formula);
  if (!m) return null;
  const [n, faces, bonus] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  return { min: n + bonus, max: n * faces + bonus, bonus };
}

type Comum = { item: InventoryEntry; onFechar: () => void };

/** Cabeçalho das janelas de item: imagem, nome e o que importa. */
function Resumo({ item, linhas }: { item: InventoryEntry; linhas: (string | null)[] }) {
  const url = imagemDoItem(item.itemId);
  return <div className="janela-item">{url && <img src={url} alt="" onError={e => { e.currentTarget.hidden = true; }}/>}<div><strong>{nomeDaInstancia(item)}</strong>{linhas.filter(Boolean).map(l => <p key={l}>{l}</p>)}</div></div>;
}
/** Escolha de uma pessoa entre opções, com as indisponíveis claramente desabilitadas. */
function Opcoes({ rotulo, nome, opcoes, valor, onEscolher }: { rotulo: string; nome: string; valor: string; onEscolher: (id: string) => void; opcoes: { id: string; rotulo: string; desabilitada?: boolean }[] }) {
  return <fieldset className="janela-opcoes"><legend>{rotulo}</legend>
    {opcoes.map(o => <label key={o.id} className={o.desabilitada ? "indisponivel" : ""}><input type="radio" name={nome} value={o.id} checked={valor === o.id} disabled={o.desabilitada} onChange={() => onEscolher(o.id)}/> {o.rotulo}</label>)}
  </fieldset>;
}

export function UsarItem({ item, vida, maximo, nomeProprio, campaignId, personagemId, onFechar, onUsar, onUsarEm }: Comum & { vida: number; maximo: number; nomeProprio: string; campaignId?: string; personagemId?: string; onUsar: (cura: number) => Promise<string | null>; /** Curar outro personagem. */ onUsarEm?: (cura: number, alvo: string) => Promise<string | null> }) {
  const d = srdItem(item.itemId), nome = nomeDaInstancia(item);
  const faixa = d?.cura ? faixaDaFormula(d.cura) : null;
  const { lista } = useDestinos(faixa ? campaignId : undefined, personagemId);
  const [alvo, setAlvo] = useState("proprio"), [rolagem, setRolagem] = useState(""), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState<string | null>(null);
  // o jogador informa só a soma dos dados; o modificador fixo é somado aqui
  const bonus = faixa?.bonus ?? 0, dados = Number(rolagem);
  const valido = !faixa || (rolagem.trim() !== "" && Number.isInteger(dados) && dados >= faixa.min - bonus && dados <= faixa.max - bonus);
  const total = faixa && valido ? dados + bonus : 0;
  const outros = lista ?? [], outro = outros.find(p => p.id === alvo);
  // em si mesmo, a cura aplicada para no PV máximo (a mesma regra do servidor); o PV de outro personagem não é mostrado
  const aplicada = faixa && valido ? Math.max(0, Math.min(maximo - vida, total)) : 0;
  const confirmar = async () => {
    if (!valido || ocupado) return;
    setOcupado(true); setErro(null);
    const r = outro && onUsarEm ? await onUsarEm(total, outro.id) : await onUsar(total);
    setOcupado(false);
    if (r) setErro(r); else { if (outro) avisarSucesso(`${outro.nome} recebeu a cura.`); onFechar(); }
  };
  const quem = outro?.nome ?? nomeProprio;
  return <Modal titulo={`Usar ${nome}`} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd">
    <Resumo item={item} linhas={[d?.cura ? `${d.cura} PV` : null, `${item.quantity} disponíve${item.quantity > 1 ? "is" : "l"}`]}/>
    {faixa ? <form onSubmit={e => { e.preventDefault(); void confirmar(); }}>
      <Opcoes rotulo="Utilizar em" nome="alvo-da-cura" valor={outro?.id ?? "proprio"} onEscolher={setAlvo} opcoes={[{ id: "proprio", rotulo: `${nomeProprio} (você)` }, ...outros.map(p => ({ id: p.id, rotulo: p.nome, desabilitada: !onUsarEm }))]}/>
      <label>{`Soma dos dados (${d!.cura}: de ${faixa.min - bonus} a ${faixa.max - bonus})`}<input type="number" inputMode="numeric" min={faixa.min - bonus} max={faixa.max - bonus} value={rolagem} onChange={e => setRolagem(e.target.value)}/></label>
      <dl className="ficha-dados" data-testid="previa-da-cura">
        <div className="ficha-par"><dt>Total</dt><dd>{valido ? (bonus ? `${dados} + ${bonus} = ${total}` : `${total}`) : "informe a soma dos dados"}</dd></div>
        {outro ? <div className="ficha-par"><dt>Cura</dt><dd>{valido ? `até ${total} PV, limitada ao máximo de ${outro.nome}` : "informe a soma dos dados"}</dd></div> : <>
          <div className="ficha-par"><dt>Cura aplicada</dt><dd>{valido ? `${aplicada} PV${aplicada < total ? ` (${total - aplicada} passam do máximo)` : ""}` : "informe a soma dos dados"}</dd></div>
          <div className="ficha-par"><dt>PV</dt><dd>{valido ? `${vida} → ${vida + aplicada} de ${maximo}` : `${vida} de ${maximo}`}</dd></div></>}
      </dl>
      <p>Uma unidade sai do seu inventário{!outro && valido && aplicada === 0 ? ", mesmo sem recuperar PV" : ""}.</p>
    </form> : <p>Este item não tem efeito automatizado no catálogo. Uma unidade sai do inventário; aplique o efeito na mesa.</p>}
    {erro && <p role="alert" className="notice err">{erro}</p>}
    <button type="button" className="btn-primary janela-principal" disabled={!valido || ocupado} onClick={() => void confirmar()}>{ocupado ? "Usando…" : !faixa ? "Confirmar consumo" : valido ? `Curar ${quem} em ${outro ? total : aplicada} PV` : `Curar ${quem}`}</button>
  </Modal>;
}

/** Cura pelas Mãos com a mesma escolha de destinatário das poções: pontos da reserva ou neutralizar veneno/doença (5 pontos). */
export function CuraPelasMaos({ reserva, vida, maximo, nomeProprio, campaignId, personagemId, onFechar, onProprio, onEmOutro }: {
  reserva: number; vida: number; maximo: number; nomeProprio: string; campaignId?: string; personagemId?: string; onFechar: () => void;
  onProprio: (pontos: number, modo: "curar" | "neutralizar") => Promise<string | null>; onEmOutro?: (pontos: number, alvo: string, modo: "curar" | "neutralizar") => Promise<string | null>;
}) {
  const { lista } = useDestinos(campaignId, personagemId);
  const [alvo, setAlvo] = useState("proprio"), [modo, setModo] = useState<"curar" | "neutralizar">("curar"), [valor, setValor] = useState(""), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState<string | null>(null);
  const outros = lista ?? [], outro = outros.find(p => p.id === alvo), pontos = modo === "neutralizar" ? 5 : Number(valor);
  const valido = Number.isInteger(pontos) && pontos >= 1 && pontos <= reserva;
  const aplicada = Math.max(0, Math.min(maximo - vida, pontos || 0)), quem = outro?.nome ?? nomeProprio;
  const confirmar = async () => {
    if (!valido || ocupado) return;
    setOcupado(true); setErro(null);
    const r = outro && onEmOutro ? await onEmOutro(pontos, outro.id, modo) : await onProprio(pontos, modo);
    setOcupado(false);
    if (r) setErro(r); else { if (outro) avisarSucesso(`Cura pelas Mãos em ${outro.nome}.`); onFechar(); }
  };
  return <Modal titulo="Cura pelas Mãos" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd">
    <p className="muted">Reserva: {reserva} pontos. Não afeta mortos-vivos nem constructos.</p>
    <form onSubmit={e => { e.preventDefault(); void confirmar(); }}>
      <Opcoes rotulo="Utilizar em" nome="alvo-das-maos" valor={outro?.id ?? "proprio"} onEscolher={setAlvo} opcoes={[{ id: "proprio", rotulo: `${nomeProprio} (você)` }, ...outros.map(p => ({ id: p.id, rotulo: p.nome, desabilitada: !onEmOutro }))]}/>
      <Opcoes rotulo="Efeito" nome="efeito-das-maos" valor={modo} onEscolher={m => setModo(m as "curar" | "neutralizar")} opcoes={[{ id: "curar", rotulo: "Curar pontos de vida" }, { id: "neutralizar", rotulo: "Neutralizar veneno ou curar doença (5 pontos)", desabilitada: reserva < 5 }]}/>
      {modo === "curar" && <label>Pontos da reserva<input type="number" inputMode="numeric" min={1} max={reserva} value={valor} onChange={e => setValor(e.target.value)}/></label>}
      {modo === "curar" && !outro && valido && <p data-testid="previa-das-maos">PV {vida} → {vida + aplicada} de {maximo}{aplicada < pontos ? ` (${pontos - aplicada} passam do máximo)` : ""}</p>}
    </form>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    <button type="button" className="btn-primary janela-principal" disabled={!valido || ocupado} onClick={() => void confirmar()}>{ocupado ? "Usando…" : modo === "neutralizar" ? `Neutralizar em ${quem}` : `Curar ${quem}`}</button>
  </Modal>;
}

/** Itens com cargas definidas e, sem definição, as varinhas, cajados e cetros do catálogo. */
export const temCargas = (itemId: string) => !!srdItem(itemId)?.cargas || /^(wand|staff|rod)-of-/.test(itemId);
/** O que foi gasto fica na ficha, por exemplar. Sem máximo definido no item, a janela só avisa. */
export function RecuperarCargas({ item, gasto, onGasto, onFechar }: Comum & { gasto: number; onGasto: (n: number) => void }) {
  const cargas = srdItem(item.itemId)?.cargas, [quantidade, setQuantidade] = useState("1");
  if (!cargas) return <Modal titulo="Recuperar cargas" onFechar={onFechar} sistema="sistema-dnd">
    <Resumo item={item} linhas={["Cargas ainda não registradas neste item"]}/>
    <p className="janela-pendente">O mestre pode definir o máximo de cargas em “Editar nesta campanha”.</p>
  </Modal>;
  const usadas = Math.min(gasto, cargas.maximo), n = Number(quantidade), valido = Number.isInteger(n) && n >= 1;
  return <Modal titulo="Cargas" onFechar={onFechar} sistema="sistema-dnd">
    <Resumo item={item} linhas={[`${cargas.maximo - usadas} de ${cargas.maximo} cargas`, `Recupera ${rotuloRecarga[cargas.recarga]}${cargas.recupera && cargas.recarga !== "nunca" ? `: ${cargas.recupera}` : ""}`]}/>
    <label>Quantidade<input type="number" inputMode="numeric" min={1} max={cargas.maximo} value={quantidade} onChange={e => setQuantidade(e.target.value)}/></label>
    <div className="row">
      <button type="button" className="btn-primary" disabled={!valido || usadas + n > cargas.maximo} onClick={() => onGasto(usadas + n)}>Gastar</button>
      <button type="button" className="btn-secondary" disabled={!valido || usadas === 0} onClick={() => onGasto(Math.max(0, usadas - n))}>Recuperar</button>
      <button type="button" className="btn-secondary" disabled={usadas === 0} onClick={() => onGasto(0)}>Recuperar todas</button>
    </div>
  </Modal>;
}

/** Sem `onTransferir` (banco sem a 0048) a janela só mostra o saldo: nada é alterado. */
export function TransferirMoedas({ carteira, ativas, campaignId, personagemId, onTransferir, onFechar }: { carteira: Carteira | undefined; ativas: readonly ChaveMoeda[]; campaignId?: string; personagemId?: string; onTransferir?: (destino: string, moeda: ChaveMoeda, quantidade: number) => Promise<string | null>; onFechar: () => void }) {
  const { lista } = useDestinos(campaignId, personagemId);
  const [moeda, setMoeda] = useState<ChaveMoeda>(ativas.includes("gp") ? "gp" : ativas[0]), [quantidade, setQuantidade] = useState("1"), [destino, setDestino] = useState("");
  const saldo = carteira?.[moeda] ?? 0;
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState<string | null>(null);
  const q = Number(quantidade), alvo = lista?.find(p => p.id === destino), valido = Number.isInteger(q) && q >= 1 && q <= saldo && !!alvo;
  const enviar = async () => {
    if (!onTransferir || !valido || ocupado) return;
    setOcupado(true); setErro(null);
    const r = await onTransferir(destino, moeda, q);
    setOcupado(false);
    if (r) setErro(r); else { avisarSucesso(`${alvo.nome} recebeu ${q} ${MOEDAS.find(m => m.chave === moeda)!.sigla}.`); onFechar(); }
  };
  return <Modal titulo="Transferir moedas" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd">
    {!onTransferir && <p className="janela-pendente">A transferência de moedas ainda não está disponível. Nada é alterado por esta janela.</p>}
    <label>Moeda<select value={moeda} onChange={e => setMoeda(e.target.value as ChaveMoeda)}>{MOEDAS.filter(m => ativas.includes(m.chave)).map(m => <option key={m.chave} value={m.chave}>{m.nome} ({m.sigla})</option>)}</select></label>
    <p>Saldo disponível: {saldo}</p>
    <label>Quantidade<span className="janela-linha"><input type="number" min={1} max={saldo} value={quantidade} onChange={e => setQuantidade(e.target.value)}/><button type="button" className="btn-secondary" onClick={() => setQuantidade(String(saldo))}>Todas</button></span></label>
    {lista && lista.length > 0 && <Opcoes rotulo="Destinatário" nome="destino-moedas" valor={destino} onEscolher={setDestino} opcoes={lista.map(p => ({ id: p.id, rotulo: p.nome }))}/>}
    {erro && <p role="alert" className="notice err">{erro}</p>}
    <button type="button" className="btn-primary janela-principal" disabled={!onTransferir || !valido || ocupado} onClick={() => void enviar()}>Transferir moedas</button>
  </Modal>;
}

/** Seletor de outro personagem da campanha (só a apresentação pública dos guiados: nada da ficha alheia). */
export function useDestinos(campaignId: string | undefined, personagemId: string | undefined) {
  const registros = useRegistros();
  const [lista, setLista] = useState<{ id: string; nome: string }[] | null>(null), [erro, setErro] = useState<string | null>(null);
  const { active } = useCampaigns(), conhecimento = useConhecimento();
  const npcs = active?.role === "mestre" && campaignId ? conhecimento.items.filter(e => e.category === "npc" && e.characterSheet && e.id !== personagemId).map(e => ({ id: e.id, nome: `${nomeDoRegistro(e)} (NPC)` })) : [];
  useEffect(() => {
    if (!registros || !campaignId) { setLista([]); return; }
    let vivo = true;
    void registros.list(campaignId, "character").then(r => {
      if (!vivo) return;
      if (!r.ok) { setErro(r.error); setLista([]); return; }
      setLista(r.data.filter(x => x.id !== personagemId && ehGuiado(x.meta)).map(x => { const c = cartaoPublico(x.meta); return { id: x.id, nome: c ? presentation(c).nome : x.title }; }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
    });
    return () => { vivo = false; };
  }, [registros, campaignId, personagemId]);
  return { lista: lista && [...lista, ...npcs], erro };
}

/** Transferência de um item do inventário: a mesma janela das demais movimentações (sem preço), com a operação própria do jogador (`transferir_item`). */
export function TransferirItem({ item, campaignId, personagemId, onFechar, onTransferir }: Comum & { campaignId?: string; personagemId?: string; onTransferir: (destino: string, quantidade: number) => Promise<string | null> }) {
  const nome = nomeDaInstancia(item), { lista, erro: erroLista } = useDestinos(campaignId, personagemId);
  if (ehMontaria(item)) return <Modal titulo="Transferir itens" onFechar={onFechar} sistema="sistema-dnd"><p>{AVISO_MONTARIA}</p></Modal>;
  if (lista === null || lista.length === 0) return <Modal titulo="Transferir itens" onFechar={onFechar} sistema="sistema-dnd">
    {lista === null ? <p role="status">Carregando personagens…</p> : <p>{erroLista ?? "Não há outro personagem desta campanha para receber o item."}</p>}
  </Modal>;
  return <JanelaMovimentacao modo="transferencia" origem="Inventário" sentidoRotulo="Seu inventário" rotuloContraparte="Destinatário" emLote={false}
    contrapartes={lista} onFechar={onFechar}
    linhas={[{ chave: item.id, nome, imagem: <ImagemDoExemplar itemId={item.itemId} baseItemId={item.baseItemId} imageId={item.imageId}/>, disponivel: item.quantity, quantidade: 1 }]}
    onConfirmar={async (pedido) => {
      const r = await onTransferir(pedido.contraparte, pedido.linhas[0].quantidade);
      if (r) throw new Error(r);
      avisarSucesso(`Transferido para ${lista.find(p => p.id === pedido.contraparte)?.nome ?? "o destinatário"}.`); onFechar();
    }}/>;
}

export function QuantidadeItem({ item, podeAumentar, onFechar, onDefinir }: Comum & { podeAumentar: boolean; onDefinir: (n: number) => void }) {
  const [texto, setTexto] = useState(String(item.quantity)), n = Number(texto);
  const maximo = podeAumentar ? 1_000_000 : item.quantity;
  const valida = Number.isInteger(n) && n >= 1 && n <= maximo;
  const aplicar = () => { if (valida) { if (n !== item.quantity) onDefinir(n); onFechar(); } };
  return <Modal titulo={`Quantidade de ${nomeDaInstancia(item)}`} onFechar={onFechar} sistema="sistema-dnd"
    acoes={<RodapeFormulario salvar="Salvar quantidade" podeSalvar={valida} onSalvar={aplicar} onCancelar={onFechar}/>}>
    <form onSubmit={e => { e.preventDefault(); aplicar(); }}><label>Quantidade<input type="number" inputMode="numeric" min={1} max={maximo} value={texto} onChange={e => setTexto(e.target.value)}/></label></form>
    {!podeAumentar && <p>Só o mestre entrega mais deste item; você pode reduzir.</p>}
  </Modal>;
}

export function ExcluirItem({ item, restrito, onFechar, onExcluir }: Comum & { restrito: boolean; onExcluir: () => void }) {
  return <Modal titulo={`Descartar ${nomeDaInstancia(item)}?`} onFechar={onFechar} sistema="sistema-dnd"
    acoes={<><button type="button" className="btn-secondary" data-foco onClick={onFechar}>Cancelar</button><button type="button" className="btn-secondary danger" onClick={() => { onExcluir(); onFechar(); }}>Descartar</button></>}>
    <p>{item.quantity > 1 ? `As ${item.quantity} unidades saem` : "O item sai"} do inventário. A movimentação fica no histórico.</p>
    {restrito && <p>Este item só pode ser entregue de novo pelo mestre.</p>}
  </Modal>;
}
