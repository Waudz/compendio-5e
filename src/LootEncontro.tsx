// Seção "Loot e recompensas" da página do encontro: configuração (recompensas gerais e recipientes) e andamento (encontrado, coletado, distribuído).
// O mesmo andamento aparece na Iniciativa durante o combate. Com os encontros na campanha, distribuir entrega no inventário.
import { ClipboardList, Pencil, Undo2 } from "lucide-react";
import { LinhaDeInventario } from "./itens/CartaoDoExemplar";
import { ImagemDoTesouro } from "./itens/ImagemDoExemplar";
import { RecipientesNoEncontro, useRecipientesVinculados } from "./RecipientesNoEncontro";
import { InventarioNpc } from "./npc/InventarioNpc";
import { Modal } from "./ui/Modal";
import { useState } from "react";
import type { Encontro } from "./combate";
import { chaveDaOrigem, nomeDaOrigem } from "./tesouroDoEncontro";
import { LootEditor } from "./LootEditor";
import { Quantidade } from "./itens/Entrega";
import { useEntregaDeLoot, type ColetaDoEncontro as Coleta } from "./compendio/lootDeDescobertas";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { BarraDeSelecao, useSelecaoDe } from "./ui/SelecaoMultipla";
import { ROTULO_MOEDA, ajustarDistribuicao, registrarEntrega, situacaoDaEntrega, restante, type ItemLoot, type LinhaLoot } from "./loot";

function Linha({ l, enc, salvar, entrega, marcado, onAlternar, onDistribuir, onEditar }: { onEditar?: () => void; l: LinhaLoot; enc: Encontro; salvar: (e: Encontro) => void; /** Com os encontros na campanha, "Distribuir" entrega de verdade. */ entrega: boolean; marcado: boolean; onAlternar?: () => void; onDistribuir: () => void }) {
  const [qtd, setQtd] = useState("1");
  const falta = restante(l), n = Math.min(Number(qtd), falta), situacao = situacaoDaEntrega(l), nome = l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome, desfazivel = l.distribuida - (l.entregue ?? 0);
  const acoes = [
    ...(onEditar ? [{ rotulo: "Editar item", icone: Pencil, acao: onEditar }] : []),
    ...(!l.descobertaId && entrega && falta > 0 ? [{ rotulo: "Só registrar (sem inventário)", icone: ClipboardList, acao: () => salvar(registrarEntrega(enc, l.id, falta)) }] : []),
    ...(!l.descobertaId && desfazivel > 0 ? [{ rotulo: "Desfazer distribuição", icone: Undo2, acao: () => salvar(ajustarDistribuicao(enc, l.id, -desfazivel)) }] : []),
  ];
  return <LinhaDeInventario nome={nome} imagem={<ImagemDoTesouro linha={l}/>} acoes={acoes}
    selecao={onAlternar ? { marcado, onAlternar } : undefined}
    controles={<>
      {falta > 0 && entrega && <button type="button" className="btn-secondary" aria-label={`Distribuir ${nome}`} onClick={onDistribuir}>Distribuir</button>}
      {falta > 0 && !entrega && !l.descobertaId && <>
        {l.quantidade > 1 && <Quantidade valor={qtd} onChange={setQtd} max={falta} rotulo={`Quantidade a mover de ${nome}`}/>}
        <button type="button" className="btn-secondary" onClick={() => salvar(registrarEntrega(enc, l.id, n))} aria-label={`Distribuir ${nome}`}>Distribuir</button>
      </>}
    </>}>
    <span><span className="item-quantidade">×{l.quantidade}</span> · {situacao}{l.distribuida > 0 && falta > 0 ? ` · restam ${falta}` : ""}</span>
    {l.descricao && <span>{l.descricao}</span>}
    {l.descobertaId && !entrega && falta > 0 && <span>Distribuir um documento exige os encontros salvos na campanha e a migração 0027.</span>}
  </LinhaDeInventario>;

}

/** Andamento do loot, agrupado por origem. Cada grupo é recolhível; grupos resolvidos começam fechados. */
type ConfiguracaoDeTesouro = { itens: readonly ItemLoot[]; rotulo: string; editar: (itens: ItemLoot[]) => void };

export function AndamentoLoot({ enc, salvar, coleta, filtro, semTitulo, distribuirOrigem, configuracao }: { configuracao?: ConfiguracaoDeTesouro; distribuirOrigem?: string; enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta; /** Mostra só as linhas que passam; o encontro inteiro continua sendo o que se salva. */ filtro?: (l: LinhaLoot) => boolean; /** Já está dentro da origem (criatura, tesouro geral, recipiente). */ semTitulo?: boolean }) {
  const linhas = (enc.atual?.loot ?? []).filter(l => !filtro || filtro(l));
  const entrega = useEntregaDeLoot(coleta), sel = useSelecaoDe(entrega ? linhas.filter(l => restante(l) > 0).map(l => l.id) : []), [distribuindo, setDistribuindo] = useState<string[]>();
  const [editando, setEditando] = useState<string>();
  const alvo = configuracao?.itens.find(i => i.id === editando);
  const nomeDe = (l: LinhaLoot) => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome);
  const grupos = new Map<string, { titulo: string; linhas: LinhaLoot[] }>();
  for (const l of linhas) {
    const chave = chaveDaOrigem(l);
    const nome = nomeDaOrigem(enc, l);
    const titulo = l.origem.tipo === "criatura" ? `Tesouro de ${nome}` : nome;
    (grupos.get(chave) ?? grupos.set(chave, { titulo, linhas: [] }).get(chave)!).linhas.push(l);
  }
  if (!grupos.size) return configuracao ? <LootEditor rotulo={configuracao.rotulo} itens={configuracao.itens} onChange={configuracao.editar}/> : null;
  return <div className="loot-andamento" role="group" aria-label={semTitulo ? "Itens e moedas" : "Tesouro"}>
    {distribuirOrigem && entrega && linhas.some(l => restante(l) > 0) && <button type="button" className="btn-secondary"
      aria-label={`Distribuir tesouro de ${distribuirOrigem}`} onClick={() => setDistribuindo(linhas.filter(l => restante(l) > 0).map(l => l.id))}>Distribuir tesouro</button>}
    {!semTitulo && entrega && <BarraDeSelecao selecao={sel} acoes={<>
      <button type="button" className="btn-primary" onClick={() => setDistribuindo([...sel.marcados])}>Distribuir</button>
    </>}/>}
    {[...grupos.entries()].map(([k, g]) => <section key={k} className="loot-grupo">
      {!semTitulo && <h4>{g.titulo} <small className="muted">({g.linhas.filter(l => restante(l) <= 0).length}/{g.linhas.length} distribuídos)</small></h4>}
      <ul className="ficha-itens lista tesouro-itens">{g.linhas.map(l => <Linha key={l.id} l={l} enc={enc} salvar={salvar} entrega={entrega} marcado={sel.marcado(l.id)} onAlternar={sel.ativa && restante(l) > 0 ? () => sel.alternar(l.id) : undefined} onDistribuir={() => setDistribuindo([l.id])} onEditar={configuracao?.itens.some(i => i.id === l.lootId) ? () => setEditando(l.lootId) : undefined}/>)}</ul>
    </section>)}
    {configuracao && <LootEditor rotulo={configuracao.rotulo} itens={configuracao.itens} onChange={configuracao.editar} modo="adicionar"/>}
    {configuracao && alvo && <Modal titulo={`Editar ${alvo.nome}`} onFechar={() => setEditando(undefined)} largura={520}>
      <LootEditor rotulo={configuracao.rotulo} itens={[alvo]} modo="editar" onChange={itens => {
        configuracao.editar(configuracao.itens.flatMap(i => i.id === alvo.id ? itens : [i]));
        if (!itens.length) setEditando(undefined);
      }}/>
    </Modal>}
    {distribuindo && coleta && <JanelaDistribuicao encontroId={enc.id} linhas={linhas.filter(l => distribuindo.includes(l.id) && restante(l) > 0)} nomeDe={nomeDe} origemDe={l => nomeDaOrigem(enc, l)} subtitulo={`Recompensas de ${enc.nome}`} coleta={coleta}
      onFechar={() => setDistribuindo(undefined)} onConcluido={() => { setDistribuindo(undefined); sel.limpar(); }}/>}
  </div>;
}

/** Npcs com inventário persistente que participam do encontro: coletar tira de lá (uma vez só) e registra nas recompensas. */
export const npcsDoEncontro = (enc: Encontro) => [...new Map(enc.participantes.filter(p => p.ref?.tipo === "npc").map(p => [p.ref!.id, p])).values()];

/** Loot durante o combate: os mesmos componentes da página do encontro, sem sair da Iniciativa. */
export function LootDoCombate({ encontros, salvar, coleta }: { encontros: readonly Encontro[]; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const [aberto, setAberto] = useState(false);
  const comLoot = encontros.filter(e => (e.atual?.loot?.length ?? 0) > 0 || npcsDoEncontro(e).length > 0 || (e.armazenamentos?.length ?? 0) > 0);
  if (!comLoot.length) return null;
  // o que uma criatura viva carrega ainda não é tesouro encontrado
  const pendentes = comLoot.reduce((n, e) => n + (e.atual?.loot ?? []).filter(l => restante(l) > 0 && !(l.origem.tipo === "criatura" && e.atual!.criaturas.some(c => c.id === (l.origem as { criaturaId: string }).criaturaId && c.situacao === "viva"))).length, 0);
  return <section className="enc-loot ini-loot" aria-label="Tesouro do combate">
    <h3><button type="button" className="btn-secondary" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>Tesouro do combate{pendentes ? ` (${pendentes} a distribuir)` : ""}</button></h3>
    {aberto && comLoot.map(enc => <section key={enc.id} aria-label={`Tesouro de ${enc.nome}`}>
      <h4>{enc.nome}</h4>
      {coleta && npcsDoEncontro(enc).map(p => <section key={p.ref!.id} aria-label={p.nome}><h5>Inventário de {p.nome}</h5><InventarioNpc noteId={p.ref!.id} nome={p.nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>)}
      <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}/>
      {enc.armazenamentos?.length ? <RecipientesNoCombate enc={enc} salvar={salvar} coleta={coleta}/> : null}
    </section>)}
  </section>;
}


function RecipientesNoCombate({ enc, salvar, coleta }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const dados = useRecipientesVinculados(enc);
  return <RecipientesNoEncontro enc={enc} salvar={salvar} coleta={coleta} dados={dados}/>;
}

/** Loot de uma criatura, direto da Iniciativa: consultar, coletar, distribuir e entregar mesmo com a criatura viva. O loot é da instância, não do Bestiário. */
export function LootDaCriatura({ enc, criaturaId, nome, npcId, salvar, coleta, onFechar }: { enc: Encontro; criaturaId: string; nome: string; npcId?: string; salvar: (e: Encontro) => void; coleta?: Coleta; onFechar: () => void }) {
  const doCorpo = (l: LinhaLoot) => l.origem.tipo === "criatura" && l.origem.criaturaId === criaturaId;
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
  return <Modal titulo={`Tesouro de ${nome}`} onFechar={onFechar} largura={620}>
    {npcId && coleta && <section aria-label={`Inventário de ${nome}`}><h5>Inventário de {nome}</h5><InventarioNpc noteId={npcId} nome={nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>}
    <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta} filtro={doCorpo}
      configuracao={!npcId && participante ? { itens: atuais, rotulo: `loot de ${nome}`, editar } : undefined}/>
  </Modal>;
}
