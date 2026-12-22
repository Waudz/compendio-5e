import { Carregando } from "./ui/Carregando";
import { Esqueleto } from "./ui/Esqueleto";
import { ehCelular } from "./ui/celular";
import { useRegistroAberto } from "./ui/ExploradorDeRegistros";
// Diário: lista de registros de sessão (mestre: rascunhos e publicados; jogador: só publicados) e página de cada registro.
// A mesma página (`RegistroPagina`) edita as cenas do Planejamento. O Diário é redigido manualmente pelo mestre; nada é resumido nem publicado sozinho.
import { ChevronLeft, ChevronRight, List, CalendarDays, Link2, Lock, PartyPopper, Share2, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { FolhaDePergaminho } from "./documentos/Folha";
import { EstadoDeSalvamento } from "./ui/EstadoDeSalvamento";
import { SeletorDeLista } from "./ui/SeletorDeLista";
import { useCallback, useEffect, useRef, useState } from "react";
import { BlocosComReferencias, MencoesDoTexto, semReferencias, useCitaveis } from "./compendio/referencias";
import { normalizar } from "./catalogue/nucleo/busca";
import { Confirmar } from "./ui/Confirmar";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { useAutossalvar } from "./useAutossalvar";
import "./anotacoes.css";
import { Explorador } from "./ui/Explorador";
import { useAbrirEmAba } from "./abrirEmAba";
import { temConteudo } from "./ConteudoLeve";
import { useBancoDoCompendio, useCodexApi } from "./compendio/conhecimento";
import { VinculosDoDiario } from "./compendio/VinculosDoDiario";
import { ConflitoAviso } from "./ConflitoAviso";
import { useAuth } from "./AuthContext";
import { Nota } from "./Anotacoes";
import { useCampaigns } from "./CampaignsContext";
import { EditorLazy } from "./EditorLazy";
import { OPCOES_DE_MES, anoDeShieldmeet, ehFesta, formatarDataHarptos, previaTexto, type BlocoTexto, type DataHarptos } from "./inicio";
import { dataSessao, numeroSessao, tituloDoRegistro, ordenarDiario, publicado, validarTitulo, type Registro } from "./registros";
import { useRegistros } from "./RegistrosContext";
import { avisarRegistros, novaOrigem, proximoNumeroSessao, publicarExclusao, publicarRegistro, registrarTitulo, useSincronia, useVersaoRegistros } from "./registrosStore";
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
const emEdicao = new Set<string>(), recemCriados = new Set<string>();
/** Número da sessão digitado: vazio ou inválido não grava nada (é opcional). */
/** "Sessão 4", quando a entrada tem número. */
const rotuloSessao = (r: Registro) => { const n = numeroSessao(r); return n !== null ? `Sessão ${n}` : null; };
const numeroNoMeta = (t: string): { numero?: number } => { const n = Number(t.trim()); return t.trim() && Number.isInteger(n) && n >= 0 && n < 1000 ? { numero: n } : {}; };
export const pedirEdicao = (id: string, nova = false) => { if (nova) recemCriados.add(id); emEdicao.add(id); window.dispatchEvent(new CustomEvent("compendio:editar-registro", { detail: id })); };

export function DiarioPanel({onOpenContent}: { onOpenContent: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), v = useVersaoRegistros();
  const [busca, setBusca] = useState(""), [filtro, setFiltro] = useState("todos"), [excluindo, setExcluindo] = useState<Registro>();
  const [lista, setLista] = useState<Registro[] | null>(null), [erro, setErro] = useState<string | null>(null), [busy, setBusy] = useState(false), [tentativa, setTentativa] = useState(0);
  const [aberto, abrirSel] = useRegistroAberto<string>("diario");
  const cid = active?.campaign.id, mestre = active?.role === "mestre", { aoClicarDireito, aoClicar, aoBotaoDoMeio } = useAbrirEmAba();
  // só outra campanha volta ao "carregando": recarregar depois de salvar não pisca a lista
  useEffect(() => { setLista(null); }, [cid]);
  useEffect(() => {
    if (!api || !cid) return; let vivo = true;
    api.list(cid, "diary").then(r => { if (!vivo) return; if (r.ok) { setLista(ordenarDiario(r.data)); r.data.forEach(x => registrarTitulo(x.id, tituloDoRegistro(x))); setErro(null); } else setErro(r.error); });
    return () => { vivo = false; };
  }, [api, cid, v, tentativa]);
  if (!active) return <div className="content"><h1>Diário</h1><Aviso t="O Diário pertence a uma campanha. Escolha uma campanha ativa na barra lateral."/></div>;
  if (!api) return <div className="content"><h1>Diário</h1><Aviso t="Conta necessária para usar o Diário."/></div>;
  const novo = async () => {
    if (busy || !cid) return; setBusy(true);
    const numero = await proximoNumeroSessao(api, cid);
    const r = await api.create({ kind: "diary", campaignId: cid, title: "Nova sessão", visibility: "private", meta: numero !== null ? { numero } : {} });
    setBusy(false);
    if (!r.ok) { setErro(r.error); return; }
    pedirEdicao(r.data.id, true); avisarRegistros(); abrirSel(r.data.id);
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
    if (s.kind === "secao" && s.ref === "diario") abrirSel(undefined);
    else if (s.kind === "documento" && lista?.some(r => r.id === s.ref)) abrirSel(s.ref);
    else onOpenContent(s);
  };
  // o que o jogador não pode ver (uma privada aberta antes de "Ver como jogador") não fica selecionado
  const selecionado = aberto && (mestre || !lista || lista.some(r => r.id === aberto)) ? aberto : undefined;
  const listaJsx = <>
    {mestre && <div className="diario-filtro" role="group" aria-label="Filtrar por visibilidade">{([["todos", "Todas"], ["rascunhos", "Privadas"], ["publicados", "Compartilhadas"]] as const).map(([v, r]) => <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>}
    {erro && <Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/>}
    {!lista && !erro && <Esqueleto forma="linhas" n={5} texto="Carregando o Diário…"/>}
    {lista && lista.length === 0 && <><p className="muted" data-testid="diario-lista-vazia">{mestre ? "Nenhum registro ainda. Crie o primeiro registro de sessão." : "O mestre ainda não publicou registros."}</p>
      {mestre && ehCelular() && <button type="button" className="btn-secondary" onClick={novo} disabled={busy}><Plus size={15} aria-hidden="true"/> Criar registro</button>}</>}
    {lista && lista.length > 0 && !vistos?.length && <p className="muted">Nenhum resultado.</p>}
    <ul className="registro-lista">{vistos?.map(r => {
      const d = formatarDataHarptos(dataSessao(r)), Privacidade = publicado(r) ? Share2 : Lock, quem = publicado(r) ? "Compartilhada com os jogadores" : "Privada: só o mestre vê";
      const spec = { kind: "documento" as const, ref: r.id, title: r.title };
      return <li key={r.id} className={`registro-linha${aberto === r.id ? " selecionada" : ""}`}><button className="registro-item" aria-current={aberto === r.id ? "true" : undefined} onClick={e => { if (!aoClicar(e, spec)) abrirSel(r.id); }} onAuxClick={e => aoBotaoDoMeio(e, spec)} onContextMenu={e => aoClicarDireito(e, spec)}>
        <strong>{r.title}</strong>
        <span className="muted diario-linha-data"><span>{[rotuloSessao(r), d ?? "Sem data de sessão"].filter(Boolean).join(" · ")}</span>{mestre && <span className="diario-privacidade" role="img" aria-label={quem} title={quem}><Privacidade size={12} aria-hidden="true"/></span>}</span></button>
        {mestre && <MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => { pedirEdicao(r.id); abrirSel(r.id); } },
          { rotulo: publicado(r) ? "Tornar privado" : "Compartilhar com os jogadores", icone: publicado(r) ? Lock : Share2, acao: () => void mudarPublicacao(r) },
          { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setExcluindo(r) }]}/>}
      </li>;
    })}</ul>
  </>;
  return <Explorador id="diario" testid="diario" titulo="Diário" busca={busca} onBusca={setBusca} rotuloBusca="Buscar no Diário"
    aberto={!!selecionado} onFechar={() => abrirSel(undefined)} lateral={listaJsx}
    criar={mestre ? <button type="button" className="icon" aria-label="Novo registro" title="Novo registro" onClick={novo} disabled={busy}><Plus size={16} aria-hidden="true"/><span className="explorador-criar-texto">Novo registro</span></button> : undefined}>
    {selecionado ? <RegistroPagina key={selecionado} id={selecionado} onOpenContent={abrirAqui}/>
      : <div className="content diario"><div className="explorador-vazio"><NotebookPen size={30} aria-hidden="true"/><p>Selecione um registro para começar.</p>
        {mestre && <button type="button" className="btn-primary" onClick={novo} disabled={busy}>Criar registro</button>}</div></div>}
    {excluindo && <Confirmar titulo="Excluir registro" texto={`Excluir "${excluindo.title}" do Diário?`} acao="Excluir" perigo onFechar={() => setExcluindo(undefined)}
      fazer={async () => { const x = await api.remove(excluindo.id); if (!x.ok) setErro(x.error); else { publicarExclusao(excluindo.id, ""); if (aberto === excluindo.id) abrirSel(undefined); setTentativa(n => n + 1); } }}/>}
  </Explorador>;
}

/** Entradas anterior/seguinte e volta à lista: a mesma leitura no desktop e no celular, só as que a pessoa pode ver. */
/** Leva à lista com todas as entradas do Diário (no topo e no fim da página da entrada). */
function TodasAsEntradas({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  return <button type="button" className="btn-secondary diario-nav-todas" onClick={() => onOpenContent({ kind: "secao", ref: "diario", title: "Diário" })}><List size={15} aria-hidden="true"/> Todas as entradas</button>;
}
function NavegacaoDoDiario({ atual, campaignId, mestre, onOpenContent }: { atual: string; campaignId: string; mestre: boolean; onOpenContent: (s: TabSpec) => void }) {
  const api = useRegistros(), v = useVersaoRegistros();
  const [lista, setLista] = useState<Registro[] | null>(null);
  useEffect(() => {
    if (!api) return; let vivo = true;
    api.list(campaignId, "diary").then(r => { if (vivo && r.ok) setLista(ordenarDiario(r.data).filter(x => mestre || publicado(x))); });
    return () => { vivo = false; };
  }, [api, campaignId, mestre, v]);
  if (!lista) return null;
  const i = lista.findIndex(x => x.id === atual), mais = i > 0 ? lista[i - 1] : undefined, menos = i >= 0 && i < lista.length - 1 ? lista[i + 1] : undefined;
  const abrir = (r: Registro) => onOpenContent({ kind: "documento", ref: r.id, title: r.title });
  return <nav className="diario-nav" aria-label="Navegação do Diário">
    <TodasAsEntradas onOpenContent={onOpenContent}/>
    {lista.length > 1 && <><button type="button" className="btn-secondary" disabled={!menos} onClick={() => menos && abrir(menos)} title={menos?.title}><ChevronLeft size={15} aria-hidden="true"/> Entrada anterior</button>
    <button type="button" className="btn-secondary" disabled={!mais} onClick={() => mais && abrir(mais)} title={mais?.title}>Entrada seguinte <ChevronRight size={15} aria-hidden="true"/></button></>}
  </nav>;
}

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
const norm = (s: string) => (s.trim() === "" ? "" : String(Number(s)));
/** Os três campos como um texto comparável; só o ano sugerido (sem mês nem dia) não é uma data. */
const chaveDosCampos = (dia: string, mes: string, ano: string | null) => mes || dia.trim() || ano?.trim() ? `${mes}|${ehFesta(mes) ? "" : norm(dia)}|${norm(ano ?? "")}` : "";
const dataTxt = (r: Registro) => { const d = dataSessao(r); return d ? `${d.festa ?? d.mes}|${d.festa ? "" : d.dia}|${d.ano}`.replace(/^([^|]*)\|([^|]*)\|/, "$1|$2|") : ""; };
/** `null`: sem data. `undefined`: preenchimento incompleto ou inválido. */
function montarData(dia: string, mes: string, ano: string | null, sugerido: string): DataHarptos | null | undefined {
  if (!chaveDosCampos(dia, mes, ano)) return null;
  const quando = num(ano ?? sugerido);
  const d: DataHarptos = ehFesta(mes) ? { festa: mes, ano: quando } : { dia: num(dia), mes: num(mes), ano: quando };
  return formatarDataHarptos(d) ? d : undefined;
}
const DATA_INVALIDA = "Data inválida: mês escolhido, dia de 1 a 30 (festividades não têm dia) e ano numérico. Shieldmeet só em anos múltiplos de quatro.";

/** Página de um registro (aba `documento:<id>`): diário ou cena. Mestre edita; jogador só lê o diário publicado. */
export function RegistroPagina({ id, tabId, onOpenContent }: { id: string; tabId?: string; onOpenContent?: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), { user } = useAuth();
  const origem = useRef(novaOrigem()).current;
  const [reg, setReg] = useState<Registro | null | undefined>(undefined), [erro, setErro] = useState<string | null>(null), [tentativa, setTentativa] = useState(0);
  const [titulo, setTitulo] = useState(""), [dia, setDia] = useState(""), [mes, setMes] = useState(""), [ano, setAno] = useState<string | null>(null), [numero, setNumero] = useState("");
  const [anoAnterior, setAnoAnterior] = useState(""), [gravando, setGravando] = useState(false), [falhou, setFalhou] = useState(false);
  const [blocos, setBlocos] = useState<BlocoTexto[]>([]), [editou, setEditou] = useState(false), [chaveEditor, setChaveEditor] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false), [confirmar, setConfirmar] = useState(false);
  const mestre = active?.role === "mestre";
  const [editando, setEditando] = useState(() => emEdicao.has(id));
  const citaveis = useCitaveis(id);
  // data pela metade não é erro: só é cobrada ao concluir a edição
  const [cobrarData, setCobrarData] = useState(false);
  const codex = useCodexApi(), banco = useBancoDoCompendio(), [vinculando, setVinculando] = useState(false);
  useEffect(() => {
    emEdicao.delete(id);
    const f = (e: Event) => { if ((e as CustomEvent).detail === id) { emEdicao.delete(id); setEditando(true); } };
    window.addEventListener("compendio:editar-registro", f); return () => window.removeEventListener("compendio:editar-registro", f);
  }, [id]);
  const aplicar = useCallback((r: Registro) => {
    setReg(r); registrarTitulo(id, tituloDoRegistro(r)); setTitulo(r.title); setBlocos(r.content); setEditou(false);
    const d = dataSessao(r); setDia(d?.dia ? String(d.dia) : ""); setMes(d ? String(d.festa ?? d.mes) : ""); setAno(d ? String(d.ano) : null); setNumero(numeroSessao(r) !== null ? String(numeroSessao(r)) : "");
  }, [id]);
  useEffect(() => {
    if (!api) return; let vivo = true;
    api.get(id).then(r => { if (!vivo) return; if (!r.ok) { setErro(r.error); return; } setErro(null); if (r.data) { aplicar(r.data); setChaveEditor(k => k + 1); } else setReg(null); });
    return () => { vivo = false; };
  }, [api, id, aplicar, tentativa]);

  const diario = reg?.kind === "diary";
  // entrada sem data: o ano começa no da última entrada datada
  const semData = !!reg && diario && !dataSessao(reg);
  useEffect(() => {
    if (!api || !reg || !semData || !mestre || !editando) return; let vivo = true;
    void api.list(reg.campaignId, "diary").then(r => { if (vivo && r.ok) setAnoAnterior(String(ordenarDiario(r.data).map(dataSessao).find(Boolean)?.ano ?? "")); });
    return () => { vivo = false; };
  }, [api, reg?.campaignId, semData, mestre, editando]);
  const anoCampo = ano ?? (semData ? anoAnterior : "");
  const sujo = !!reg && mestre && (editou || titulo.trim() !== reg.title.trim() || chaveDosCampos(dia, mes, ano) !== dataTxt(reg) || numero.trim() !== String(numeroSessao(reg) ?? ""));
  useUnsavedGuard(tabId ?? `documento:${id}`, sujo);
  const sinc = useSincronia({ id, versao: reg?.version ?? 0, sujo, origem,
    aoRemoto: r => { aplicar(r); setChaveEditor(k => k + 1); },       // sem alterações locais: troca pelo dado salvo em outro lugar, sem F5
    aoExcluido: () => setReg(null),
    aoManter: r => setReg(x => x ? { ...x, version: r.version } : x) });   // mantém o que o usuário digitou; só passa a basear-se na versão nova

  // o texto salva sozinho (rascunho ou publicado); publicar e despublicar são ações separadas e nunca acontecem ao salvar
  const automatico = useAutossalvar(!!api && !!reg && diario && mestre && editando && sujo && !sinc.conflito && !validarTitulo(titulo), [titulo, blocos, dia, mes, anoCampo, numero], async () => {
    // data pela metade não impede de salvar o texto: a data anterior continua até a nova ficar completa
    const nova = montarData(dia, mes, ano, anoCampo), data = nova === undefined ? dataSessao(reg!) ?? null : nova;
    const { sessao: _antiga, numero: _numero, ...resto } = reg!.meta as { sessao?: unknown; numero?: unknown };
    setGravando(true);
    const r = await api!.update(reg!.id, reg!.version, { title: titulo, content: blocos, meta: { ...resto, ...(data ? { sessao: data } : {}), ...numeroNoMeta(numero) } });
    setGravando(false); setFalhou(!r.ok);
    if (r.ok) { setMsg(m => (m && !m.ok ? null : m)); return r.data; }
    if (/alterou/i.test(r.error)) { const g = await api!.get(reg!.id); if (g.ok) sinc.sinalizar(g.data); }
    setMsg({ ok: false, t: r.error }); return false;
  // não devolve o texto salvo aos campos: o cursor e o que se digitou durante a gravação ficam como estão
  }, (r, atual) => { publicarRegistro(r, origem); registrarTitulo(id, tituloDoRegistro(r)); setReg(r); if (atual) setEditou(false); });

  if (!api) return <div className="content"><Aviso t="Conta necessária."/></div>;
  if (erro) return <div className="content"><Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/></div>;
  if (reg === undefined) return <div className="content"><Carregando texto="Carregando entrada…"/></div>;
  if (reg === null) return <div className="content"><h1>Registro</h1><Aviso t="Registro não encontrado, excluído ou sem permissão para vê-lo."/></div>;

  const dataMontada = (): { ok: true; d: DataHarptos | null } | { ok: false; t: string } => {
    const d = montarData(dia, mes, ano, anoCampo);
    return d === undefined ? { ok: false, t: DATA_INVALIDA } : { ok: true, d };
  };
  const salvar = async (patch: Partial<{ visibility: "private" | "campaign" }> = {}) => {
    const bad = validarTitulo(titulo); if (bad) { setMsg({ ok: false, t: bad }); return; }
    const dm = diario ? dataMontada() : { ok: true as const, d: null }; if (!dm.ok) { setMsg({ ok: false, t: dm.t }); return; }
    setBusy(true); setMsg(null);
    const { sessao: _antiga, numero: _numero, ...resto } = reg.meta as { sessao?: unknown; numero?: unknown };
    const meta = diario ? { ...resto, ...(dm.d ? { sessao: dm.d } : {}), ...numeroNoMeta(numero) } : reg.meta;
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
  const acaoDeVincular = mestre && diario && banco && codex?.vincularDiario ? [{ rotulo: "Vincular documentos", icone: Link2, acao: () => setVinculando(true) }] : [];
  const vinculos = diario && onOpenContent && <VinculosDoDiario diaryId={reg.id} onOpenContent={onOpenContent} vinculando={vinculando} onVinculando={setVinculando}/>;
  if (lendo) {
    const d = formatarDataHarptos(dataSessao(reg));
    return <div className="content registro diario">
      <div className="row-between diario-topo"><div className="row diario-topo-esq">{onOpenContent && <TodasAsEntradas onOpenContent={onOpenContent}/>}{mestre && <Visibilidade compartilhada={publicado(reg)}/>}</div>
        {mestre && <MenuDeAcoes rotulo="Ações do registro" acoes={[
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(true) },
          { rotulo: publicado(reg) ? "Tornar privado" : "Compartilhar com os jogadores", icone: publicado(reg) ? Lock : Share2, acao: () => void salvar({ visibility: publicado(reg) ? "private" : "campaign" }) },
          ...acaoDeVincular,
          { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setConfirmar(true) }]}/>}</div>
      {!temConteudo(reg.content) ? <div className="diario-sem-texto"><h1>{reg.title}</h1>{(d || rotuloSessao(reg)) && <time className="muted">{[rotuloSessao(reg), d].filter(Boolean).join(" · ")}</time>}
        <div className="explorador-vazio"><NotebookPen size={30} aria-hidden="true"/><p>Nenhum conteúdo escrito</p>
          {mestre && <button type="button" className="btn-secondary" onClick={() => setEditando(true)}>Editar</button>}</div></div>
      : <FolhaDePergaminho rotulo="Entrada do Diário" className="diario-folha">
        <h1>{reg.title}</h1>{(d || rotuloSessao(reg)) && <time>{[rotuloSessao(reg), d].filter(Boolean).join(" · ")}</time>}
        <BlocosComReferencias blocos={reg.content} onAbrir={onOpenContent}/>
        {onOpenContent && <MencoesDoTexto blocos={reg.content} onAbrir={onOpenContent}/>}
      </FolhaDePergaminho>}
      {msg && <Aviso erro={!msg.ok} t={msg.t}/>}
      {onOpenContent && <NavegacaoDoDiario atual={reg.id} campaignId={reg.campaignId} mestre={mestre} onOpenContent={onOpenContent}/>}
      {vinculos}
      {confirmar && <Confirmar titulo="Excluir registro" texto={`Excluir "${reg.title}" do Diário?`} acao="Excluir" perigo fazer={excluir} onFechar={() => setConfirmar(false)}/>}
    </div>;
  }
  const dataCompleta = !!mes && (ehFesta(mes) || !!dia.trim()) && !!anoCampo.trim();
  const invalido = diario ? validarTitulo(titulo) || (() => { const d = dataMontada(); return d.ok || !(cobrarData || dataCompleta) ? null : d.t; })() : null;
  const concluir = () => { if (!dataMontada().ok) { setCobrarData(true); return; } setCobrarData(false); void automatico().then(ok => { if (ok) setEditando(false); }); };
  const publicar = async () => { if (sujo && !(await automatico())) return; await salvar({ visibility: publicado(reg) ? "private" : "campaign" }); };
  return <div className="content registro diario-edicao">
    <div className="row-between diario-topo">{diario ? <Visibilidade compartilhada={publicado(reg)}/> : <div className="eyebrow">PLANEJAMENTO · CENA (PRIVADA)</div>}
      <div className="row diario-acoes">{diario && <><EstadoDeSalvamento salvando={busy || gravando} sujo={sujo} erro={falhou || (!!msg && !msg.ok)}/>
        <button type="button" className="btn-secondary" aria-label={publicado(reg) ? "Tornar privado" : "Compartilhar"} disabled={busy} onClick={() => void publicar()}>{publicado(reg) ? <><Lock size={15} aria-hidden="true"/> <span className="rotulo-longo">Tornar privado</span></> : <><Share2 size={15} aria-hidden="true"/> <span className="rotulo-longo">Compartilhar</span></>}</button>
        <button type="button" className="btn-primary" aria-label="Concluir edição" disabled={busy} onClick={concluir}>Concluir<span className="rotulo-longo"> edição</span></button></>}
        <MenuDeAcoes rotulo="Ações do registro" acoes={[...acaoDeVincular, { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setConfirmar(true) }]}/></div></div>
    <form noValidate onSubmit={e => { e.preventDefault(); void salvar(); }}>
      <label className="nota-titulo-campo"><span className="sr-only">Título</span><input ref={el => { if (el && recemCriados.delete(id)) { el.focus(); el.select(); } }} className="nota-titulo" aria-label="Título" value={titulo} maxLength={120} onChange={e => setTitulo(e.target.value)}/></label>
      {diario && <div className="data-entrada" role="group" aria-label="Data da entrada" onFocus={() => setCobrarData(false)}><span className="data-ano"><input placeholder="Nº" inputMode="numeric" maxLength={3} value={numero} onChange={e => setNumero(e.target.value.replace(/\D/g, ""))} aria-label="Número da sessão"/> sessão</span><CalendarDays size={15} aria-hidden="true"/>
        {!ehFesta(mes) && <input className="data-dia" placeholder="Dia" inputMode="numeric" maxLength={2} value={dia} onChange={e => setDia(e.target.value.replace(/\D/g, ""))} aria-label="Dia"/>}
        <SeletorDeLista rotulo="Mês" vazio="Mês ou festividade" valor={mes} onChange={setMes} icone={<PartyPopper size={13} aria-hidden="true"/>}
          opcoes={OPCOES_DE_MES.map(o => ({ valor: o.valor, rotulo: o.rotulo, destaque: o.festa, desabilitada: o.valor === "shieldmeet" && !!anoCampo.trim() && !anoDeShieldmeet(num(anoCampo)), motivo: "Shieldmeet acontece a cada quatro anos" }))}/>
        <span className="data-ano"><input placeholder="Ano" inputMode="numeric" value={anoCampo} onChange={e => setAno(e.target.value)} aria-label="Ano"/> DR</span></div>}
      {invalido ? <Aviso erro t={invalido}/> : msg && <Aviso erro={!msg.ok} t={msg.t}/>}
      <div className="campo-editor"><span className="sr-only">Texto do registro</span>
        <EditorLazy key={chaveEditor} inicial={blocos} rotulo="Texto do registro" citaveis={citaveis} onChange={b => { setBlocos(b); setEditou(true); }}/></div>
      {!diario && <div className="row"><button className="btn-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button></div>}
      {sinc.conflito && <ConflitoAviso conflito={sinc.conflito} onUsarRemoto={sinc.usarRemoto} onManter={sinc.manterMinhas} onFechar={sinc.descartarAviso}/>}
    </form>
    {confirmar && <Confirmar titulo="Excluir registro" texto={`Excluir "${reg.title}"?`} acao="Excluir" perigo fazer={excluir} onFechar={() => setConfirmar(false)}/>}
    {vinculos}
  </div>;
}
