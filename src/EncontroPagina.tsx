import type { AcaoCriatura } from "./vitais/criatura";
import {useRetornoLocal} from "./retornoLocal";
// Página de um encontro: cabeçalho (estado, uma ação principal e o menu) e quatro seções recolhíveis. Só edita o próprio encontro.
import { ArrowLeft, Copy, CopyPlus, Pencil, Plus, RotateCcw, Swords, Trash2, Gem, Package } from "lucide-react";
import { useRef, useState } from "react";
import { definirDescricao, renomearEncontro, type Encontro } from "./combate";
import { ROTULO_ESTADO, avisoEntregas, concluirEncontro, estadoDe, iniciarSemCombate, normalizarLoot, pendencias, podeRestaurar, reabrirEncontro, restaurarOriginal } from "./estadoEncontro";
import { AndamentoLoot } from "./LootEncontro";
import { LootEditor } from "./LootEditor";
import { MarcaDeOrigem } from "./MarcaDeOrigem";
import { chaveDaOrigem, DistribuirContext, nomeDaOrigem, OrigensContext, origensIndisponiveis } from "./tesouroDoEncontro";
import { useDistribuicaoDoEncontro } from "./DistribuicaoDoEncontro";
import { useEntregaDeLoot } from "./compendio/lootDeDescobertas";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { restante, resumoDoTesouro, ROTULO_MOEDA } from "./loot";
import { ListaDeRecipientes } from "./RecipientesDoEncontro";
import { AdicionarRecipienteAoEncontro, RecipientesNoEncontro, useRecipientesVinculados } from "./RecipientesNoEncontro";
import { CriaturasEncontro, EnviarAIniciativa } from "./CriaturasEncontro";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { Modal } from "./ui/Modal";
import { Confirmar, type Confirmacao } from "./ui/Confirmar";
import { SecaoRecolhivel } from "./ui/SecaoRecolhivel";
import type { ColetaNoEncontro } from "./npc/InventarioNpc";

type Props = { /** Controles de combate de uma criatura do encontro. */ onAgir?: (criaturaId: string, acao: AcaoCriatura) => void; coleta?: Omit<ColetaNoEncontro, "encontroId">; enc: Encontro; salvar: (e: Encontro) => void; voltar: () => void; enviar: (e: Encontro) => void; sincronizar: () => void; duplicarAtual: () => void; duplicar: () => void; excluir: () => void; renomearAoAbrir?: boolean };

export function EncontroPagina({ enc, salvar: salvarBruto, voltar, enviar, sincronizar, duplicarAtual, duplicar, excluir, coleta, renomearAoAbrir = false, onAgir }: Props) {
  const raiz=useRef<HTMLElement>(null);useRetornoLocal(voltar,raiz);
  const salvar = (e: Encontro) => salvarBruto(normalizarLoot(e, enc));   // mantém o loot do estado atual em dia com a configuração
  const [renomeando, setRenomeando] = useState(renomearAoAbrir || enc.nome === "Novo encontro"), [novoNome, setNovoNome] = useState(enc.nome);   // recém-criado: já pede o nome
  const [iniciando, setIniciando] = useState<"escolha" | "combate">(), [criandoRecipiente, setCriandoRecipiente] = useState(false);
  const [editandoDescricao, setEditandoDescricao] = useState(false), [editandoTesouro, setEditandoTesouro] = useState(false);
  const estado = estadoDe(enc), emCombate = estado === "em_combate";
  const numeroCriaturas = enc.participantes.reduce((n, p) => n + p.quantidade, 0);
  const [confirmacao, setConfirmacao] = useState<Confirmacao>();
  const concluir = () => { const pend = pendencias(enc); if (pend.length) setConfirmacao({ titulo: "Concluir encontro", texto: `Ainda há pendências (${pend.join("; ")}). Concluir mesmo assim?`, acao: "Concluir", fazer: () => salvar(concluirEncontro(enc)) }); else salvar(concluirEncontro(enc)); };
  const restaurar = () => setConfirmacao({ titulo: "Restaurar encontro", texto: `Restaurar "${enc.nome}" à configuração original? O estado atual (sobreviventes, PV, andamento e tesouro) será descartado.${avisoEntregas(enc) || " Itens já entregues a personagens não são desfeitos."}`, acao: "Restaurar", fazer: () => salvar(restaurarOriginal(enc)) });
  const acoes: AcaoDeMenu[] = [
    { rotulo: "Renomear", icone: Pencil, acao: () => { setNovoNome(enc.nome); setRenomeando(true); } },
    { rotulo: "Duplicar", icone: Copy, acao: duplicar },
    ...(emCombate ? [{ rotulo: "Atualizar do combate", icone: RotateCcw, acao: sincronizar }] : []),
    ...(enc.atual ? [{ rotulo: "Duplicar estado atual", icone: CopyPlus, acao: duplicarAtual }] : []),
    ...(estado === "concluido" ? [{ rotulo: "Reabrir encontro", icone: Swords, acao: () => salvar(reabrirEncontro(enc)) }] : []),
    ...(estado !== "concluido" && podeRestaurar(enc) ? [{ rotulo: "Restaurar original", icone: RotateCcw, acao: restaurar }] : []),
    { rotulo: "Excluir encontro", icone: Trash2, perigo: true, separa: true, acao: excluir },
  ];
  const recompensas = enc.recompensas ?? [], recipientes = enc.recipientes ?? [];
  const entrega = useEntregaDeLoot(coleta);
  const vinculados = useRecipientesVinculados(enc);
  const [adicionandoOrigem, setAdicionandoOrigem] = useState(false);
  const [selecionando, setSelecionando] = useState(false), [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set()), [continuar, setContinuar] = useState(false);
  const alternar = (chave: string) => setMarcadas(m => { const n = new Set(m); if (!n.delete(chave)) n.add(chave); return n; });
  const definir = (chaves: readonly string[], marcar: boolean) => setMarcadas(m => {
    const novas = new Set(m);
    for (const chave of chaves) {
      if (marcar) novas.add(chave);
      else novas.delete(chave);
    }
    return novas;
  });
  const sairDaSelecao = () => { setSelecionando(false); setMarcadas(new Set()); setContinuar(false); };
  const { pedir, janela, disponiveis } = useDistribuicaoDoEncontro({ enc, salvar, coleta, linhasVinculadas: vinculados.linhas, aoConcluir: vinculados.ler });
  const escolhidas = disponiveis.filter(l => marcadas.has(chaveDaOrigem(l)));
  const chavesDisponiveis = [...new Set(disponiveis.map(chaveDaOrigem))], indisponiveis = origensIndisponiveis(enc, [...(enc.atual?.loot ?? []), ...vinculados.linhas], new Set(chavesDisponiveis));
  const nOrigens = marcadas.size;
  return <section ref={raiz} className="enc-pagina" aria-label={`Página do encontro ${enc.nome}`}>
    <button type="button" className="btn-link" onClick={voltar}><ArrowLeft size={14} aria-hidden="true"/> Voltar à lista de encontros</button>
    {renomeando
      ? <form className="ini-form" aria-label={`Renomear ${enc.nome}`} onSubmit={e => { e.preventDefault(); salvar(renomearEncontro(enc, novoNome)); setRenomeando(false); }}>
        <label>Novo nome<input value={novoNome} onChange={e => setNovoNome(e.target.value)} required maxLength={80}/></label>
        <button type="submit" className="btn-secondary">Salvar nome</button><button type="button" className="btn-secondary" onClick={() => setRenomeando(false)}>Cancelar</button></form>
      : <div className="enc-cabecalho">
        <div className="enc-titulo"><h1>{enc.nome}</h1><p className="muted"><span className="enc-estado" data-estado={estado}>{ROTULO_ESTADO[estado]}</span> · {numeroCriaturas} {numeroCriaturas === 1 ? "criatura" : "criaturas"}</p></div>
        <span className="enc-cabecalho-acoes">
          {estado === "preparado" && <button type="button" className="btn-primary" onClick={() => setIniciando("escolha")}>Iniciar encontro</button>}
          {estado === "em_andamento" && <button type="button" className="btn-primary" onClick={concluir}>Concluir encontro</button>}
          {estado === "concluido" && <button type="button" className="btn-primary" onClick={restaurar}>Restaurar encontro</button>}
          {entrega && !selecionando && <button type="button" className="btn-secondary" onClick={() => setSelecionando(true)}>Distribuir tesouro</button>}
          <MenuDeAcoes titulo={enc.nome} rotulo={`Ações de ${enc.nome}`} acoes={acoes}/>
        </span>
      </div>}
    {selecionando && <div className="enc-distribuir-barra" role="status"><span><strong>{nOrigens}</strong> {nOrigens === 1 ? "origem selecionada" : "origens selecionadas"}</span>
      <button type="button" className="btn-link" disabled={!chavesDisponiveis.length} onClick={() => definir(chavesDisponiveis, true)}>Selecionar todas as disponíveis</button>
      <button type="button" className="btn-link" disabled={!nOrigens} onClick={() => setMarcadas(new Set())}>Limpar seleção</button>
      <span className="enc-cabecalho-acoes"><button type="button" className="btn-secondary" onClick={sairDaSelecao}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!escolhidas.length} onClick={() => setContinuar(true)}>Continuar para distribuição ({escolhidas.length})</button></span></div>}
    {continuar && coleta && entrega && <JanelaDistribuicao encontroId={enc.id} linhas={escolhidas} nomeDe={l => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome)} subtitulo={`Recompensas de ${enc.nome}`} origemDe={l => nomeDaOrigem(enc, l)} coleta={coleta} onFechar={() => setContinuar(false)} onConcluido={sairDaSelecao}/>}
    <dl className="enc-numeros">
      <div><dt><Swords size={14} aria-hidden="true"/> Criaturas</dt><dd>{numeroCriaturas}</dd></div>
      <div><dt><Package size={14} aria-hidden="true"/> Recipientes</dt><dd>{recipientes.length + (enc.armazenamentos?.length ?? 0)}</dd></div>
      <div><dt><Gem size={14} aria-hidden="true"/> Tesouro</dt><dd>{disponiveis.length ? "Disponível" : (enc.atual?.loot ?? []).some(l => l.distribuida > 0) && !(enc.atual?.loot ?? []).some(l => restante(l) > 0) ? "Distribuído" : recompensas.length || recipientes.length || vinculados.linhas.length || enc.participantes.some(p => p.loot?.length) ? "Preparado" : "Nenhum"}</dd></div>
    </dl>
    <SecaoRecolhivel titulo="Descrição" rotulo="Descrição do encontro" inicial={!!enc.descricao}>
      {enc.descricao && !editandoDescricao
        ? <div className="enc-narrativa"><p>{enc.descricao}</p><button type="button" className="btn-link" aria-label="Editar descrição" onClick={() => setEditandoDescricao(true)}><Pencil size={14} aria-hidden="true"/></button></div>
        : <>
      <label className="enc-descricao">Descrição<textarea rows={3} maxLength={2000} defaultValue={enc.descricao ?? ""} key={enc.descricao ?? ""} placeholder="O que acontece, onde, como começa…"
        autoFocus={editandoDescricao} onBlur={e => { setEditandoDescricao(false); if (e.target.value.trim() !== (enc.descricao ?? "")) salvar(definirDescricao(enc, e.target.value)); }}/></label>
        </>}
    </SecaoRecolhivel>
    {janela}
    <DistribuirContext.Provider value={pedir}><OrigensContext.Provider value={{ selecionando, marcadas, alternar, definir, indisponiveis }}>
    <CriaturasEncontro enc={enc} salvar={salvar} enviar={enviar} coleta={coleta} onAgir={onAgir}/>
    <div className="enc-duas">
    <div className="enc-coluna">
    <SecaoRecolhivel titulo="Recipientes" abrir={criandoRecipiente || adicionandoOrigem || selecionando} inicial resumo={recipientes.length || undefined}
      acoes={<button type="button" className="btn-secondary" aria-label="Adicionar recipiente" onClick={() => vinculados.disponivel ? setAdicionandoOrigem(true) : setCriandoRecipiente(true)}><Plus size={15} aria-hidden="true"/> Adicionar</button>}>
      {adicionandoOrigem && <AdicionarRecipienteAoEncontro dados={vinculados} enc={enc} salvar={salvar}
        onFechar={() => setAdicionandoOrigem(false)} onPreparar={() => { setAdicionandoOrigem(false); setCriandoRecipiente(true); }}/>}
      <ListaDeRecipientes coleta={coleta} enc={enc} salvar={salvar} criando={criandoRecipiente} onCriado={() => setCriandoRecipiente(false)}
        vinculados={<RecipientesNoEncontro enc={enc} salvar={salvar} dados={vinculados}/>}/>
      {(enc.atual?.loot ?? []).some(l => l.origem.tipo === "recompensa" && l.origem.armazenamentoId) &&
        <details><summary>Histórico de recipientes vinculados</summary><AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}
          filtro={l => l.origem.tipo === "recompensa" && !!l.origem.armazenamentoId}/></details>}
    </SecaoRecolhivel>
    </div>
    <div className="enc-coluna">
    <SecaoRecolhivel titulo="Tesouro geral" resumo={resumoDoTesouro(recompensas)} abrir={selecionando} inicial
      acoes={<><MarcaDeOrigem chave="g" nome="tesouro geral"/><button type="button" className="btn-secondary" aria-label="Editar tesouro geral" onClick={() => setEditandoTesouro(true)}><Pencil size={14} aria-hidden="true"/> Editar</button></>}>
      {!recompensas.length && <p className="muted">Sem itens nem moedas.</p>}
      <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta} semTitulo filtro={l => l.origem.tipo === "recompensa" && !l.origem.armazenamentoId}/>
    </SecaoRecolhivel>
    </div>
    </div>
    </OrigensContext.Provider></DistribuirContext.Provider>
    {editandoTesouro && <Modal titulo="Editar tesouro geral" onFechar={() => setEditandoTesouro(false)} largura={560} sistema="sistema-dnd">
      <LootEditor rotulo="tesouro geral" itens={recompensas} onChange={itens => salvar({ ...enc, recompensas: itens })}/>
    </Modal>}
    {iniciando === "escolha" && <Modal titulo="Iniciar encontro" onFechar={() => setIniciando(undefined)} sistema="sistema-dnd">
      <div className="ini-barra">
        <button type="button" className="btn-primary" disabled={!enc.participantes.length} onClick={() => setIniciando("combate")}><Swords size={15} aria-hidden="true"/> Iniciar com combate</button>
        <button type="button" className="btn-secondary" onClick={() => { salvar(iniciarSemCombate(enc)); setIniciando(undefined); }}>Iniciar sem combate</button>
      </div>
    </Modal>}
    {confirmacao && <Confirmar {...confirmacao} onFechar={() => setConfirmacao(undefined)}/>}
    {iniciando === "combate" && <EnviarAIniciativa enc={enc} ids={enc.participantes.map(p => p.id)} enviar={enviar} onFechar={() => setIniciando(undefined)}/>}
  </section>;
}
