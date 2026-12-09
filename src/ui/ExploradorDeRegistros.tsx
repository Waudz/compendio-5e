// Explorador de uma lista que já existe (Personagens, Organizações, Documentos): a lista completa fica no painel,
// os nomes na lateral, e o registro escolhido abre no próprio painel. Ctrl/botão do meio continuam abrindo outra aba.
import { lazy, Suspense, useContext, useState, type ReactNode } from "react";
import { OrigemAbaContext, useAbrirEmAba } from "../abrirEmAba";
import { useAuth } from "../AuthContext";
import { useUnsaved } from "../unsaved";
import { useCampaigns } from "../CampaignsContext";
import type { TabSpec } from "../workspace";
import { Explorador } from "./Explorador";

const Panel = lazy(() => import("../Panel").then(m => ({ default: m.Panel })));
// por sessão (cliente), para nada vazar entre contas
const sessoes = new WeakMap<object, Map<string, TabSpec>>(), semConta = {};

/** O registro aberto no painel, lembrado por campanha e por grupo de abas. */
export function useRegistroAberto(id: string) {
  const cid = useCampaigns().active?.campaign.id, { client, user } = useAuth(), origem = useContext(OrigemAbaContext), chave = `${user?.id}:${cid}:${origem}:${id}`;
  let abertos = sessoes.get(client ?? semConta);
  if (!abertos) sessoes.set(client ?? semConta, abertos = new Map());
  const [, mudou] = useState(0);
  const protecao = useUnsaved();
  // trocar o que está no painel desmonta o editor: com alterações pendentes, pergunta antes
  return [abertos.get(chave), (s: TabSpec | undefined) => protecao.guard(origem ? [origem] : "all", () => { if (s) abertos!.set(chave, s); else abertos!.delete(chave); mudou(n => n + 1); })] as const;
}

export type GrupoLateral = { titulo?: string; itens: { id: string; nome: string; spec: TabSpec }[] };

export function ExploradorDeRegistros({ rotuloLista, id, titulo, aberto, abrir, grupos, busca, onBusca, rotuloBusca, criar, onOpenContent, children }: {
  /** Nome contextual do atalho para a lista inteira ("Todos os personagens"). */ rotuloLista?: string;
  id: string; titulo: string; aberto: TabSpec | undefined; abrir: (s: TabSpec | undefined) => void; grupos: GrupoLateral[];
  busca: string; onBusca: (v: string) => void; rotuloBusca: string; criar?: ReactNode; onOpenContent: (s: TabSpec) => void; children: ReactNode;
}) {
  const nav = useAbrirEmAba();
  return <Explorador id={id} titulo={titulo} estreito="principal" aberto={!!aberto} onFechar={() => abrir(undefined)} criar={criar}
    // com a lista no painel, a busca é a dela; a lateral só ganha a sua enquanto um registro ocupa o painel
    busca={busca} onBusca={aberto ? onBusca : undefined} rotuloBusca={rotuloBusca}
    lateral={<><ul className="explorador-nomes"><li><button type="button" aria-current={aberto ? undefined : "true"} onClick={() => abrir(undefined)}>{rotuloLista ?? `Todos: ${titulo}`}</button></li></ul>{grupos.map((g, i) => g.itens.length > 0 && <section key={g.titulo ?? i}>
      {g.titulo && <h2 className="explorador-grupo">{g.titulo}</h2>}
      <ul className="explorador-nomes">{g.itens.map(x => <li key={x.id}><button type="button" aria-label={`Na lista: ${x.nome}`} aria-current={aberto?.ref === x.spec.ref ? "true" : undefined}
        onClick={e => { if (!nav.aoClicar(e, x.spec)) abrir(x.spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, x.spec)} onContextMenu={e => nav.aoClicarDireito(e, x.spec)}>{x.nome}</button></li>)}</ul>
    </section>)}</>}>
    {aberto ? <Suspense fallback={<div className="content"><p role="status">Carregando…</p></div>}>
      <Panel key={`${aberto.kind}:${aberto.ref}`} kind={aberto.kind} entity={aberto.ref} onOpen={onOpenContent} onOpenContent={onOpenContent}/>
    </Suspense> : children}
  </Explorador>;
}
