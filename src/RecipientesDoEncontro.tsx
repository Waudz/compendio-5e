import { useConfirmar } from "./ui/Confirmar";
// Recipientes do próprio encontro: cartões compactos (ícone pelo tipo, CDs de referência, resumo do tesouro) e uma só janela de edição.
import { Archive, Box, Copy, Cylinder, Package, Pencil, ShoppingBag, Trash2, Vault, type LucideIcon, Skull } from "lucide-react";
import { useState } from "react";
import { novoId, type Encontro } from "./combate";
import { LootEditor } from "./LootEditor";
import { ImagemDoTesouro } from "./itens/ImagemDoExemplar";
import { resumoDoTesouro, textoLoot, ROTULO_RECIPIENTE, semDescobertas, TIPOS_DE_RECIPIENTE, type Recipiente, type TipoDeRecipiente } from "./loot";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { Modal } from "./ui/Modal";
import { RodapeFormulario } from "./ui/RodapeFormulario";

const ICONE: Record<TipoDeRecipiente, LucideIcon> = { bau: Box, armario: Archive, cofre: Vault, saco: ShoppingBag, barril: Cylinder, caixa: Package, cadaver: Skull, outro: Package };
export const cdsDoRecipiente = (r: Recipiente) => [r.cdDescobrir && `Descobrir CD ${r.cdDescobrir}`, r.cdAbrir && `Abrir CD ${r.cdAbrir}`].filter(Boolean).join(" · ");

function Janela({ inicial, novo, onSalvar, onFechar }: { inicial: Recipiente; novo: boolean; onSalvar: (r: Recipiente) => void; onFechar: () => void }) {
  const [r, setR] = useState(inicial), [descobrir, setDescobrir] = useState(inicial.cdDescobrir ? String(inicial.cdDescobrir) : ""), [abrir, setAbrir] = useState(inicial.cdAbrir ? String(inicial.cdAbrir) : "");
  const cd = (t: string) => { const n = Number(t); return !t.trim() ? undefined : Number.isSafeInteger(n) && n >= 1 && n <= 40 ? n : null; };
  const d = cd(descobrir), a = cd(abrir), ok = !!r.nome.trim() && d !== null && a !== null;
  const Icone = ICONE[r.tipo ?? "bau"];
  const salvar = () => { if (!ok) return; const { cdDescobrir: _d, cdAbrir: _a, descricao, ...resto } = r; void _d; void _a;
    onSalvar({ ...resto, nome: r.nome.trim(), ...(descricao?.trim() ? { descricao: descricao.trim() } : {}), ...(d ? { cdDescobrir: d } : {}), ...(a ? { cdAbrir: a } : {}) }); };
  return <Modal titulo={novo ? "Novo recipiente" : "Editar recipiente"} onFechar={onFechar} sistema="sistema-dnd" largura={600}>
    <div className="rec-form">
      <span className="rec-icone" aria-hidden="true"><Icone size={22}/></span>
      <label>Nome<input value={r.nome} maxLength={60} autoFocus={novo} onChange={e => setR({ ...r, nome: e.target.value })}/></label>
      <label>Tipo<select value={r.tipo ?? "bau"} onChange={e => setR({ ...r, tipo: e.target.value as TipoDeRecipiente })}>{TIPOS_DE_RECIPIENTE.map(t => <option key={t} value={t}>{ROTULO_RECIPIENTE[t]}</option>)}</select></label>
      <label>CD para descobrir<input inputMode="numeric" placeholder="Opcional" value={descobrir} onChange={e => setDescobrir(e.target.value)}/></label>
      <label>CD para abrir<input inputMode="numeric" placeholder="Opcional" value={abrir} onChange={e => setAbrir(e.target.value)}/></label>
      <label className="rec-largo">Descrição (opcional)<textarea rows={2} maxLength={300} value={r.descricao ?? ""} onChange={e => setR({ ...r, descricao: e.target.value })}/></label>
    </div>
    {(d === null || a === null) && <p role="alert" className="muted">As CDs vão de 1 a 40.</p>}
    <h4>Tesouro <small className="muted">{resumoDoTesouro(r.itens)}</small></h4>
    <LootEditor rotulo={r.nome.trim() || "recipiente"} itens={r.itens} onChange={itens => setR(x => ({ ...x, itens }))}/>
    <RodapeFormulario onSalvar={salvar} onCancelar={onFechar} podeSalvar={ok}/>
  </Modal>;
}

export function ListaDeRecipientes({ enc, salvar, criando, onCriado }: { enc: Encontro; salvar: (e: Encontro) => void; criando: boolean; onCriado: () => void }) {
  const [editando, setEditando] = useState<string>(), [vendo, setVendo] = useState<string>(), [confirmar, pedir] = useConfirmar();
  const lista = enc.recipientes ?? [], alvo = lista.find(r => r.id === editando), visto = lista.find(r => r.id === vendo);
  const gravar = (recipientes: Recipiente[]) => salvar({ ...enc, recipientes });
  return <>
    {confirmar}
    {lista.length === 0 && <p className="muted">Nenhum recipiente.</p>}
    <ul className="rec-lista">{lista.map(r => { const Icone = ICONE[r.tipo ?? "bau"], cds = cdsDoRecipiente(r);
      return <li key={r.id} aria-label={`Recipiente ${r.nome}`}>
        <button type="button" className="rec-abrir" aria-label={`Consultar ${r.nome}`} onClick={() => setVendo(r.id)}>
          <span className="rec-icone" aria-hidden="true"><Icone size={20}/></span>
          <span className="rec-texto"><strong>{r.nome}</strong><small>{ROTULO_RECIPIENTE[r.tipo ?? "bau"]}</small>{cds && <small>{cds}</small>}{r.descricao && <small className="rec-descricao">{r.descricao}</small>}</span>
          <small className="rec-resumo">{resumoDoTesouro(r.itens)}</small>
        </button>
        <MenuDeAcoes titulo={r.nome} rotulo={`Ações de ${r.nome}`} acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(r.id) },
          // a cópia não leva documentos: cada um é um exemplar único
          { rotulo: "Duplicar", icone: Copy, acao: () => gravar([...lista, { ...r, id: novoId(), nome: `${r.nome} (cópia)`.slice(0, 60), itens: semDescobertas(r.itens).map(i => ({ ...i, id: novoId() })) }]) },
          { rotulo: "Remover", icone: Trash2, perigo: true, separa: true, acao: () => pedir({ titulo: "Remover recipiente", texto: `Remover o recipiente "${r.nome}" e os itens configurados nele? O que já foi coletado ou distribuído continua registrado.`, acao: "Remover", perigo: true, fazer: () => gravar(lista.filter(x => x.id !== r.id)) }) },
        ]}/>
      </li>; })}</ul>
    {visto && <Modal titulo={visto.nome} onFechar={() => setVendo(undefined)} largura={720} acoes={<button type="button" className="btn-secondary" onClick={() => { setVendo(undefined); setEditando(visto.id); }}><Pencil size={14} aria-hidden="true"/> Editar</button>}>
      <p className="muted">{[ROTULO_RECIPIENTE[visto.tipo ?? "bau"], cdsDoRecipiente(visto)].filter(Boolean).join(" · ")}</p>
      {visto.descricao && <p>{visto.descricao}</p>}
      {visto.itens.some(i => i.moeda) && <section aria-label="Moedas"><h4>Moedas</h4><p className="rec-moedas">{visto.itens.filter(i => i.moeda).map(i => textoLoot(i)).join(" · ")}</p></section>}
      <section aria-label="Inventário"><h4>Inventário · {visto.itens.filter(i => !i.moeda).length} {visto.itens.filter(i => !i.moeda).length === 1 ? "registro" : "registros"}</h4>
        {!visto.itens.some(i => !i.moeda) && <p className="muted">Sem itens.</p>}
        <ul className="rec-inventario">{visto.itens.filter(i => !i.moeda).map(i => <li key={i.id}><ImagemDoTesouro linha={i}/><span className="rec-item-nome"><strong>{i.nome}</strong>{i.descobertaId && <small className="muted"> Documento</small>}{i.cd !== undefined && <small className="muted"> · CD {i.cd}</small>}</span><span>×{i.quantidade}</span></li>)}</ul></section>
    </Modal>}
    {criando && <Janela novo inicial={{ id: novoId(), nome: "", tipo: "bau", itens: [] }} onFechar={onCriado} onSalvar={r => { gravar([...lista, r]); onCriado(); }}/>}
    {alvo && <Janela novo={false} inicial={alvo} onFechar={() => setEditando(undefined)} onSalvar={r => { gravar(lista.map(x => (x.id === r.id ? r : x))); setEditando(undefined); }}/>}
  </>;
}
