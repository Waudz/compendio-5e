import {useRetornoLocal} from "./retornoLocal";
// Página de um encontro: cabeçalho (estado, uma ação principal e o menu) e quatro seções recolhíveis. Só edita o próprio encontro.
import { ArrowLeft, Copy, CopyPlus, Pencil, Plus, RotateCcw, Swords, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { definirDescricao, renomearEncontro, type Encontro } from "./combate";
import { ROTULO_ESTADO, avisoEntregas, concluirEncontro, estadoDe, iniciarSemCombate, normalizarLoot, pendencias, podeRestaurar, reabrirEncontro, restaurarOriginal } from "./estadoEncontro";
import { AndamentoLoot } from "./LootEncontro";
import { LootEditor } from "./LootEditor";
import { resumoDoTesouro } from "./loot";
import { ListaDeRecipientes } from "./RecipientesDoEncontro";
import { RecipientesNoEncontro } from "./RecipientesNoEncontro";
import { CriaturasEncontro, EnviarAIniciativa } from "./CriaturasEncontro";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { Modal } from "./ui/Modal";
import { SecaoRecolhivel } from "./ui/SecaoRecolhivel";
import type { ColetaNoEncontro } from "./npc/InventarioNpc";

type Props = { coleta?: Omit<ColetaNoEncontro, "encontroId">; enc: Encontro; salvar: (e: Encontro) => void; voltar: () => void; enviar: (e: Encontro) => void; sincronizar: () => void; duplicarAtual: () => void; duplicar: () => void; excluir: () => void; renomearAoAbrir?: boolean };

export function EncontroPagina({ enc, salvar: salvarBruto, voltar, enviar, sincronizar, duplicarAtual, duplicar, excluir, coleta, renomearAoAbrir = false }: Props) {
  const raiz=useRef<HTMLElement>(null);const temCabecalho=useRetornoLocal(voltar,raiz);
  const salvar = (e: Encontro) => salvarBruto(normalizarLoot(e));   // mantém o loot do estado atual em dia com a configuração
  const [renomeando, setRenomeando] = useState(renomearAoAbrir || enc.nome === "Novo encontro"), [novoNome, setNovoNome] = useState(enc.nome);   // recém-criado: já pede o nome
  const [iniciando, setIniciando] = useState<"escolha" | "combate">(), [criandoRecipiente, setCriandoRecipiente] = useState(false);
  const estado = estadoDe(enc), emCombate = estado === "em_combate";
  const concluir = () => { const pend = pendencias(enc); if (pend.length && !window.confirm(`Ainda há pendências (${pend.join("; ")}). Concluir mesmo assim?`)) return; salvar(concluirEncontro(enc)); };
  const restaurar = () => { if (window.confirm(`Restaurar "${enc.nome}" à configuração original? O estado atual (sobreviventes, PV, andamento e tesouro) será descartado.${avisoEntregas(enc) || " Itens já entregues a personagens não são desfeitos."}`)) salvar(restaurarOriginal(enc)); };
  const acoes: AcaoDeMenu[] = [
    { rotulo: "Renomear", icone: Pencil, acao: () => { setNovoNome(enc.nome); setRenomeando(true); } },
    { rotulo: "Duplicar", icone: Copy, acao: duplicar },
    ...(enc.atual ? [{ rotulo: "Duplicar estado atual", icone: CopyPlus, acao: duplicarAtual }] : []),
    ...(estado === "concluido" ? [{ rotulo: "Reabrir encontro", icone: Swords, acao: () => salvar(reabrirEncontro(enc)) }] : []),
    ...(estado !== "concluido" && podeRestaurar(enc) ? [{ rotulo: "Restaurar original", icone: RotateCcw, acao: restaurar }] : []),
    { rotulo: "Excluir encontro", icone: Trash2, perigo: true, separa: true, acao: excluir },
  ];
  const recompensas = enc.recompensas ?? [], recipientes = enc.recipientes ?? [];
  return <section ref={raiz} className="enc-pagina" aria-label={`Página do encontro ${enc.nome}`}>
    {!temCabecalho&&<button className="btn-link" onClick={voltar}><ArrowLeft size={14} aria-hidden="true"/> Voltar à lista de encontros</button>}
    {renomeando
      ? <form className="ini-form" aria-label={`Renomear ${enc.nome}`} onSubmit={e => { e.preventDefault(); salvar(renomearEncontro(enc, novoNome)); setRenomeando(false); }}>
        <label>Novo nome<input value={novoNome} onChange={e => setNovoNome(e.target.value)} required maxLength={80}/></label>
        <button type="submit" className="btn-secondary">Salvar nome</button><button type="button" className="btn-secondary" onClick={() => setRenomeando(false)}>Cancelar</button></form>
      : <div className="enc-cabecalho">
        <h2>{enc.nome}</h2><span className="enc-estado" data-estado={estado}>{ROTULO_ESTADO[estado]}</span>
        <span className="enc-cabecalho-acoes">
          {estado === "preparado" && <button type="button" className="btn-primary" onClick={() => setIniciando("escolha")}>Iniciar encontro</button>}
          {estado === "em_andamento" && <button type="button" className="btn-primary" onClick={concluir}>Concluir encontro</button>}
          {emCombate && <button type="button" className="btn-primary" onClick={sincronizar}>Atualizar do combate</button>}
          {estado === "concluido" && <button type="button" className="btn-primary" onClick={restaurar}>Restaurar encontro</button>}
          <MenuDeAcoes titulo={enc.nome} rotulo={`Ações de ${enc.nome}`} acoes={acoes}/>
        </span>
      </div>}
    <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}/>
    <SecaoRecolhivel titulo="Descrição" rotulo="Descrição do encontro" resumo={enc.descricao}>
      <label className="enc-descricao">Descrição<textarea rows={3} maxLength={2000} defaultValue={enc.descricao ?? ""} key={enc.descricao ?? ""} placeholder="O que acontece, onde, como começa…"
        onBlur={e => { if (e.target.value.trim() !== (enc.descricao ?? "")) salvar(definirDescricao(enc, e.target.value)); }}/></label>
    </SecaoRecolhivel>
    <CriaturasEncontro enc={enc} salvar={salvar} enviar={enviar} coleta={coleta}/>
    <SecaoRecolhivel titulo="Tesouro geral" resumo={resumoDoTesouro(recompensas)}>
      <LootEditor rotulo="tesouro geral" itens={recompensas} onChange={i => salvar({ ...enc, recompensas: i })}/>
    </SecaoRecolhivel>
    <SecaoRecolhivel titulo="Recipientes" abrir={criandoRecipiente} resumo={recipientes.length || undefined}
      acoes={<button type="button" className="btn-secondary" aria-label="Adicionar recipiente" onClick={() => setCriandoRecipiente(true)}><Plus size={15} aria-hidden="true"/> Adicionar</button>}>
      <ListaDeRecipientes enc={enc} salvar={salvar} criando={criandoRecipiente} onCriado={() => setCriandoRecipiente(false)}/>
      <RecipientesNoEncontro enc={enc} salvar={salvar} coleta={coleta}/>
    </SecaoRecolhivel>
    {iniciando === "escolha" && <Modal titulo="Iniciar encontro" onFechar={() => setIniciando(undefined)} sistema="sistema-dnd">
      <div className="ini-barra">
        <button type="button" className="btn-primary" disabled={!enc.participantes.length} onClick={() => setIniciando("combate")}><Swords size={15} aria-hidden="true"/> Iniciar com combate</button>
        <button type="button" className="btn-secondary" onClick={() => { salvar(iniciarSemCombate(enc)); setIniciando(undefined); }}>Iniciar sem combate</button>
      </div>
    </Modal>}
    {iniciando === "combate" && <EnviarAIniciativa enc={enc} ids={enc.participantes.map(p => p.id)} enviar={enviar} onFechar={() => setIniciando(undefined)}/>}
  </section>;
}
