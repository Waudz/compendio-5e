// Grupos de NPCs (0057): listas que o mestre monta como quiser (um NPC pode estar em vários). Não mexem em vínculos de local nem de organização.
// Privado do mestre ou visível aos jogadores; o servidor entrega ao jogador só os grupos liberados e, neles, só os NPCs que ele já conhece.
import { focoAutomatico } from "../ui/focoAutomatico";
import { ArrowDown, ArrowUp, EyeOff, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { useConfirmar } from "../ui/Confirmar";
import { Modal } from "../ui/Modal";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { ImagemLinha } from "./ComponentesCategoria";
import { pesquisarRegistros } from "./SeletorRegistro";
import type { LinhaCompendio } from "./consulta";
import "./gruposDeNpcs.css";
import { EVENTO_CODEX, useCodexApi, useConhecimento, type GrupoDeNpcs, type VisibilidadeDoGrupo } from "./conhecimento";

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

/** Nome e visibilidade de um grupo novo: o mesmo formulário em todo ponto de criação. */
function CamposDoNovoGrupo({ nome, aoNome, vis, aoVis, aoEnter, rotuloNome = "Nome do novo vínculo", rotuloVis = "Visibilidade do novo vínculo", autoFocus }: {
  nome: string; aoNome: (v: string) => void; vis: VisibilidadeDoGrupo; aoVis: (v: VisibilidadeDoGrupo) => void; aoEnter?: () => void; rotuloNome?: string; rotuloVis?: string; autoFocus?: boolean;
}) {
  return <>
    <label>{rotuloNome}<input autoFocus={autoFocus} maxLength={60} placeholder="Ex.: Taverna do Barril Partido" value={nome} onChange={e => aoNome(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && nome.trim()) aoEnter?.(); }}/></label>
    <label>{rotuloVis}<SeletorVisibilidade valor={vis} aoMudar={aoVis} rotulo={rotuloVis}/></label>
  </>;
}

const IconeDeVisibilidade = ({ vis }: { vis: VisibilidadeDoGrupo }) => vis === "mestre"
  ? <span className="grupo-privado" title="Privado do mestre: os jogadores não veem este grupo" role="img" aria-label="Privado do mestre"><EyeOff size={13} aria-hidden="true"/></span> : null;

function LinhaDeNpc({ linha, acao }: { linha: LinhaCompendio; acao?: React.ReactNode }) {
  return <div className="grupo-npc"><span className="grupo-npc-retrato"><ImagemLinha row={linha} size={36}/></span>
    <span className="grupo-npc-texto"><strong title={linha.title}>{linha.title}</strong>{linha.subtitle && <small title={linha.subtitle}>{linha.subtitle}</small>}</span>{acao}</div>;
}

/** Seletor pesquisável, de seleção múltipla, dos NPCs que ainda não estão no grupo. */
function SeletorDeNpcsDoGrupo({ titulo, candidatos, onAdicionar, onFechar }: { titulo: string; candidatos: LinhaCompendio[]; onAdicionar: (ids: string[]) => void; onFechar: () => void }) {
  const [busca, setBusca] = useState(""), [marcados, setMarcados] = useState<string[]>([]), [limite, setLimite] = useState(40);
  useEffect(() => setLimite(40), [busca]);
  const achados = useMemo(() => pesquisarRegistros(candidatos, busca), [candidatos, busca]);
  const alternar = (id: string) => setMarcados(m => m.includes(id) ? m.filter(x => x !== id) : [...m, id]);
  return <Modal titulo={titulo} largura={480} sistema="sistema-dnd" onFechar={onFechar} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!marcados.length} onClick={() => { onAdicionar(marcados); onFechar(); }}>Adicionar{marcados.length ? ` (${marcados.length})` : ""}</button></>}>
    <div className="cd-form">
      <input type="search" autoFocus={focoAutomatico} aria-label="Buscar NPC" placeholder="Buscar NPC…" value={busca} onChange={e => setBusca(e.target.value)}/>
      <ul className="grupo-seletor" aria-label="NPCs disponíveis">
        {achados.slice(0, limite).map(n => <li key={n.id}><label><input type="checkbox" checked={marcados.includes(n.id)} onChange={() => alternar(n.id)}/><LinhaDeNpc linha={n}/></label></li>)}
        {!achados.length && <li className="muted">{candidatos.length ? "Nenhum NPC com esse nome." : "Todos os NPCs já estão neste grupo."}</li>}
      </ul>
      {achados.length > limite && <button type="button" className="btn-link" onClick={() => setLimite(l => l + 40)}>Mostrar mais ({achados.length - limite})</button>}
    </div>
  </Modal>;
}

type Rascunho = { nome: string; vis: VisibilidadeDoGrupo; membros: string[] };

/** O mestre cria, renomeia, reorganiza e exclui grupos e escolhe os NPCs de cada um.
 *  Duas colunas: grupos à esquerda, o grupo escolhido à direita. Nome, visibilidade e integrantes são um rascunho até "Salvar". */
export function JanelaDeGrupos({ npcs, inicial, onFechar }: { npcs: LinhaCompendio[]; /** Abre já com este grupo selecionado. */ inicial?: string; onFechar: () => void }) {
  const { grupos } = useGruposDeNpcs(), { api, cid, ocupado, erro, rodar } = useAcoes(), [confirmar, pedir] = useConfirmar();
  const registros = useConhecimento().items.filter(e => e.category === "location" || e.category === "organization").sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  const [aberto, setAberto] = useState<string | null>(inicial ?? null), [criando, setCriando] = useState(false), [novo, setNovo] = useState(""), [novaVis, setNovaVis] = useState<VisibilidadeDoGrupo>("mestre");
  const [rascunhos, setRascunhos] = useState<Record<string, Rascunho>>({}), [adicionando, setAdicionando] = useState(false), [arrastando, setArrastando] = useState<string | null>(null);
  const porId = useMemo(() => new Map(npcs.map(n => [n.id, n])), [npcs]);
  const atual = grupos.find(g => g.id === aberto) ?? (aberto ? undefined : grupos[0]);
  const rasc = (g: GrupoDeNpcs): Rascunho => rascunhos[g.id] ?? { nome: g.name, vis: g.visibility, membros: g.members };
  const sujo = (g: GrupoDeNpcs) => { const r = rascunhos[g.id]; return !!r && (r.nome.trim() !== g.name || r.vis !== g.visibility || r.membros.length !== g.members.length || r.membros.some(m => !g.members.includes(m))); };
  const editar = (g: GrupoDeNpcs, parcial: Partial<Rascunho>) => setRascunhos(r => ({ ...r, [g.id]: { ...rasc(g), ...r[g.id], ...parcial } }));
  if (!api?.salvarGrupoDeNpcs) return null;
  const criar = () => void rodar(async () => { const id = await api.salvarGrupoDeNpcs!(cid, null, novo, novaVis); setNovo(""); setCriando(false); setAberto(id); });
  const ordenar = (ids: string[]) => void rodar(() => api.ordenarGruposDeNpcs!(cid, ids));
  const mover = (id: string, d: number) => { const ids = grupos.map(g => g.id), de = ids.indexOf(id), para = de + d; if (para < 0 || para >= ids.length) return; ids.splice(para, 0, ids.splice(de, 1)[0]); ordenar(ids); };
  const soltar = (alvo: string) => { if (!arrastando || arrastando === alvo) return; const ids = grupos.map(g => g.id); ids.splice(ids.indexOf(alvo), 0, ids.splice(ids.indexOf(arrastando), 1)[0]); setArrastando(null); ordenar(ids); };
  const excluir = (g: GrupoDeNpcs) => pedir({ titulo: "Excluir vínculo", texto: `Excluir o vínculo ${g.name}? Os NPCs e seus vínculos não são excluídos.`, acao: "Excluir vínculo", perigo: true, fazer: () => { setAberto(null); setRascunhos(r => { const { [g.id]: _, ...resto } = r; return resto; }); void rodar(() => api.excluirGrupoDeNpcs!(cid, g.id)); } });
  const pendentes = grupos.filter(sujo);
  const salvar = () => void rodar(async () => {
    for (const g of pendentes) {
      const r = rascunhos[g.id];
      if (r.nome.trim() !== g.name || r.vis !== g.visibility) await api.salvarGrupoDeNpcs!(cid, g.id, r.nome, r.vis);
      if (r.membros.length !== g.members.length || r.membros.some(m => !g.members.includes(m))) await api.integrantesDoGrupo!(cid, g.id, r.membros);
    }
    setRascunhos({}); onFechar();
  });
  const r = atual ? rasc(atual) : null;
  const candidatos = atual && r ? npcs.filter(n => !r.membros.includes(n.id)).sort((a, b) => a.title.localeCompare(b.title, "pt-BR")) : [];
  return <Modal titulo="Gerenciar vínculos" largura={880} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={ocupado || !pendentes.length || pendentes.some(g => !rascunhos[g.id].nome.trim())} onClick={salvar}>Salvar{pendentes.length ? ` (${pendentes.length})` : ""}</button></>}>
    {confirmar}
    <div className="grupos-janela">
      <aside className="grupos-coluna" aria-label="Vínculos">
        <div className="grupos-coluna-topo"><h3>Vínculos</h3><button type="button" className="btn-secondary" aria-expanded={criando} onClick={() => setCriando(c => !c)}><Plus size={14} aria-hidden="true"/> Novo vínculo</button></div>
        {criando && <div className="cd-form grupos-novo">
          <CamposDoNovoGrupo nome={novo} aoNome={setNovo} vis={novaVis} aoVis={setNovaVis} aoEnter={criar} autoFocus={focoAutomatico}/>
          <div className="row"><button type="button" className="btn-secondary" onClick={() => setCriando(false)}>Cancelar</button><button type="button" className="btn-primary" disabled={!novo.trim() || ocupado} onClick={criar}>Criar vínculo</button></div>
        </div>}
        {grupos.length === 0 ? <p className="muted">Nenhum vínculo ainda. Use Novo vínculo para criar o primeiro.</p> : <ul className="grupos-lista" aria-label="Vínculos dos NPCs">
          {grupos.map((g, i) => <li key={g.id} className={(g.id === atual?.id ? "ativo " : "") + (arrastando === g.id ? "arrastando" : "")} draggable onDragStart={() => setArrastando(g.id)} onDragEnd={() => setArrastando(null)} onDragOver={e => { if (arrastando) e.preventDefault(); }} onDrop={() => soltar(g.id)}>
            <button type="button" className="grupos-nome" aria-pressed={g.id === atual?.id} title={rasc(g).nome} onClick={() => setAberto(g.id)}>
              <span className="grupos-nome-texto">{rasc(g).nome}{sujo(g) && <i className="grupo-sujo" aria-label="Alterações não salvas"> •</i>}</span>
              <IconeDeVisibilidade vis={rasc(g).vis}/><small className="muted" aria-label={`${rasc(g).membros.length} integrantes`}>{rasc(g).membros.length}</small></button>
            <MenuDeAcoes rotulo={`Ações de ${g.name}`} acoes={[
              { rotulo: "Mover para cima", icone: ArrowUp, acao: () => mover(g.id, -1), desabilitada: i === 0 },
              { rotulo: "Mover para baixo", icone: ArrowDown, acao: () => mover(g.id, 1), desabilitada: i === grupos.length - 1 },
              { rotulo: "Excluir vínculo", icone: Trash2, perigo: true, separa: true, acao: () => excluir(g) }]}/>
          </li>)}
        </ul>}
      </aside>
      <section className="grupos-detalhe" aria-label={atual ? `Vínculo ${atual.name}` : "Vínculo"}>
        {erro && <Aviso erro t={erro}/>}
        {!atual || !r ? <p className="muted">Selecione um vínculo ou crie um novo.</p> : <>
          <header className="grupos-detalhe-topo"><h3 title={r.nome}>{r.nome || "Sem nome"}</h3>
            <MenuDeAcoes rotulo="Ações do grupo" acoes={[{ rotulo: "Excluir vínculo", icone: Trash2, perigo: true, acao: () => excluir(atual) }]}/></header>
          <div className="cd-form grupos-campos">
            <label>Nome do vínculo<input maxLength={60} value={r.nome} onChange={e => editar(atual, { nome: e.target.value })}/></label>
            <label>Visibilidade<SeletorVisibilidade valor={r.vis} aoMudar={v => editar(atual, { vis: v })}/></label>
            {api.ligarGrupoAoRegistro && <label>Ligado a<select value={atual.record ?? ""} disabled={ocupado} onChange={e => void rodar(() => api.ligarGrupoAoRegistro!(cid, atual.id, e.target.value || null))}>
              <option value="">Nenhum (nome livre)</option>{registros.map(x => <option key={x.id} value={x.id}>{x.title} ({x.category === "location" ? "local" : "organização"})</option>)}</select></label>}
          </div>
          {r.vis === "jogadores" && <p className="muted">Os jogadores veem só os NPCs do grupo que já conhecem.</p>}
          <div className="grupos-integrantes-topo"><h4>Integrantes <small className="muted">({r.membros.length})</small></h4>
            <button type="button" className="btn-secondary" disabled={ocupado} onClick={() => setAdicionando(true)}><Plus size={14} aria-hidden="true"/> Adicionar</button></div>
          <ul className="grupos-integrantes" aria-label={`Integrantes de ${atual.name}`}>
            {r.membros.map(id => ({ id, linha: porId.get(id) })).filter((x): x is { id: string; linha: LinhaCompendio } => !!x.linha).sort((a, b) => a.linha.title.localeCompare(b.linha.title, "pt-BR")).map(({ id, linha }) =>
              <li key={id}><LinhaDeNpc linha={linha} acao={<button type="button" className="btn-secondary grupo-remover" aria-label={`Remover ${linha.title} do grupo`} title="Remover do grupo" onClick={() => editar(atual, { membros: r.membros.filter(m => m !== id) })}><X size={14} aria-hidden="true"/></button>}/></li>)}
            {!r.membros.length && <li className="muted">Nenhum integrante ainda. Use Adicionar para escolher NPCs.</li>}
          </ul>
        </>}
      </section>
    </div>
    {adicionando && atual && r && <SeletorDeNpcsDoGrupo titulo={`Adicionar a ${r.nome || atual.name}`} candidatos={candidatos} onFechar={() => setAdicionando(false)} onAdicionar={ids => editar(atual, { membros: [...r.membros, ...ids.filter(x => !r.membros.includes(x))] })}/>}
  </Modal>;
}

/** "Vínculo": o NPC tem um só (cidade, organização ou nome livre). Escolher outro move o NPC; "Sem vínculo" o tira; também dá para criar um novo já com o NPC. */
export function JanelaDosGruposDoNpc({ npc, onFechar }: { npc: Npc; onFechar: () => void }) {
  const { grupos } = useGruposDeNpcs(), { api, cid, ocupado, erro, rodar } = useAcoes();
  const atualId = grupos.find(g => g.members.includes(npc.id))?.id ?? "";
  const [escolha, setEscolha] = useState<string | null>(null), [criando, setCriando] = useState(false), [nome, setNome] = useState(""), [vis, setVis] = useState<VisibilidadeDoGrupo>("mestre");
  if (!api?.integrantesDoGrupo || !api.salvarGrupoDeNpcs) return null;
  const sel = escolha ?? atualId, novo = criando && !!nome.trim(), mudou = sel !== atualId;
  const salvar = () => void rodar(async () => {
    if (novo) { const id = await api.salvarGrupoDeNpcs!(cid, null, nome, vis); await api.integrantesDoGrupo!(cid, id, [npc.id]); }
    else if (sel) { const g = grupos.find(x => x.id === sel); if (g && !g.members.includes(npc.id)) await api.integrantesDoGrupo!(cid, g.id, [...g.members, npc.id]); }
    else { const g = grupos.find(x => x.id === atualId); if (g) await api.integrantesDoGrupo!(cid, g.id, g.members.filter(x => x !== npc.id)); }
    onFechar();
  });
  return <Modal titulo={`Vínculo de ${npc.nome}`} largura={440} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={ocupado || (!mudou && !novo)} onClick={salvar}>Salvar</button></>}>
    <div className="cd-form">
      {erro && <Aviso erro t={erro}/>}
      <ul className="grupos-integrantes grupos-marcar" aria-label="Vínculos disponíveis">
        <li><label><input type="radio" name="vinculo" checked={!criando && sel === ""} disabled={ocupado} onChange={() => { setCriando(false); setEscolha(""); }}/> Sem vínculo</label></li>
        {grupos.map(g => <li key={g.id}><label><input type="radio" name="vinculo" checked={!criando && sel === g.id} disabled={ocupado} onChange={() => { setCriando(false); setEscolha(g.id); }}/> <span>{g.name}</span> {g.visibility === "mestre" && <small className="muted">privado</small>}</label></li>)}
      </ul>
      {!criando ? <button type="button" className="btn-secondary" onClick={() => setCriando(true)}><Plus size={14} aria-hidden="true"/> Criar novo vínculo</button>
        : <fieldset className="grupos-novo"><legend>Novo vínculo</legend>
          <CamposDoNovoGrupo nome={nome} aoNome={setNome} vis={vis} aoVis={setVis} rotuloNome="Nome do novo vínculo" rotuloVis="Visibilidade do novo vínculo" autoFocus={focoAutomatico}/>
          <p className="muted">{npc.nome} entra automaticamente no vínculo novo e sai do anterior.</p></fieldset>}
    </div>
  </Modal>;
}

/** Criação direta de um grupo: nome e visibilidade; ao criar, quem chamou seleciona o grupo e abre a escolha dos NPCs. */
export function JanelaNovoGrupo({ onCriado, onFechar }: { onCriado: (id: string) => void; onFechar: () => void }) {
  const { api, cid, ocupado, erro, rodar } = useAcoes();
  const [nome, setNome] = useState(""), [vis, setVis] = useState<VisibilidadeDoGrupo>("mestre");
  if (!api?.salvarGrupoDeNpcs) return null;
  const criar = () => void rodar(async () => { const id = await api.salvarGrupoDeNpcs!(cid, null, nome, vis); onFechar(); onCriado(id); });
  return <Modal titulo="Novo vínculo" largura={440} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!nome.trim() || ocupado} onClick={criar}>Criar vínculo</button></>}>
    <div className="cd-form">
      {erro && <Aviso erro t={erro}/>}
      <CamposDoNovoGrupo nome={nome} aoNome={setNome} vis={vis} aoVis={setVis} aoEnter={criar} rotuloNome="Nome do vínculo" rotuloVis="Visibilidade" autoFocus={focoAutomatico}/>
      <p className="muted">Depois de criar, escolha os NPCs. Cada NPC tem um só vínculo.</p>
    </div>
  </Modal>;
}
