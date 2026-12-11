// Grupos de NPCs (0057): listas que o mestre monta como quiser (um NPC pode estar em vários). Não mexem em vínculos de local nem de organização.
// Privado do mestre ou visível aos jogadores; o servidor entrega ao jogador só os grupos liberados e, neles, só os NPCs que ele já conhece.
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { useConfirmar } from "../ui/Confirmar";
import { Modal } from "../ui/Modal";
import { EVENTO_CODEX, useCodexApi, type GrupoDeNpcs, type VisibilidadeDoGrupo } from "./conhecimento";

const EVENTO_GRUPOS = "compendio:grupos-de-npcs";
export const avisarGrupos = () => window.dispatchEvent(new Event(EVENTO_GRUPOS));
export const ROTULO_VISIBILIDADE: Record<VisibilidadeDoGrupo, string> = { mestre: "Privado do mestre", jogadores: "Visível aos jogadores" };

/** Os grupos que o usuário pode ver. `grupos` fica nulo enquanto a migração não existe (a tela esconde o recurso). */
export function useGruposDeNpcs() {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [grupos, setGrupos] = useState<GrupoDeNpcs[] | null>(null);
  const recarregar = useCallback(() => {
    if (!api?.gruposDeNpcs || !cid) { setGrupos(null); return Promise.resolve(); }
    return api.gruposDeNpcs(cid).then(setGrupos, () => { /* mantém o que já havia */ });
  }, [api, cid]);
  useEffect(() => {
    void recarregar();
    window.addEventListener(EVENTO_GRUPOS, recarregar); window.addEventListener(EVENTO_CODEX, recarregar);
    return () => { window.removeEventListener(EVENTO_GRUPOS, recarregar); window.removeEventListener(EVENTO_CODEX, recarregar); };
  }, [recarregar]);
  return { grupos: grupos ?? [], disponivel: grupos !== null, recarregar };
}

const mensagem = (e: unknown) => {
  const t = e instanceof Error ? e.message : "";
  return /nome_repetido/.test(t) ? "Já existe um grupo com este nome." : /nome_invalido/.test(t) ? "Dê ao grupo um nome de até 60 letras." : /limite_de_grupos/.test(t) ? "A campanha chegou ao limite de 50 grupos." : t || "Não foi possível salvar o grupo.";
};
function useAcoes() {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const rodar = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setOcupado(true); setErro("");
    try { const r = await fn(); avisarGrupos(); return r; } catch (e) { setErro(mensagem(e)); } finally { setOcupado(false); }
  };
  return { api, cid: cid ?? "", ocupado, erro, rodar };
}

type Npc = { id: string; nome: string };
const SeletorVisibilidade = ({ valor, aoMudar, rotulo = "Visibilidade do grupo" }: { valor: VisibilidadeDoGrupo; aoMudar: (v: VisibilidadeDoGrupo) => void; rotulo?: string }) =>
  <select aria-label={rotulo} value={valor} onChange={e => aoMudar(e.target.value as VisibilidadeDoGrupo)}>{(Object.keys(ROTULO_VISIBILIDADE) as VisibilidadeDoGrupo[]).map(v => <option key={v} value={v}>{ROTULO_VISIBILIDADE[v]}</option>)}</select>;

/** O mestre cria, renomeia, reorganiza e exclui grupos e escolhe os NPCs de cada um. */
export function JanelaDeGrupos({ npcs, inicial, onFechar }: { npcs: Npc[]; /** Abre já com este grupo selecionado. */ inicial?: string; onFechar: () => void }) {
  const { grupos } = useGruposDeNpcs(), { api, cid, ocupado, erro, rodar } = useAcoes(), [confirmar, pedir] = useConfirmar();
  const [aberto, setAberto] = useState<string | null>(inicial ?? null), [novo, setNovo] = useState(""), [novaVis, setNovaVis] = useState<VisibilidadeDoGrupo>("mestre");
  const [nome, setNome] = useState(""), [vis, setVis] = useState<VisibilidadeDoGrupo>("mestre"), [busca, setBusca] = useState("");
  const atual = grupos.find(g => g.id === aberto);
  useEffect(() => { if (atual) { setNome(atual.name); setVis(atual.visibility); setBusca(""); } }, [atual?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const filtrados = useMemo(() => { const q = busca.trim().toLowerCase(); return npcs.filter(n => !q || n.nome.toLowerCase().includes(q)); }, [npcs, busca]);
  if (!api?.salvarGrupoDeNpcs) return null;
  const criar = () => void rodar(async () => { const id = await api.salvarGrupoDeNpcs!(cid, null, novo, novaVis); setNovo(""); setAberto(id); });
  const mover = (id: string, d: number) => { const ids = grupos.map(g => g.id), de = ids.indexOf(id), para = de + d; if (para < 0 || para >= ids.length) return; ids.splice(para, 0, ids.splice(de, 1)[0]); void rodar(() => api.ordenarGruposDeNpcs!(cid, ids)); };
  const alternar = (g: GrupoDeNpcs, id: string) => void rodar(() => api.integrantesDoGrupo!(cid, g.id, g.members.includes(id) ? g.members.filter(x => x !== id) : [...g.members, id]));
  const excluir = (g: GrupoDeNpcs) => pedir({ titulo: "Excluir grupo", texto: `Excluir o grupo ${g.name}? Os NPCs e seus vínculos não são excluídos.`, acao: "Excluir grupo", perigo: true, fazer: () => { setAberto(null); void rodar(() => api.excluirGrupoDeNpcs!(cid, g.id)); } });
  return <Modal titulo="Grupos de NPCs" largura={720} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<button type="button" className="btn-secondary" onClick={onFechar}>Fechar</button>}>
    {confirmar}
    <div className="cd-form grupos-npc">
      <p className="muted">Grupos só organizam a lista de NPCs: não alteram locais, organizações nem o que cada NPC revela.</p>
      {erro && <Aviso erro t={erro}/>}
      <div className="grupos-novo row">
        <input aria-label="Nome do novo grupo" placeholder="Nome do novo grupo" maxLength={60} value={novo} onChange={e => setNovo(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && novo.trim()) criar(); }}/>
        <SeletorVisibilidade valor={novaVis} aoMudar={setNovaVis} rotulo="Visibilidade do novo grupo"/>
        <button type="button" className="btn-primary" disabled={!novo.trim() || ocupado} onClick={criar}><Plus size={14} aria-hidden="true"/> Criar grupo</button>
      </div>
      {grupos.length === 0 ? <p className="muted">Nenhum grupo ainda. Crie o primeiro quando quiser.</p> : <ul className="grupos-lista" aria-label="Grupos de NPCs">
        {grupos.map((g, i) => <li key={g.id}>
          <button type="button" className="grupos-nome" aria-pressed={g.id === aberto} onClick={() => setAberto(g.id === aberto ? null : g.id)}>
            {g.visibility === "mestre" ? <EyeOff size={14} aria-label="Privado do mestre"/> : <Eye size={14} aria-label="Visível aos jogadores"/>} {g.name} <small className="muted">({g.members.length})</small></button>
          <span className="row">
            <button type="button" className="btn-secondary" aria-label={`Mover ${g.name} para cima`} disabled={i === 0 || ocupado} onClick={() => mover(g.id, -1)}><ArrowUp size={14} aria-hidden="true"/></button>
            <button type="button" className="btn-secondary" aria-label={`Mover ${g.name} para baixo`} disabled={i === grupos.length - 1 || ocupado} onClick={() => mover(g.id, 1)}><ArrowDown size={14} aria-hidden="true"/></button>
          </span>
        </li>)}
      </ul>}
      {atual && <section className="grupos-detalhe" aria-label={`Grupo ${atual.name}`}>
        <div className="row">
          <input aria-label="Nome do grupo" maxLength={60} value={nome} onChange={e => setNome(e.target.value)}/>
          <SeletorVisibilidade valor={vis} aoMudar={setVis}/>
          <button type="button" className="btn-secondary" disabled={ocupado || !nome.trim() || (nome.trim() === atual.name && vis === atual.visibility)} onClick={() => void rodar(() => api.salvarGrupoDeNpcs!(cid, atual.id, nome, vis))}>Salvar grupo</button>
          <button type="button" className="btn-secondary danger" disabled={ocupado} onClick={() => excluir(atual)}><Trash2 size={14} aria-hidden="true"/> Excluir grupo</button>
        </div>
        {vis === "jogadores" && <p className="muted">Os jogadores veem só os NPCs do grupo que já conhecem.</p>}
        <input type="search" aria-label="Buscar NPC para o grupo" placeholder="Buscar NPC…" value={busca} onChange={e => setBusca(e.target.value)}/>
        <ul className="grupos-integrantes" aria-label={`NPCs de ${atual.name}`}>
          {filtrados.map(n => <li key={n.id}><label><input type="checkbox" checked={atual.members.includes(n.id)} disabled={ocupado} onChange={() => alternar(atual, n.id)}/> {n.nome}</label></li>)}
          {!filtrados.length && <li className="muted">Nenhum NPC encontrado.</li>}
        </ul>
      </section>}
    </div>
  </Modal>;
}

/** Os grupos de um NPC: marcar ou desmarcar sem sair da lista. */
export function JanelaDosGruposDoNpc({ npc, onFechar }: { npc: Npc; onFechar: () => void }) {
  const { grupos } = useGruposDeNpcs(), { api, cid, ocupado, erro, rodar } = useAcoes();
  if (!api?.integrantesDoGrupo) return null;
  const alternar = (g: GrupoDeNpcs) => void rodar(() => api.integrantesDoGrupo!(cid, g.id, g.members.includes(npc.id) ? g.members.filter(x => x !== npc.id) : [...g.members, npc.id]));
  return <Modal titulo={`Grupos de ${npc.nome}`} largura={440} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<button type="button" className="btn-secondary" onClick={onFechar}>Fechar</button>}>
    <div className="cd-form">
      {erro && <Aviso erro t={erro}/>}
      {grupos.length === 0 ? <p className="muted">Nenhum grupo criado. Use "Criar grupo de NPCs" na lista de personagens.</p>
        : <ul className="grupos-integrantes" aria-label="Grupos disponíveis">{grupos.map(g => <li key={g.id}><label><input type="checkbox" checked={g.members.includes(npc.id)} disabled={ocupado} onChange={() => alternar(g)}/> {g.name} <small className="muted">{ROTULO_VISIBILIDADE[g.visibility]}</small></label></li>)}</ul>}
    </div>
  </Modal>;
}

/** Criação direta de um grupo: nome e visibilidade; ao criar, quem chamou seleciona o grupo e abre a escolha dos NPCs. */
export function JanelaNovoGrupo({ onCriado, onFechar }: { onCriado: (id: string) => void; onFechar: () => void }) {
  const { api, cid, ocupado, erro, rodar } = useAcoes();
  const [nome, setNome] = useState(""), [vis, setVis] = useState<VisibilidadeDoGrupo>("mestre");
  if (!api?.salvarGrupoDeNpcs) return null;
  const criar = () => void rodar(async () => { const id = await api.salvarGrupoDeNpcs!(cid, null, nome, vis); onFechar(); onCriado(id); });
  return <Modal titulo="Novo grupo" largura={440} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!nome.trim() || ocupado} onClick={criar}>Criar grupo</button></>}>
    <div className="cd-form">
      {erro && <Aviso erro t={erro}/>}
      <label>Nome do grupo<input autoFocus maxLength={60} value={nome} onChange={e => setNome(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && nome.trim()) criar(); }}/></label>
      <label>Visibilidade<SeletorVisibilidade valor={vis} aoMudar={setVis}/></label>
      <p className="muted">Depois de criar, escolha os NPCs do grupo. Grupos não alteram locais nem organizações.</p>
    </div>
  </Modal>;
}
