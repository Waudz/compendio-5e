// Diário: lista de registros de sessão (mestre: rascunhos e publicados; jogador: só publicados) e página de cada registro.
// A mesma página (`RegistroPagina`) edita as cenas do Planejamento. O Diário é redigido manualmente pelo mestre; nada é resumido nem publicado sozinho.
import { ChevronLeft, ChevronRight, ListOrdered, Lock, Share2, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BlocosComReferencias, MencoesDoTexto, semReferencias, useCitaveis } from "./compendio/referencias";
import { normalizar } from "./catalogue/nucleo/busca";
import { Confirmar } from "./ui/Confirmar";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { useAutossalvar } from "./useAutossalvar";
import "./anotacoes.css";
import { Explorador } from "./ui/Explorador";
import { useAbrirEmAba } from "./abrirEmAba";
import { VinculosDoDiario } from "./compendio/VinculosDoDiario";
import { ConflitoAviso } from "./ConflitoAviso";
import { useAuth } from "./AuthContext";
import { Nota } from "./Anotacoes";
import { useCampaigns } from "./CampaignsContext";
import { EditorLazy } from "./EditorLazy";
import { HARPTOS_MESES, formatarDataHarptos, previaTexto, resumirTexto, type BlocoTexto, type DataHarptos } from "./inicio";
import { dataSessao, ordenarDiario, publicado, validarTitulo, type Registro } from "./registros";
import { useRegistros } from "./RegistrosContext";
import { avisarRegistros, novaOrigem, publicarExclusao, publicarRegistro, registrarTitulo, useSincronia, useVersaoRegistros } from "./registrosStore";
import { useUnsavedGuard } from "./unsaved";
import type { TabSpec } from "./workspace";

export const Aviso = ({ t, erro, onRetry }: { t: string; erro?: boolean; onRetry?: () => void }) =>
  <div className={erro ? "notice err" : "notice"} role={erro ? "alert" : "status"}>{t}{onRetry && <> <button className="btn-link" onClick={onRetry}>Tentar de novo</button></>}</div>;

/** Quem vê a entrada: só o mestre (Privado) ou todos os jogadores da campanha (Compartilhado). */
export function Visibilidade({ compartilhada }: { compartilhada: boolean }) {
  const Icone = compartilhada ? Share2 : Lock, ajuda = compartilhada ? "Todos os jogadores da campanha podem ver" : "Somente o mestre pode ver";
  return <span className={compartilhada ? "badge on diario-visibilidade" : "badge diario-visibilidade"} title={ajuda}><Icone size={12} aria-hidden="true"/> {compartilhada ? "Compartilhado" : "Privado"}<span className="sr-only">: {ajuda}</span></span>;
}

/** Pedido de abrir um registro já em edição (menu "Editar" e registro novo). */
const emEdicao = new Set<string>();
export const pedirEdicao = (id: string) => { emEdicao.add(id); window.dispatchEvent(new CustomEvent("compendio:editar-registro", { detail: id })); };

export function DiarioPanel({onOpenContent}: { onOpenContent: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), v = useVersaoRegistros();
  const [busca, setBusca] = useState(""), [filtro, setFiltro] = useState("todos"), [sel, setSel] = useState<{ cid: string; id: string }>(), [excluindo, setExcluindo] = useState<Registro>();
  const [lista, setLista] = useState<Registro[] | null>(null), [erro, setErro] = useState<string | null>(null), [busy, setBusy] = useState(false), [tentativa, setTentativa] = useState(0);
  const cid = active?.campaign.id, mestre = active?.role === "mestre", aberto = sel && sel.cid === cid ? sel.id : undefined, { aoClicarDireito, aoClicar, aoBotaoDoMeio } = useAbrirEmAba();
  useEffect(() => {
    if (!api || !cid) return; let vivo = true; setLista(null);
    api.list(cid, "diary").then(r => { if (!vivo) return; if (r.ok) { setLista(ordenarDiario(r.data)); setErro(null); } else setErro(r.error); });
    return () => { vivo = false; };
  }, [api, cid, v, tentativa]);
  if (!active) return <div className="content"><h1>Diário</h1><Aviso t="O Diário pertence a uma campanha. Escolha uma campanha ativa na barra lateral."/></div>;
  if (!api) return <div className="content"><h1>Diário</h1><Aviso t="Conta necessária para usar o Diário."/></div>;
  const novo = async () => {
    if (busy || !cid) return; setBusy(true);
    const r = await api.create({ kind: "diary", campaignId: cid, title: "Nova sessão", visibility: "private", meta: {} });
    setBusy(false);
    if (!r.ok) { setErro(r.error); return; }
    pedirEdicao(r.data.id); avisarRegistros(); setSel({ cid, id: r.data.id });
  };
  const mudarPublicacao = async (r: Registro) => {
    const x = await api.update(r.id, r.version, { visibility: publicado(r) ? "private" : "campaign" });
    if (!x.ok) { setErro(x.error); return; }
    publicarRegistro(x.data, ""); avisarRegistros(); setTentativa(n => n + 1);
  };
  const alvo = normalizar(busca.trim());
  const vistos = lista?.filter(r => (filtro === "todos" || publicado(r) === (filtro === "publicados")) && (!alvo || normalizar(`${r.title} ${semReferencias(previaTexto(r.content, 2000, " ") ?? "")}`).includes(alvo)));
  // as entradas abrem no painel; só pedidos para outros registros seguem a navegação comum
  const abrirAqui = (s: TabSpec) => {
    if (s.kind === "secao" && s.ref === "diario") setSel(undefined);
    else if (s.kind === "documento" && lista?.some(r => r.id === s.ref)) setSel({ cid: cid!, id: s.ref });
    else onOpenContent(s);
  };
  const listaJsx = <>
    {mestre && <div className="diario-filtro" role="group" aria-label="Filtrar por visibilidade">{([["todos", "Todas as entradas"], ["rascunhos", "Privadas"], ["publicados", "Compartilhadas"]] as const).map(([v, r]) => <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>}
    {erro && <Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/>}
    {!lista && !erro && <p role="status" className="muted">Carregando o Diário…</p>}
    {lista && lista.length === 0 && <p className="muted" data-testid="diario-lista-vazia">{mestre ? "Nenhum registro ainda. Crie o primeiro registro de sessão." : "O mestre ainda não publicou registros."}</p>}
    {lista && lista.length > 0 && !vistos?.length && <p className="muted">Nenhum resultado.</p>}
    <ul className="registro-lista">{vistos?.map(r => {
      const d = formatarDataHarptos(dataSessao(r)), t = semReferencias(previaTexto(r.content, 500, "\n") ?? "");
      const spec = { kind: "documento" as const, ref: r.id, title: r.title };
      return <li key={r.id} className={`registro-linha${aberto === r.id ? " selecionada" : ""}`}><button className="registro-item" aria-current={aberto === r.id ? "true" : undefined} onClick={e => { if (!aoClicar(e, spec)) setSel({ cid: cid!, id: r.id }); }} onAuxClick={e => aoBotaoDoMeio(e, spec)} onContextMenu={e => aoClicarDireito(e, spec)}>
        <strong>{r.title}</strong>
        <span className="muted">{d ?? "Sem data de sessão"}{mestre && <Visibilidade compartilhada={publicado(r)}/>}</span>
        {t && <span className="registro-previa">{resumirTexto(t, 80)}</span>}</button>
        {mestre && <MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => { pedirEdicao(r.id); setSel({ cid: cid!, id: r.id }); } },
          { rotulo: publicado(r) ? "Tornar privado" : "Compartilhar com os jogadores", icone: publicado(r) ? Lock : Share2, acao: () => void mudarPublicacao(r) },
          { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setExcluindo(r) }]}/>}
      </li>;
    })}</ul>
  </>;
  return <Explorador id="diario" testid="diario" titulo="Diário" busca={busca} onBusca={setBusca} rotuloBusca="Buscar no Diário"
    aberto={!!aberto} onFechar={() => setSel(undefined)} lateral={listaJsx}
    criar={mestre ? <button type="button" className="icon" aria-label="Novo registro" title="Novo registro" onClick={novo} disabled={busy}><Plus size={16} aria-hidden="true"/></button> : undefined}>
    {aberto ? <RegistroPagina key={aberto} id={aberto} onOpenContent={abrirAqui}/>
      : <div className="content diario"><div className="explorador-vazio"><NotebookPen size={30} aria-hidden="true"/><p>Selecione um registro para começar.</p>
        {mestre && <button type="button" className="btn-secondary" onClick={novo} disabled={busy}>Criar registro</button>}</div></div>}
    {excluindo && <Confirmar titulo="Excluir registro" texto={`Excluir "${excluindo.title}" do Diário?`} acao="Excluir" perigo onFechar={() => setExcluindo(undefined)}
      fazer={async () => { const x = await api.remove(excluindo.id); if (!x.ok) setErro(x.error); else { publicarExclusao(excluindo.id, ""); if (aberto === excluindo.id) setSel(undefined); setTentativa(n => n + 1); } }}/>}
  </Explorador>;
}

/** Entradas anterior/seguinte e volta à lista: a mesma leitura no desktop e no celular, só as que a pessoa pode ver. */
function NavegacaoDoDiario({ atual, campaignId, mestre, onOpenContent }: { atual: string; campaignId: string; mestre: boolean; onOpenContent: (s: TabSpec) => void }) {
  const api = useRegistros(), v = useVersaoRegistros();
  const [lista, setLista] = useState<Registro[] | null>(null);
  useEffect(() => {
    if (!api) return; let vivo = true;
    api.list(campaignId, "diary").then(r => { if (vivo && r.ok) setLista(ordenarDiario(r.data).filter(x => mestre || publicado(x))); });
    return () => { vivo = false; };
  }, [api, campaignId, mestre, v]);
  if (!lista || lista.length < 2) return lista ? <nav className="diario-nav" aria-label="Navegação do Diário"><button type="button" className="btn-secondary" onClick={() => onOpenContent({ kind: "secao", ref: "diario", title: "Diário" })}><ListOrdered size={15} aria-hidden="true"/> Todas as entradas</button></nav> : null;
  const i = lista.findIndex(x => x.id === atual), mais = i > 0 ? lista[i - 1] : undefined, menos = i >= 0 && i < lista.length - 1 ? lista[i + 1] : undefined;
  const abrir = (r: Registro) => onOpenContent({ kind: "documento", ref: r.id, title: r.title });
  return <nav className="diario-nav" aria-label="Navegação do Diário">
    <button type="button" className="btn-secondary" disabled={!menos} onClick={() => menos && abrir(menos)} title={menos?.title}><ChevronLeft size={15} aria-hidden="true"/> Entrada anterior</button>
    <button type="button" className="btn-secondary" onClick={() => onOpenContent({ kind: "secao", ref: "diario", title: "Diário" })}><ListOrdered size={15} aria-hidden="true"/> Todas as entradas</button>
    <button type="button" className="btn-secondary" disabled={!mais} onClick={() => mais && abrir(mais)} title={mais?.title}>Entrada seguinte <ChevronRight size={15} aria-hidden="true"/></button>
  </nav>;
}

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
const dataTxt = (r: Registro) => { const d = dataSessao(r); return d ? `${d.dia}|${d.mes}|${d.ano}` : "||"; };

/** Página de um registro (aba `documento:<id>`): diário ou cena. Mestre edita; jogador só lê o diário publicado. */
export function RegistroPagina({ id, tabId, onOpenContent }: { id: string; tabId?: string; onOpenContent?: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), { user } = useAuth();
  const origem = useRef(novaOrigem()).current;
  const [reg, setReg] = useState<Registro | null | undefined>(undefined), [erro, setErro] = useState<string | null>(null), [tentativa, setTentativa] = useState(0);
  const [titulo, setTitulo] = useState(""), [dia, setDia] = useState(""), [mes, setMes] = useState(""), [ano, setAno] = useState("");
  const [blocos, setBlocos] = useState<BlocoTexto[]>([]), [editou, setEditou] = useState(false), [chaveEditor, setChaveEditor] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false), [confirmar, setConfirmar] = useState(false);
  const mestre = active?.role === "mestre";
  const [editando, setEditando] = useState(() => emEdicao.has(id));
  const citaveis = useCitaveis(id);
  useEffect(() => {
    emEdicao.delete(id);
    const f = (e: Event) => { if ((e as CustomEvent).detail === id) { emEdicao.delete(id); setEditando(true); } };
    window.addEventListener("compendio:editar-registro", f); return () => window.removeEventListener("compendio:editar-registro", f);
  }, [id]);
  const aplicar = useCallback((r: Registro) => {
    setReg(r); registrarTitulo(id, r.title); setTitulo(r.title); setBlocos(r.content); setEditou(false);
    const d = dataSessao(r); setDia(d ? String(d.dia) : ""); setMes(d ? String(d.mes) : ""); setAno(d ? String(d.ano) : "");
  }, [id]);
  useEffect(() => {
    if (!api) return; let vivo = true;
    api.get(id).then(r => { if (!vivo) return; if (!r.ok) { setErro(r.error); return; } setErro(null); if (r.data) { aplicar(r.data); setChaveEditor(k => k + 1); } else setReg(null); });
    return () => { vivo = false; };
  }, [api, id, aplicar, tentativa]);

  const diario = reg?.kind === "diary";
  const sujo = !!reg && mestre && (editou || titulo !== reg.title || `${dia}|${mes}|${ano}` !== dataTxt(reg));
  useUnsavedGuard(tabId ?? `documento:${id}`, sujo);
  const sinc = useSincronia({ id, versao: reg?.version ?? 0, sujo, origem,
    aoRemoto: r => { aplicar(r); setChaveEditor(k => k + 1); },       // sem alterações locais: troca pelo dado salvo em outro lugar, sem F5
    aoExcluido: () => setReg(null),
    aoManter: r => setReg(x => x ? { ...x, version: r.version } : x) });   // mantém o que o usuário digitou; só passa a basear-se na versão nova

  // o texto salva sozinho (rascunho ou publicado); publicar e despublicar são ações separadas e nunca acontecem ao salvar
  const automatico = useAutossalvar(!!api && !!reg && diario && mestre && editando && sujo && !sinc.conflito && !validarTitulo(titulo), [titulo, blocos, dia, mes, ano], async () => {
    const data = { dia: num(dia), mes: num(mes), ano: num(ano) }, vazia = !dia.trim() && !mes.trim() && !ano.trim();
    if (!vazia && !formatarDataHarptos(data)) return false;
    const { sessao: _antiga, ...resto } = reg!.meta as { sessao?: unknown };
    const r = await api!.update(reg!.id, reg!.version, { title: titulo, content: blocos, meta: vazia ? resto : { ...resto, sessao: data } });
    return r.ok ? r.data : false;
  }, (r, atual) => { publicarRegistro(r, origem); if (atual) aplicar(r); else setReg(r); });

  if (!api) return <div className="content"><Aviso t="Conta necessária."/></div>;
  if (erro) return <div className="content"><Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/></div>;
  if (reg === undefined) return <div className="content"><p role="status" className="muted">Carregando…</p></div>;
  if (reg === null) return <div className="content"><h1>Registro</h1><Aviso t="Registro não encontrado, excluído ou sem permissão para vê-lo."/></div>;

  const dataMontada = (): { ok: true; d: DataHarptos | null } | { ok: false; t: string } => {
    if (!dia.trim() && !mes.trim() && !ano.trim()) return { ok: true, d: null };
    const d = { dia: num(dia), mes: num(mes), ano: num(ano) };
    return formatarDataHarptos(d) ? { ok: true, d } : { ok: false, t: "Data inválida: dia de 1 a 30, mês escolhido e ano numérico." };
  };
  const salvar = async (patch: Partial<{ visibility: "private" | "campaign" }> = {}) => {
    const bad = validarTitulo(titulo); if (bad) { setMsg({ ok: false, t: bad }); return; }
    const dm = diario ? dataMontada() : { ok: true as const, d: null }; if (!dm.ok) { setMsg({ ok: false, t: dm.t }); return; }
    setBusy(true); setMsg(null);
    const { sessao: _antiga, ...resto } = reg.meta as { sessao?: unknown };
    const meta = diario ? (dm.d ? { ...resto, sessao: dm.d } : resto) : reg.meta;
    const r = await api.update(reg.id, reg.version, { title: titulo, content: blocos, meta, ...patch });
    setBusy(false);
    if (!r.ok) {
      if (/alterou/i.test(r.error)) { const g = await api.get(reg.id); if (g.ok) sinc.sinalizar(g.data); }   // conflito com o servidor: mesmo caminho seguro
      setMsg({ ok: false, t: r.error }); return;
    }
    aplicar(r.data); setMsg({ ok: true, t: patch.visibility ? (patch.visibility === "campaign" ? "Compartilhado com os jogadores." : "A entrada voltou a ser privada.") : "Registro salvo." }); publicarRegistro(r.data, origem);
  };
  const excluir = async () => { setBusy(true); const r = await api.remove(reg.id); setBusy(false); if (!r.ok) { setMsg({ ok: false, t: r.error }); return; } setReg(null); publicarExclusao(reg.id, origem); };

  // uma anotação própria aberta numa aba é a mesma tela das Anotações
  if (reg.kind === "scene" && reg.ownerId === user?.id) return <Nota id={id} tabId={tabId}/>;
  const lendo = diario && (!mestre || !editando);
  if (!mestre && !diario) return <div className="content"><Aviso t="Registro não encontrado, excluído ou sem permissão para vê-lo."/></div>;
  if (lendo) {
    const d = formatarDataHarptos(dataSessao(reg));
    return <div className="content registro diario">
      <div className="row-between diario-topo">{mestre ? <Visibilidade compartilhada={publicado(reg)}/> : <span/>}
        {mestre && <MenuDeAcoes rotulo="Ações do registro" acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(true) },
          { rotulo: publicado(reg) ? "Tornar privado" : "Compartilhar com os jogadores", icone: publicado(reg) ? Lock : Share2, acao: () => void salvar({ visibility: publicado(reg) ? "private" : "campaign" }) },
          { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setConfirmar(true) }]}/>}</div>
      <h1>{reg.title}</h1>{d && <time className="muted">{d}</time>}
      <div className="registro-corpo leitura-confortavel"><BlocosComReferencias blocos={reg.content} onAbrir={onOpenContent}/></div>
      {onOpenContent && <MencoesDoTexto blocos={reg.content} onAbrir={onOpenContent}/>}
      {msg && <Aviso erro={!msg.ok} t={msg.t}/>}
      {onOpenContent && <NavegacaoDoDiario atual={reg.id} campaignId={reg.campaignId} mestre={mestre} onOpenContent={onOpenContent}/>}
      {onOpenContent && <VinculosDoDiario diaryId={reg.id} onOpenContent={onOpenContent}/>}
      {confirmar && <Confirmar titulo="Excluir registro" texto={`Excluir "${reg.title}" do Diário?`} acao="Excluir" perigo fazer={excluir} onFechar={() => setConfirmar(false)}/>}
    </div>;
  }
  const invalido = diario ? validarTitulo(titulo) || (() => { const d = dataMontada(); return d.ok ? null : d.t; })() : null;
  const estado = busy ? "Salvando…" : msg && !msg.ok ? "Não salvou" : sujo ? "Alterações não salvas" : "Salvo";
  const publicar = async () => { if (sujo && !(await automatico())) return; await salvar({ visibility: publicado(reg) ? "private" : "campaign" }); };
  return <div className="content registro auth diario-edicao">
    <div className="row-between diario-topo">{diario ? <Visibilidade compartilhada={publicado(reg)}/> : <div className="eyebrow">PLANEJAMENTO · CENA (PRIVADA)</div>}
      <div className="row">{diario && <><span role="status" className="nota-estado muted">{estado}</span>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => void publicar()}>{publicado(reg) ? <><Lock size={15} aria-hidden="true"/> Tornar privado</> : <><Share2 size={15} aria-hidden="true"/> Compartilhar</>}</button>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void automatico().then(() => setEditando(false))}>Concluir edição</button></>}
        <MenuDeAcoes rotulo="Ações do registro" acoes={[{ rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setConfirmar(true) }]}/></div></div>
    <form noValidate onSubmit={e => { e.preventDefault(); void salvar(); }}>
      <label className="nota-titulo-campo"><span className="sr-only">Título</span><input className="nota-titulo" aria-label="Título" value={titulo} maxLength={120} onChange={e => setTitulo(e.target.value)}/></label>
      {diario && <fieldset className="data-harptos"><legend>Data da sessão (calendário de Harptos)</legend>
        <label>Dia<input inputMode="numeric" value={dia} onChange={e => setDia(e.target.value)} aria-label="Dia"/></label>
        <label>Mês<select value={mes} onChange={e => setMes(e.target.value)} aria-label="Mês"><option value="">—</option>{HARPTOS_MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
        <label>Ano (DR)<input inputMode="numeric" value={ano} onChange={e => setAno(e.target.value)} aria-label="Ano"/></label></fieldset>}
      <div className="campo-editor"><span className="sr-only">Texto do registro</span>
        <EditorLazy key={chaveEditor} inicial={blocos} rotulo="Texto do registro" citaveis={citaveis} onChange={b => { setBlocos(b); setEditou(true); }}/></div>
      {!diario && <div className="row"><button className="btn-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button></div>}
      {sinc.conflito && <ConflitoAviso conflito={sinc.conflito} onUsarRemoto={sinc.usarRemoto} onManter={sinc.manterMinhas} onFechar={sinc.descartarAviso}/>}
      {invalido ? <Aviso erro t={invalido}/> : msg && <Aviso erro={!msg.ok} t={msg.t}/>}
    </form>
    {confirmar && <Confirmar titulo="Excluir registro" texto={`Excluir "${reg.title}"?`} acao="Excluir" perigo fazer={excluir} onFechar={() => setConfirmar(false)}/>}
    {diario&&onOpenContent&&<VinculosDoDiario diaryId={reg.id} onOpenContent={onOpenContent}/>}
  </div>;
}
