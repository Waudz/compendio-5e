// Seção "Loot e recompensas" da página do encontro: configuração (recompensas gerais e recipientes) e andamento (encontrado, coletado, distribuído).
// O mesmo andamento aparece na Iniciativa durante o combate. Com os encontros na campanha, distribuir entrega no inventário.
import { InventarioNpc } from "./npc/InventarioNpc";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "./ui/Modal";
import { useState } from "react";
import { novoId, type Encontro } from "./combate";
import { LootEditor } from "./LootEditor";
import { Quantidade } from "./itens/Entrega";
import { useEntregaDeLoot, type ColetaDoEncontro as Coleta } from "./compendio/lootDeDescobertas";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { BarraDeSelecao, useSelecao } from "./itens/selecao";
import { ROTULO_LOOT, ROTULO_MOEDA, ajustarColeta, ajustarDistribuicao, estadoLoot, marcarEncontrado, restante, type ItemLoot, type LinhaLoot, type Recipiente } from "./loot";

function Linha({ l, enc, salvar, entrega, marcado, onAlternar, onDistribuir }: { l: LinhaLoot; enc: Encontro; salvar: (e: Encontro) => void; /** Com os encontros na campanha, "Distribuir" entrega de verdade. */ entrega: boolean; marcado: boolean; onAlternar: () => void; onDistribuir: () => void }) {
  const [qtd, setQtd] = useState("1");
  const n = Number(qtd), estado = estadoLoot(l), nome = l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome;
  // com os encontros na campanha, "Distribuir" põe no inventário; "Só registrar" continua para o que foi resolvido fora do aplicativo
  return <li className={"loot-linha" + (marcado ? " selecionado" : "")} data-estado={estado}>
    {entrega && restante(l) > 0 && <label className="sel-inline"><input type="checkbox" checked={marcado} aria-label={`Selecionar ${nome}`} onChange={onAlternar}/></label>}
    <span className="loot-nome"><strong>{l.quantidade}× {nome}</strong> <span className="enc-estado" data-loot={estado}>{ROTULO_LOOT[estado]}</span>
      <small className="muted"> coletado {l.coletada}/{l.quantidade} · distribuído {l.distribuida}/{l.quantidade}{l.entregue ? ` · no inventário ${l.entregue}` : ""}</small>{l.descricao && <small className="muted"> — {l.descricao}</small>}</span>
    <div className="loot-acoes">
      {l.coletada === 0 && <button type="button" className="btn-secondary" onClick={() => salvar(marcarEncontrado(enc, l.id, !l.encontrado))}>{l.encontrado ? "Desmarcar encontrado" : "Marcar encontrado"}<span className="sr-only">: {nome}</span></button>}
      {!l.descobertaId && <>
        <Quantidade valor={qtd} onChange={setQtd} max={l.quantidade} rotulo={`Quantidade a mover de ${nome}`}/>
        <button type="button" className="btn-secondary" disabled={l.coletada >= l.quantidade} onClick={() => salvar(ajustarColeta(enc, l.id, n))} aria-label={`Coletar ${nome}`}>Coletar</button>
        <button type="button" className="btn-secondary" disabled={l.coletada <= l.distribuida} onClick={() => salvar(ajustarColeta(enc, l.id, -n))} aria-label={`Desfazer coleta de ${nome}`}>Desfazer coleta</button>
      </>}
      {entrega && restante(l) > 0 && <button type="button" className="btn-secondary" aria-label={`Distribuir ${nome}`} onClick={onDistribuir}>Distribuir…</button>}
      {l.descobertaId ? !entrega && restante(l) > 0 && <p className="muted">Distribuir uma Descoberta exige os encontros salvos na campanha (modo nuvem) e a atualização 0027.</p> : <>
        <button type="button" className="btn-secondary" disabled={restante(l) <= 0 || l.coletada <= l.distribuida} onClick={() => salvar(ajustarDistribuicao(enc, l.id, n))} aria-label={entrega ? `Só registrar ${nome}` : `Distribuir ${nome}`}>{entrega ? "Só registrar" : "Distribuir"}</button>
        <button type="button" className="btn-secondary" disabled={l.distribuida <= (l.entregue ?? 0)} onClick={() => salvar(ajustarDistribuicao(enc, l.id, -n))} aria-label={`Desfazer distribuição de ${nome}`}>Desfazer distribuição</button>
      </>}
    </div>
  </li>;
}

/** Andamento do loot, agrupado por origem. Cada grupo é recolhível; grupos resolvidos começam fechados. */
export function AndamentoLoot({ enc, salvar, coleta, filtro }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta; /** Mostra só as linhas que passam; o encontro inteiro continua sendo o que se salva. */ filtro?: (l: LinhaLoot) => boolean }) {
  const linhas = (enc.atual?.loot ?? []).filter(l => !filtro || filtro(l));
  const entrega = useEntregaDeLoot(coleta), sel = useSelecao(entrega ? linhas.filter(l => restante(l) > 0).map(l => l.id) : []), [distribuindo, setDistribuindo] = useState<string[]>();
  const nomeDe = (l: LinhaLoot) => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome);
  const grupos = new Map<string, { titulo: string; linhas: LinhaLoot[] }>();
  for (const l of linhas) {
    const chave = l.origem.tipo === "criatura" ? `c${l.origem.criaturaId}` : l.origem.tipo === "recipiente" ? `r${l.origem.recipienteId}` : "g";
    const titulo = l.origem.tipo === "criatura" ? `Loot de ${enc.atual?.criaturas.find(c => c.id === (l.origem as { criaturaId: string }).criaturaId)?.nome ?? "criatura"}`
      : l.origem.tipo === "recipiente" ? (enc.recipientes?.find(r => r.id === (l.origem as { recipienteId: string }).recipienteId)?.nome ?? "Recipiente removido") : "Recompensas gerais";
    (grupos.get(chave) ?? grupos.set(chave, { titulo, linhas: [] }).get(chave)!).linhas.push(l);
  }
  if (!grupos.size) return null;
  return <div className="loot-andamento" role="group" aria-label="Andamento do loot">
    <h4>Andamento do loot</h4>
    {entrega && <BarraDeSelecao sel={sel} total={linhas.filter(l => restante(l) > 0).length} vocabulo={["linha", "linhas"]}>
      <button type="button" className="btn-primary" onClick={() => setDistribuindo([...sel.marcados])}>Distribuir</button>
    </BarraDeSelecao>}
    {[...grupos.entries()].map(([k, g]) => <section key={k} className="loot-grupo">
      <h4>{g.titulo} <small className="muted">({g.linhas.filter(l => restante(l) <= 0).length}/{g.linhas.length} distribuídos)</small></h4>
      <ul className="loot-lista">{g.linhas.map(l => <Linha key={l.id} l={l} enc={enc} salvar={salvar} entrega={entrega} marcado={sel.marcado(l.id)} onAlternar={() => sel.alternar(l.id)} onDistribuir={() => setDistribuindo([l.id])}/>)}</ul>
    </section>)}
    {distribuindo && coleta && <JanelaDistribuicao encontroId={enc.id} linhas={linhas.filter(l => distribuindo.includes(l.id) && restante(l) > 0)} nomeDe={nomeDe} subtitulo={`Recompensas de ${enc.nome}`} coleta={coleta}
      onFechar={() => setDistribuindo(undefined)} onConcluido={() => { setDistribuindo(undefined); sel.limpar(); }}/>}
  </div>;
}

/** Inventário dos NPCs e recompensas gerais. */
export function TesourosGerais({ enc, salvar, coleta }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const recompensas = enc.recompensas ?? [];
  // NPCs com ficha de criatura têm inventário próprio: coletar tira de lá (uma vez só) e registra aqui
  const npcs = [...new Map(enc.participantes.filter(p => p.ref?.tipo === "npc").map(p => [p.ref!.id, p])).values()];
  return <section className="enc-loot" aria-label="Tesouros gerais">
    {npcs.length > 0 && <section className="enc-bloco" aria-label="Inventário dos NPCs">
      <h4>Inventário dos NPCs</h4>
      <p className="muted">{coleta ? "Coletar tira o item do inventário do NPC e o acrescenta às recompensas deste encontro, numa única gravação." : "A coleta exige os encontros salvos na campanha (modo nuvem). Neste aparelho eles são locais; nada é retirado do NPC."}</p>
      {coleta && npcs.map(p => <section key={p.ref!.id} aria-label={p.nome}><h5>{p.nome}</h5><InventarioNpc noteId={p.ref!.id} nome={p.nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>)}
    </section>}
    <section className="enc-bloco">
      <h4>Recompensas gerais <small className="muted">({recompensas.length})</small></h4>
      <LootEditor rotulo="recompensas gerais" itens={recompensas} onChange={i => salvar({ ...enc, recompensas: i })}/>
    </section>
  </section>;
}

export function RecipientesEncontro({ enc, salvar }: { enc: Encontro; salvar: (e: Encontro) => void }) {
  const [nome, setNome] = useState(""), [desc, setDesc] = useState("");
  const recipientes = enc.recipientes ?? [];
  const mudarRec = (id: string, f: (r: Recipiente) => Recipiente) => salvar({ ...enc, recipientes: recipientes.map(r => (r.id === id ? f(r) : r)) });
  const novoRecipiente = (e: React.FormEvent) => {
    e.preventDefault(); const n = nome.trim(); if (!n) return;
    salvar({ ...enc, recipientes: [...recipientes, { id: novoId(), nome: n.slice(0, 60), ...(desc.trim() ? { descricao: desc.trim().slice(0, 300) } : {}), itens: [] }] }); setNome(""); setDesc("");
  };
  return <section className="enc-loot" aria-label="Recipientes do encontro">
    <section className="enc-bloco">
      <h4>Recipientes <small className="muted">({recipientes.length})</small></h4>
      <form className="ini-form" aria-label="Novo recipiente" onSubmit={novoRecipiente}>
        <label>Nome do recipiente<input value={nome} maxLength={60} onChange={e => setNome(e.target.value)} required placeholder="Baú, armário, saco…"/></label>
        <label>Descrição (opcional)<input value={desc} maxLength={300} onChange={e => setDesc(e.target.value)}/></label>
        <button type="submit" className="btn-secondary"><Plus size={15} aria-hidden="true"/> Criar recipiente</button>
      </form>
      {recipientes.map(r => <section key={r.id} className="loot-recipiente" aria-label={`Recipiente ${r.nome}`}>
        <h4>{r.nome} <small className="muted">({r.itens.length} item(ns))</small></h4>
        {r.descricao && <p className="muted">{r.descricao}</p>}
        <LootEditor rotulo={r.nome} itens={r.itens} onChange={i => mudarRec(r.id, x => ({ ...x, itens: i }))}/>
        <button type="button" className="btn-secondary" onClick={() => { if (window.confirm(`Remover o recipiente "${r.nome}" e a configuração dos itens dele? O que já foi coletado ou distribuído continua registrado.`)) salvar({ ...enc, recipientes: recipientes.filter(x => x.id !== r.id) }); }} aria-label={`Remover recipiente ${r.nome}`}><Trash2 size={14} aria-hidden="true"/> Remover recipiente</button>
      </section>)}
    </section>
  </section>;
}

/** Npcs com inventário persistente que participam do encontro: coletar tira de lá (uma vez só) e registra nas recompensas. */
export const npcsDoEncontro = (enc: Encontro) => [...new Map(enc.participantes.filter(p => p.ref?.tipo === "npc").map(p => [p.ref!.id, p])).values()];

/** Loot durante o combate: os mesmos componentes da página do encontro, sem sair da Iniciativa. */
export function LootDoCombate({ encontros, salvar, coleta }: { encontros: readonly Encontro[]; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const [aberto, setAberto] = useState(false);
  const comLoot = encontros.filter(e => (e.atual?.loot?.length ?? 0) > 0 || npcsDoEncontro(e).length > 0);
  if (!comLoot.length) return null;
  const pendentes = comLoot.reduce((n, e) => n + (e.atual?.loot ?? []).filter(l => restante(l) > 0).length, 0);
  return <section className="enc-loot ini-loot" aria-label="Loot do combate">
    <h3><button type="button" className="btn-secondary" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>Loot do combate{pendentes ? ` (${pendentes} a distribuir)` : ""}</button></h3>
    {aberto && comLoot.map(enc => <section key={enc.id} aria-label={`Loot de ${enc.nome}`}>
      <h4>{enc.nome}</h4>
      {coleta && npcsDoEncontro(enc).map(p => <section key={p.ref!.id} aria-label={p.nome}><h5>Inventário de {p.nome}</h5><InventarioNpc noteId={p.ref!.id} nome={p.nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>)}
      <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}/>
    </section>)}
  </section>;
}


/** Loot de uma criatura, direto da Iniciativa: consultar, coletar, distribuir e entregar mesmo com a criatura viva. O loot é da instância, não do Bestiário. */
export function LootDaCriatura({ enc, criaturaId, nome, npcId, salvar, coleta, onFechar }: { enc: Encontro; criaturaId: string; nome: string; npcId?: string; salvar: (e: Encontro) => void; coleta?: Coleta; onFechar: () => void }) {
  const doCorpo = (l: LinhaLoot) => l.origem.tipo === "criatura" && l.origem.criaturaId === criaturaId;
  const tem = (enc.atual?.loot ?? []).some(doCorpo);
  // o que a criatura carrega pode ser definido ou ajustado em pleno combate; o encontro normaliza as linhas de loot depois de gravar
  const participante = enc.participantes.find(x => x.id === enc.atual?.criaturas.find(c => c.id === criaturaId)?.participanteId);
  const n = criaturaId.slice(criaturaId.lastIndexOf("#") + 1), proprio = participante?.individuais?.[n]?.loot;
  const atuais = proprio ?? participante?.loot ?? [];
  // grupo antigo: o loot é só desta criatura; criatura individual: é o do participante
  const editar = (loot: ItemLoot[]) => participante && salvar({ ...enc, participantes: enc.participantes.map(x => {
    if (x.id !== participante.id) return x;
    if (x.quantidade > 1) return { ...x, individuais: { ...x.individuais, [n]: { ...x.individuais?.[n], loot } } };
    const { loot: _l, ...resto } = x; void _l; return loot.length ? { ...resto, loot } : resto;
  }) });
  return <Modal titulo={`Loot de ${nome}`} onFechar={onFechar} largura={620}>
    {npcId && coleta && <section aria-label={`Inventário de ${nome}`}><h5>Inventário de {nome}</h5><InventarioNpc noteId={npcId} nome={nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>}
    {tem && <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta} filtro={doCorpo}/>}
    {!npcId && participante && <section aria-label={`Itens e moedas de ${nome}`}><h5>{tem ? "Alterar o que a criatura carrega" : "Adicionar itens e moedas"}</h5>
      <LootEditor rotulo={`loot de ${nome}`} itens={atuais} onChange={editar}/></section>}
  </Modal>;
}
