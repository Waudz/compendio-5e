/** Receitas de fabricação (0109), só do mestre. O mestre cadastra "estes ingredientes viram este produto"; ao fabricar para um personagem, o servidor
 *  gasta os ingredientes do inventário dele e entrega o produto numa só transação (nada muda se faltar algo). Jogadores nunca veem as receitas. */
import { Hammer, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { useEscopo } from "../CombateCompartilhado";
import { novoId } from "../combate";
import { avisarConhecimento, useCodexApi } from "../compendio/conhecimento";
import { useAlvosDeLoot } from "../compendio/lootDeDescobertas";
import { TESTES_DE_COLHEITA } from "../lootTabela";
import { useNuvem } from "../nuvem";
import { conferirIngredientes, montarReceita, podeFabricar, vezesPossiveis, MAX_INGREDIENTES, type ItemDaReceita, type Receita } from "../receitas";
import { avisarRegistros } from "../registrosStore";
import { useReceitas } from "../useReceitas";
import { Aviso } from "../Diario";
import { Campo } from "../ui/Campo";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { Modal } from "../ui/Modal";
import { RodapeFormulario } from "../ui/RodapeFormulario";
import { useConfirmar } from "../ui/Confirmar";
import { avisarSucesso } from "../ui/aviso";
import { JanelaAdicionarItem } from "./JanelaAdicionarItem";
import { Passo } from "./Movimentacao";
import "./receitas.css";

const PERICIAS = [...TESTES_DE_COLHEITA, "Ferramentas de artesão"];
const resumo = (itens: readonly ItemDaReceita[]) => itens.map(i => `${i.quantidade}× ${i.nome}`).join(", ");

export function BotaoReceitas() {
  const { active } = useCampaigns(), api = useCodexApi(), [aberto, setAberto] = useState(false), [pronto, setPronto] = useState<boolean>();
  useEffect(() => { let vivo = true; void (api?.fabricacao?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setPronto(ok); }, () => { if (vivo) setPronto(false); }); return () => { vivo = false; }; }, [api]);
  if (active?.role !== "mestre" || !api?.fabricar) return null;
  return <>
    <button type="button" className="btn-secondary" disabled={pronto === false} title={pronto === false ? "Ainda não está disponível nesta campanha." : "Receitas para fabricar itens com ingredientes do inventário"} onClick={() => setAberto(true)}>
      <Hammer size={15} aria-hidden="true"/> Receitas</button>
    {aberto && <JanelaDeReceitas onFechar={() => setAberto(false)}/>}
  </>;
}

function JanelaDeReceitas({ onFechar }: { onFechar: () => void }) {
  const { userId, campaignId, podeGerenciar } = useEscopo(), dados = useReceitas(userId, campaignId, podeGerenciar, useNuvem());
  const [editando, setEditando] = useState<Receita | "nova">(), [fabricando, setFabricando] = useState<Receita>(), [dialogo, pedir] = useConfirmar();
  const lista = useMemo(() => Object.values(dados.receitas).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")), [dados.receitas]);
  return <Modal titulo="Receitas" onFechar={onFechar} largura={720} sistema="sistema-dnd"
    acoes={<button type="button" className="btn-primary" disabled={!dados.pronto} onClick={() => setEditando("nova")}><Plus size={15} aria-hidden="true"/> Nova receita</button>}>
    <p className="muted">Só o mestre vê as receitas. Ao fabricar, os ingredientes saem do inventário do personagem e o produto entra no lugar.</p>
    {dados.carregando && <p className="muted" role="status">Carregando receitas…</p>}
    {!dados.pronto && !dados.carregando && <p className="muted" role="status">Ainda não dá para usar receitas nesta campanha.</p>}
    {dados.pronto && !lista.length && <p className="muted rec-vazio">Nenhuma receita ainda. Crie a primeira em “Nova receita”.</p>}
    <ul className="rec-lista" aria-label="Receitas da campanha">{lista.map(r => <li key={r.id} className="rec-linha">
      <div className="rec-linha-texto"><strong>{r.nome}</strong><small>Produz {r.produto.quantidade}× {r.produto.nome}</small><small>Ingredientes: {resumo(r.ingredientes)}</small>
        {(r.pericia || r.cd) && <small>{[r.pericia, r.cd ? `CD ${r.cd}` : ""].filter(Boolean).join(" · ")}</small>}{r.nota && <small>{r.nota}</small>}</div>
      <div className="rec-linha-acoes">
        <button type="button" className="btn-secondary" onClick={() => setFabricando(r)}><Hammer size={15} aria-hidden="true"/> Fabricar</button>
        <MenuDeAcoes rotulo={`Ações de ${r.nome}`} acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(r) },
          { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => pedir({ titulo: "Excluir receita", texto: `Excluir “${r.nome}”? Nada muda nos inventários.`, acao: "Excluir", perigo: true, fazer: () => dados.remover(r.id) }) }]}/>
      </div></li>)}</ul>
    {dialogo}
    {editando && <EditorDeReceita receita={editando === "nova" ? undefined : editando} onSalvar={r => { dados.salvar(r); setEditando(undefined); }} onFechar={() => setEditando(undefined)}/>}
    {fabricando && <Fabricar receita={fabricando} onFechar={() => setFabricando(undefined)}/>}
  </Modal>;
}

function EditorDeReceita({ receita, onSalvar, onFechar }: { receita?: Receita; onSalvar: (r: Receita) => void; onFechar: () => void }) {
  const [id] = useState(() => receita?.id ?? novoId()), [nome, setNome] = useState(receita?.nome ?? ""), [produto, setProduto] = useState<ItemDaReceita | undefined>(receita?.produto);
  const [ingredientes, setIngredientes] = useState<ItemDaReceita[]>(receita?.ingredientes ?? []), [pericia, setPericia] = useState(receita?.pericia ?? ""), [cd, setCd] = useState(receita?.cd ? String(receita.cd) : ""), [nota, setNota] = useState(receita?.nota ?? "");
  const [escolha, setEscolha] = useState<"produto" | "ingredientes">(), [erro, setErro] = useState("");
  const salvar = () => { const r = montarReceita(id, { nome, produto, ingredientes, pericia, cd, nota }); if (r.ok) onSalvar(r.receita); else setErro(r.erro); };
  return <Modal titulo={receita ? "Editar receita" : "Nova receita"} onFechar={onFechar} largura={720} sistema="sistema-dnd">
    <form className="rec-secao" onSubmit={e => { e.preventDefault(); salvar(); }}>
      <Campo rotulo="Nome da receita"><input maxLength={80} value={nome} onChange={e => setNome(e.target.value)} placeholder="Poção de cura simples"/></Campo>
      <section className="rec-secao" aria-label="Produto"><h3>Produto</h3>
        {produto ? <ul className="rec-itens"><li><span>{produto.nome}</span><Passo valor={produto.quantidade} min={1} max={1000} rotulo={`Quantidade produzida de ${produto.nome}`} onChange={n => setProduto({ ...produto, quantidade: n })}/>
          <button type="button" className="mov-x" aria-label="Trocar o produto" onClick={() => setEscolha("produto")}><Pencil size={14} aria-hidden="true"/></button></li></ul>
          : <div><button type="button" className="btn-secondary" onClick={() => setEscolha("produto")}><Plus size={15} aria-hidden="true"/> Escolher o item produzido</button></div>}
      </section>
      <section className="rec-secao" aria-label="Ingredientes"><h3>Ingredientes</h3>
        {!!ingredientes.length && <ul className="rec-itens">{ingredientes.map(i => <li key={i.itemId}><span>{i.nome}</span>
          <Passo valor={i.quantidade} min={1} max={1000} rotulo={`Quantidade de ${i.nome}`} onChange={n => setIngredientes(l => l.map(x => (x.itemId === i.itemId ? { ...x, quantidade: n } : x)))}/>
          <button type="button" className="mov-x" aria-label={`Remover ${i.nome}`} onClick={() => setIngredientes(l => l.filter(x => x.itemId !== i.itemId))}><X size={14} aria-hidden="true"/></button></li>)}</ul>}
        <div><button type="button" className="btn-secondary" disabled={ingredientes.length >= MAX_INGREDIENTES} onClick={() => setEscolha("ingredientes")}><Plus size={15} aria-hidden="true"/> Incluir ingredientes</button></div>
      </section>
      <div className="rec-duplo">
        <Campo rotulo="Teste (opcional)"><select value={pericia} onChange={e => setPericia(e.target.value)}><option value="">Nenhum</option>{PERICIAS.map(p => <option key={p}>{p}</option>)}</select></Campo>
        <Campo rotulo="CD (opcional)"><input inputMode="numeric" value={cd} onChange={e => setCd(e.target.value)} placeholder="—"/></Campo>
      </div>
      <Campo rotulo="Anotação do mestre (opcional)"><textarea maxLength={600} value={nota} onChange={e => setNota(e.target.value)} placeholder="Tempo de preparo, ferramentas, quem ensina…"/></Campo>
      {erro && <Aviso t={erro} erro/>}
      <RodapeFormulario onCancelar={onFechar} salvar="Salvar receita"/>
    </form>
    {escolha === "produto" && <JanelaAdicionarItem titulo="Item produzido" personalizavel={false} rotuloConfirmar={() => "Usar este item"}
      onAdicionar={s => { const i = s[0]; if (!i) return false; setProduto({ itemId: i.itemId, nome: i.nome, quantidade: i.quantity }); setEscolha(undefined); return true; }} onFechar={() => setEscolha(undefined)}/>}
    {escolha === "ingredientes" && <JanelaAdicionarItem titulo="Ingredientes" personalizavel={false} onAdicionar={s => {
      setIngredientes(l => { const novos = s.filter(i => !l.some(x => x.itemId === i.itemId)).map(i => ({ itemId: i.itemId, nome: i.nome, quantidade: i.quantity })); return [...l, ...novos].slice(0, MAX_INGREDIENTES); });
      setEscolha(undefined); return true; }} onFechar={() => setEscolha(undefined)}/>}
  </Modal>;
}

type Linha = { itemId?: string; quantity?: number; equipped?: boolean };
function Fabricar({ receita, onFechar }: { receita: Receita; onFechar: () => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, { personagens, carregando } = useAlvosDeLoot();
  const [quem, setQuem] = useState(""), [inventario, setInventario] = useState<Linha[]>(), [vezes, setVezes] = useState(1), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(""), [operacao, setOperacao] = useState(novoId);
  const lidos = useRef(0);
  useEffect(() => {
    setInventario(undefined); setErro("");
    if (!quem || !api?.guardador || !cid) return;
    const n = ++lidos.current;
    void api.guardador(cid, quem).then(r => { if (n === lidos.current) setInventario(Array.isArray(r?.items) ? (r.items as Linha[]) : []); }, () => { if (n === lidos.current) setErro("Não foi possível ler o inventário. Nada foi gasto."); });
  }, [quem, api, cid]);
  const base = inventario ? conferirIngredientes(receita, inventario) : [], maximo = Math.max(1, Math.min(vezesPossiveis(base), 99)), n = Math.min(vezes, maximo);
  const conf = base.map(c => ({ ...c, precisa: c.precisa * n })), ok = !!inventario && podeFabricar(conf) && !!api?.fabricar && !!cid;
  useEffect(() => { setOperacao(novoId()); }, [quem, n]);
  const fabricar = async () => {
    if (!ok || !api?.fabricar || !cid) return;
    setOcupado(true); setErro("");
    try {
      await api.fabricar(cid, quem, receita.ingredientes.map(i => ({ itemId: i.itemId, quantidade: i.quantidade * n })), { itemId: receita.produto.itemId, quantidade: receita.produto.quantidade * n }, operacao);
      avisarRegistros(); avisarConhecimento();
      avisarSucesso(`${n * receita.produto.quantidade}× ${receita.produto.nome} fabricado.`); onFechar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível fabricar. Nada foi gasto."); setOcupado(false); }
  };
  return <Modal titulo={`Fabricar: ${receita.nome}`} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button><button type="button" className="btn-primary" disabled={!ok || ocupado} onClick={() => void fabricar()}>{ocupado ? "Fabricando…" : "Fabricar"}</button></>}>
    <div className="rec-secao">
      <Campo rotulo="Quem fabrica"><select value={quem} disabled={carregando} onChange={e => { setQuem(e.target.value); setVezes(1); }}><option value="">Escolha um personagem</option>{personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
      {(receita.pericia || receita.cd) && <p className="muted">Teste: {[receita.pericia, receita.cd ? `CD ${receita.cd}` : ""].filter(Boolean).join(" · ")}. O app não rola: o mestre confirma o resultado antes de fabricar.</p>}
      {quem && !inventario && !erro && <p className="muted" role="status">Lendo o inventário…</p>}
      {inventario && <>
        <ul className="rec-itens rec-confere" aria-label="Ingredientes">{conf.map(c => <li key={c.itemId}><span>{c.nome}</span><span data-tem className={c.tem >= c.precisa ? "tem" : "falta"}>{c.tem} de {c.precisa}{c.tem >= c.precisa ? "" : " — falta"}</span></li>)}</ul>
        {maximo > 1 && <div className="rec-duplo" role="group" aria-label="Quantas vezes fabricar"><span>Quantas vezes</span><Passo valor={n} min={1} max={maximo} rotulo="Quantas vezes fabricar" onChange={setVezes}/></div>}
        <p>Produz <strong>{n * receita.produto.quantidade}× {receita.produto.nome}</strong>.</p>
        {!ok && <p className="muted" role="status">Faltam ingredientes. Itens equipados não contam.</p>}
      </>}
      {erro && <Aviso t={erro} erro/>}
    </div>
  </Modal>;
}
