import { ChevronRight, Folder, FolderOpen, type LucideIcon } from "lucide-react";
import { Carregando } from "./Carregando";
import { MenuDeAcoes, type AcaoDeMenu } from "./MenuDeAcoes";
// Explorador de uma lista que já existe (Personagens, Organizações, Documentos): a lista completa fica no painel,
// os nomes na lateral, e o registro escolhido abre no próprio painel. Ctrl/botão do meio continuam abrindo outra aba.
import { lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { registrarPassos } from "../retornoLocal";
import { abrirNoHistorico, avancarNoHistorico, novoHistorico, voltarNoHistorico, type HistoricoDeSelecao } from "./historicoDeSelecao";
import { OrigemAbaContext, useAbrirEmAba } from "../abrirEmAba";
import { useAuth } from "../AuthContext";
import { useUnsaved } from "../unsaved";
import { useCampaigns } from "../CampaignsContext";
import type { TabSpec } from "../workspace";
import { Explorador } from "./Explorador";
import { ListaDeFixados } from "../compendio/fixados";
import { selecoesDe } from "./selecoes";
import { PedidoDeRegistro, SoOConteudo, EVENTO_REVER_REGISTRO, type DetalheRever } from "./pedidoDeRegistro";

const Panel = lazy(() => import("../Panel").then(m => ({ default: m.Panel })));
const mesmoRegistro = (a: unknown, b: unknown) => (typeof a === "string" ? a === b : (a as TabSpec).kind === (b as TabSpec).kind && (a as TabSpec).ref === (b as TabSpec).ref);

/** O registro aberto no painel, lembrado por campanha e por aba, com voltar e avançar próprios. */
export function useRegistroAberto<T = TabSpec>(id: string) {
  const cid = useCampaigns().active?.campaign.id, { client, user } = useAuth(), origem = useContext(OrigemAbaContext), pedido = useContext(PedidoDeRegistro);
  const pedida = pedido?.explorador === id ? pedido.spec : undefined, chave = `${user?.id}:${cid}:${origem}:${id}${pedida ? `:${pedida.ref}` : ""}`;
  const mapa = selecoesDe(client);
  // quem chega pela página de um registro encontra-o selecionado, mesmo que antes tenha escolhido outro nela (o título da aba é o dele);
  // depois de montada vale a escolha feita no explorador
  const chegou = useRef("");
  if (pedida && chegou.current !== chave) { chegou.current = chave; mapa.set(chave, { ...novoHistorico<T>(), atual: pedida as T }); }
  const h = (mapa.get(chave) ?? novoHistorico<T>()) as HistoricoDeSelecao<T>;
  const [, mudou] = useState(0);
  const protecao = useUnsaved();
  // trocar o que está no painel desmonta o editor: com alterações pendentes, pergunta antes
  const mudar = (passo: (h: HistoricoDeSelecao<T>) => HistoricoDeSelecao<T>) => {
    const atual = (mapa.get(chave) ?? novoHistorico<T>()) as HistoricoDeSelecao<T>, novo = passo(atual);
    if (novo === atual) return;
    protecao.guard(origem ? [origem] : "all", () => { mapa.set(chave, novo); mudou(n => n + 1); });
  };
  const agir = useRef(mudar); agir.current = mudar;
  const aPedida = useRef(pedida); aPedida.current = pedida;
  useEffect(() => {
    const rever = (e: Event) => {
      const d = (e as CustomEvent<DetalheRever>).detail, alvo = aPedida.current;
      if (alvo && d.origem === origem && d.ref === alvo.ref) agir.current(x => abrirNoHistorico(x, alvo as T, mesmoRegistro as (a: T, b: T) => boolean));
    };
    window.addEventListener(EVENTO_REVER_REGISTRO, rever); return () => window.removeEventListener(EVENTO_REVER_REGISTRO, rever);
  }, [origem]);
  const temPassado = h.passado.length > 0, temFuturo = h.futuro.length > 0;
  useEffect(() => {
    if (!origem) return;
    return registrarPassos(origem, { voltar: temPassado ? () => agir.current(voltarNoHistorico) : undefined, avancar: temFuturo ? () => agir.current(avancarNoHistorico) : undefined });
  }, [origem, temPassado, temFuturo]);
  return [h.atual, (s: T | undefined) => mudar(x => abrirNoHistorico(x, s, mesmoRegistro as (a: T, b: T) => boolean))] as const;
}

type ItemLateral = { id: string; nome: string; spec: TabSpec };
/** Coleção expansível (grupos de NPCs): a seta só expande, o nome seleciona a coleção e filtra a página principal, os itens abrem o registro. */
export type PastaLateral = { id: string; nome: string; quantidade: number; aberta: boolean; atual?: boolean; nota?: string; itens: ItemLateral[]; acoes?: AcaoDeMenu[]; aoAlternar: () => void; aoEscolher: () => void; aoDireito?: () => void };
export type GrupoLateral = { titulo?: string; itens: ItemLateral[]; pastas?: PastaLateral[]; /** Botão discreto no cabeçalho do grupo (ex.: criar e gerenciar). */ acao?: { rotulo: string; icone: LucideIcon; aoClicar: () => void }; /** Grupo de fixados: pode ser reordenado. */ ordenar?: { mover: (id: string, delta: number) => void; reordenar: (de: string, para: string) => void } };

export function ExploradorDeRegistros({ rotuloLista, listaAtiva = true, aoLista, id, titulo, aberto, abrir, grupos, busca, onBusca, rotuloBusca, criar, onOpenContent, children }: {
  /** Nome contextual do atalho para a lista inteira ("Todos os personagens"). */ rotuloLista?: string;
  /** Falso quando uma coleção da lateral está selecionada: só uma entrada fica destacada. */ listaAtiva?: boolean; /** Chamado ao voltar para a lista inteira. */ aoLista?: () => void;
  id: string; titulo: string; aberto: TabSpec | undefined; abrir: (s: TabSpec | undefined) => void; grupos: GrupoLateral[];
  busca: string; onBusca: (v: string) => void; rotuloBusca: string; criar?: ReactNode; onOpenContent: (s: TabSpec) => void; children: ReactNode;
}) {
  const nav = useAbrirEmAba();
  return <Explorador id={id} titulo={titulo} estreito="principal" aberto={!!aberto} onFechar={() => abrir(undefined)} criar={criar}
    // a lateral não muda de forma ao abrir ou fechar um registro: a busca dela fica sempre no mesmo lugar
    busca={busca} onBusca={onBusca} rotuloBusca={rotuloBusca}
    lateral={<><ul className="explorador-nomes"><li><button type="button" aria-current={aberto || !listaAtiva ? undefined : "true"} onClick={() => { aoLista?.(); abrir(undefined); }}>{rotuloLista ?? `Todos: ${titulo}`}</button></li></ul>{grupos.map((g, i) => (g.itens.length > 0 || !!g.pastas?.length || !!g.acao) && <section key={g.titulo ?? i}>
      {(g.titulo || g.acao) && <div className="explorador-grupo-linha">{g.titulo && <h2 className="explorador-grupo">{g.titulo}</h2>}
        {g.acao && <button type="button" className="explorador-acao-icone" aria-label={g.acao.rotulo} title={g.acao.rotulo} onClick={g.acao.aoClicar}><g.acao.icone size={14} aria-hidden="true"/></button>}</div>}
      {g.pastas && g.pastas.length > 0 && <ul className="explorador-nomes lista-pastas" aria-label={g.titulo}>{g.pastas.map(p => <li key={p.id} className="pasta">
        <div className="pasta-linha" data-atual={p.atual ? "true" : undefined}>
          <button type="button" className="pasta-seta" aria-label={`${p.aberta ? "Recolher" : "Expandir"} ${p.nome}`} aria-expanded={p.aberta} onClick={p.aoAlternar}><ChevronRight size={14} aria-hidden="true" className={p.aberta ? "aberta" : undefined}/></button>
          <button type="button" className="pasta-nome" aria-current={p.atual ? "true" : undefined} onClick={p.aoEscolher} onContextMenu={p.aoDireito ? (e => { e.preventDefault(); p.aoDireito!(); }) : undefined}>
            {p.aberta ? <FolderOpen size={14} aria-hidden="true"/> : <Folder size={14} aria-hidden="true"/>}<span>{p.nome}</span>{p.nota && <small className="muted">{p.nota}</small>}<small className="pasta-qtd" aria-label={`${p.quantidade} integrantes`}>{p.quantidade}</small></button>
          {p.acoes && p.acoes.length > 0 && <MenuDeAcoes rotulo={`Ações de ${p.nome}`} acoes={p.acoes}/>}
        </div>
        {p.aberta && (p.itens.length ? <ul className="pasta-itens">{p.itens.map(x => <li key={x.id}><button type="button" aria-label={`No grupo ${p.nome}: ${x.nome}`} aria-current={aberto?.ref === x.spec.ref ? "true" : undefined}
          onClick={e => { if (!nav.aoClicar(e, x.spec)) abrir(x.spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, x.spec)} onContextMenu={e => nav.aoClicarDireito(e, x.spec)}>{x.nome}</button></li>)}</ul> : <p className="muted pasta-vazia">Nenhum NPC.</p>)}
      </li>)}</ul>}
      {g.ordenar ? <ListaDeFixados rotulo={g.titulo} mover={g.ordenar.mover} reordenar={g.ordenar.reordenar} itens={g.itens.map(x => ({ id: x.id, nome: x.nome, atual: aberto?.ref === x.spec.ref, aoClicar: e => { if (!nav.aoClicar(e, x.spec)) abrir(x.spec); }, aoMeio: e => nav.aoBotaoDoMeio(e, x.spec), aoDireito: e => nav.aoClicarDireito(e, x.spec) }))}/> : <ul className="explorador-nomes">{g.itens.map(x => <li key={x.id}><button type="button" aria-label={`Na lista: ${x.nome}`} aria-current={aberto?.ref === x.spec.ref ? "true" : undefined}
        onClick={e => { if (!nav.aoClicar(e, x.spec)) abrir(x.spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, x.spec)} onContextMenu={e => nav.aoClicarDireito(e, x.spec)}>{x.nome}</button></li>)}</ul>}
    </section>)}</>}>
    {aberto ? <Suspense fallback={<Carregando/>}>
      <SoOConteudo.Provider value={true}><PedidoDeRegistro.Provider value={null}>
        <Panel key={`${aberto.kind}:${aberto.ref}`} kind={aberto.kind} entity={aberto.ref} onOpen={onOpenContent} onOpenContent={onOpenContent}/>
      </PedidoDeRegistro.Provider></SoOConteudo.Provider>
    </Suspense> : children}
  </Explorador>;
}
