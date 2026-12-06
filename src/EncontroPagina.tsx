import {useRetornoLocal} from "./retornoLocal";
// Página individual de um encontro (aberta na mesma aba da lista): cabeçalho e progresso, criaturas, tesouros gerais e recipientes. Só edita o próprio encontro; o catálogo nunca é alterado.
import { ArrowLeft, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { definirDescricao, renomearEncontro, type Encontro } from "./combate";
import { ROTULO_ESTADO, avisoEntregas, concluirEncontro, estadoDe, iniciarSemCombate, normalizarLoot, pendencias, podeRestaurar, reabrirEncontro, restaurarOriginal } from "./estadoEncontro";
import { AndamentoLoot, RecipientesEncontro, TesourosGerais } from "./LootEncontro";
import { RecipientesNoEncontro } from "./RecipientesNoEncontro";
import { CriaturasEncontro } from "./CriaturasEncontro";
import type { ColetaNoEncontro } from "./npc/InventarioNpc";

function EstadoEncontro({ enc, salvar, sincronizar, duplicarAtual }: { enc: Encontro; salvar: (e: Encontro) => void; sincronizar: () => void; duplicarAtual: () => void }) {
  const estado = estadoDe(enc), emCombate = estado === "em_combate", pend = pendencias(enc);
  const concluir = () => { if (pend.length && !window.confirm(`Ainda há pendências (${pend.join("; ")}). Concluir mesmo assim?`)) return; salvar(concluirEncontro(enc)); };
  const restaurar = () => { if (window.confirm(`Restaurar "${enc.nome}" à configuração original? O estado atual (sobreviventes, PV, andamento e loot) será descartado.${avisoEntregas(enc) || " Itens já entregues a personagens não são desfeitos."}`)) salvar(restaurarOriginal(enc)); };
  return <section className="enc-estado-bloco" aria-label="Estado do encontro">
    <h3>Estado <span className="enc-estado" data-estado={estado}>{ROTULO_ESTADO[estado]}</span></h3>
    <p className="muted">A configuração original (criaturas abaixo) não muda durante o jogo. O que acontece fica no estado atual.</p>
    <div className="ini-barra">
      {estado === "preparado" && <button className="btn-secondary" onClick={() => salvar(iniciarSemCombate(enc))}>Iniciar sem combate</button>}
      {emCombate && <button className="btn-secondary" onClick={sincronizar}>Atualizar a partir do combate</button>}
      {estado === "concluido" && <button className="btn-secondary" onClick={() => salvar(reabrirEncontro(enc))}>Reabrir encontro</button>}
      {estado !== "concluido" && <button className="btn-secondary" onClick={concluir} disabled={emCombate} title={emCombate ? "Termine o combate ou atualize o estado primeiro" : undefined}>Concluir encontro</button>}
      <button className="btn-secondary" onClick={restaurar} disabled={!podeRestaurar(enc)} title={emCombate ? "Não é possível restaurar durante um combate ativo" : undefined}>Restaurar original</button>
      {enc.atual && <button className="btn-secondary" onClick={duplicarAtual}>Duplicar estado atual</button>}
    </div>
    {emCombate && <p className="muted" role="status">Há um combate ativo com criaturas deste encontro: restaurar e concluir ficam bloqueados até ele terminar.</p>}
    {enc.atual && (enc.atual.criaturas.length === 0 ? <p className="muted">Sem criaturas no estado atual.</p>
      : <ul className="enc-atual" aria-label="Estado atual das criaturas">{enc.atual.criaturas.map(c => <li key={c.id} data-situacao={c.situacao}><strong>{c.nome}</strong> <small>{c.situacao === "derrotada" ? "derrotada" : "viva"}{c.pvMax ? ` · PV ${c.pv ?? c.pvMax}/${c.pvMax}` : ""}{c.noCombate ? " · no combate" : ""}</small></li>)}</ul>)}
  </section>;
}

export function EncontroPagina({ enc, salvar: salvarBruto, voltar, enviar, sincronizar, duplicarAtual, coleta }: { coleta?: Omit<ColetaNoEncontro, "encontroId">; enc: Encontro; salvar: (e: Encontro) => void; voltar: () => void; enviar: (e: Encontro) => void; sincronizar: () => void; duplicarAtual: () => void }) {
  const raiz=useRef<HTMLElement>(null);const temCabecalho=useRetornoLocal(voltar,raiz);
  const salvar = (e: Encontro) => salvarBruto(normalizarLoot(e));   // mantém o loot do estado atual em dia com a configuração
  const [renomeando, setRenomeando] = useState(enc.nome === "Novo encontro"), [novoNome, setNovoNome] = useState(enc.nome);   // recém-criado: já pede o nome
  return <section ref={raiz} className="enc-pagina" aria-label={`Página do encontro ${enc.nome}`}>
    {!temCabecalho&&<button className="btn-link" onClick={voltar}><ArrowLeft size={14} aria-hidden="true"/> Voltar à lista de encontros</button>}
    {renomeando
      ? <form className="ini-form" aria-label={`Renomear ${enc.nome}`} onSubmit={e => { e.preventDefault(); salvar(renomearEncontro(enc, novoNome)); setRenomeando(false); }}>
        <label>Novo nome<input value={novoNome} onChange={e => setNovoNome(e.target.value)} required maxLength={80}/></label>
        <button type="submit" className="btn-secondary">Salvar nome</button><button type="button" className="btn-secondary" onClick={() => setRenomeando(false)}>Cancelar</button></form>
      : <h2>{enc.nome} <button className="btn-link" onClick={() => { setNovoNome(enc.nome); setRenomeando(true); }} aria-label={`Renomear encontro ${enc.nome}`}><Pencil size={13} aria-hidden="true"/></button></h2>}
    <label className="enc-descricao">Descrição<textarea rows={3} maxLength={2000} defaultValue={enc.descricao ?? ""} key={enc.descricao ?? ""} placeholder="O que acontece, onde, como começa…"
      onBlur={e => { if (e.target.value.trim() !== (enc.descricao ?? "")) salvar(definirDescricao(enc, e.target.value)); }}/></label>
    <EstadoEncontro enc={enc} salvar={salvar} sincronizar={sincronizar} duplicarAtual={duplicarAtual}/>
    <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}/>
    <CriaturasEncontro enc={enc} salvar={salvar} enviar={enviar}/>
    <details className="enc-recolhivel"><summary>Tesouros gerais</summary><TesourosGerais enc={enc} salvar={salvar} coleta={coleta}/></details>
    <details className="enc-recolhivel"><summary>Recipientes</summary><RecipientesEncontro enc={enc} salvar={salvar}/><RecipientesNoEncontro enc={enc} salvar={salvar} coleta={coleta}/></details>
  </section>;
}
