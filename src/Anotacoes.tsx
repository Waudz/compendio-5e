// Anotações privadas (mestre e jogadores, desktop e celular): lista com busca e a anotação aberta, com salvamento automático.
// Cada anotação é um registro `scene` já existente: as antigas, feitas nos quadros, aparecem aqui sem cópia nem migração.
// Os quadros (Planning.tsx) continuam no código e nos dados, desativados: nada os cria, altera ou apaga.
import { ArrowLeft, ExternalLink, PanelLeftClose, PanelLeftOpen, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { useCampaigns } from "./CampaignsContext";
import { ConflitoAviso } from "./ConflitoAviso";
import { Aviso } from "./Diario";
import { EditorLazy } from "./EditorLazy";
import { previaTexto, resumirTexto, type BlocoTexto } from "./inicio";
import { semReferencias, useCitaveis } from "./compendio/referencias";
import { normalizar } from "./catalogue/nucleo/busca";
import type { Registro } from "./registros";
import { useRegistros } from "./RegistrosContext";
import { novaOrigem, publicarExclusao, publicarRegistro, useSincronia, useVersaoRegistros } from "./registrosStore";
import { Confirmar } from "./ui/Confirmar";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { useAutossalvar } from "./useAutossalvar";
import { useUnsavedGuard } from "./unsaved";
import type { TabSpec } from "./workspace";
import "./anotacoes.css";

const SEM_TITULO = "Sem título";
export const textoDaNota = (r: Registro) => semReferencias(previaTexto(r.content, 2000, " ") ?? "");
const quando = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }); };

export function AnotacoesPanel({ onOpenContent }: { onOpenContent?: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), { user } = useAuth(), versao = useVersaoRegistros(), cid = active?.campaign.id;
  const [lista, setLista] = useState<{ cid: string; notas: Registro[] }>(), [erro, setErro] = useState(""), [tentativa, setTentativa] = useState(0);
  const [aberta, setAberta] = useState<{ cid: string; id: string }>(), [busca, setBusca] = useState(""), [criando, setCriando] = useState(false);
  const [excluindo, setExcluindo] = useState<Registro>(), [recolhida, setRecolhida] = useState(false);
  useEffect(() => {
    if (!api || !cid) return; let vivo = true;
    void api.list(cid, "scene").then(r => { if (!vivo) return; if (r.ok) { setLista({ cid, notas: r.data }); setErro(""); } else setErro(r.error); });
    return () => { vivo = false; };
  }, [api, cid, versao, tentativa, aberta]);
  if (!active) return <div className="content"><h1>Anotações</h1><Aviso t="As anotações pertencem a uma campanha. Escolha uma campanha ativa na barra lateral."/></div>;
  if (!api) return <div className="content"><h1>Anotações</h1><Aviso t="Conta necessária para usar Anotações."/></div>;
  const notas = lista?.cid === cid ? lista!.notas.filter(r => r.ownerId === user?.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : null;
  const alvo = normalizar(busca.trim());
  const vistas = notas?.filter(r => !alvo || normalizar(`${r.title} ${textoDaNota(r)}`).includes(alvo));
  const nova = async () => {
    if (criando) return; setCriando(true);
    const r = await api.create({ kind: "scene", campaignId: active.campaign.id, title: SEM_TITULO, visibility: "private" });
    setCriando(false);
    if (!r.ok) { setErro(r.error); return; }
    setAberta({ cid: active.campaign.id, id: r.data.id });
  };
  const excluir = async (r: Registro) => { const x = await api.remove(r.id); if (!x.ok) { setErro(x.error); return; } publicarExclusao(r.id, ""); if (aberta?.id === r.id) setAberta(undefined); setTentativa(n => n + 1); };
  const abertaAqui = aberta && aberta.cid === cid ? aberta : undefined;
  const lateral = !!abertaAqui;
  const listaJsx = <>
    <label className="anotacoes-busca"><span className="sr-only">Buscar nas anotações</span><input type="search" placeholder="Buscar" value={busca} onChange={e => setBusca(e.target.value)}/></label>
    {erro && <Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/>}
    {!notas && !erro && <p role="status" className="muted">Carregando anotações…</p>}
    {vistas && !vistas.length && <p className="muted">{alvo ? "Nenhum resultado para esta busca." : "Nenhuma anotação ainda."}</p>}
    <ul className="registro-lista">{vistas?.map(r => { const t = textoDaNota(r); return <li key={r.id} className={`registro-linha${abertaAqui?.id === r.id ? " selecionada" : ""}`}>
      <button type="button" className="registro-item" aria-current={abertaAqui?.id === r.id ? "true" : undefined} onClick={() => setAberta({ cid: cid ?? "", id: r.id })}>
        <strong>{r.title}</strong><span className="muted">{quando(r.updatedAt)}</span>{t && !lateral && <span className="registro-previa">{resumirTexto(t, 200)}</span>}</button>
      <MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={[
        ...(onOpenContent ? [{ rotulo: "Abrir em aba própria", icone: ExternalLink, acao: () => onOpenContent({ kind: "documento", ref: r.id, title: r.title }) }] : []),
        { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => setExcluindo(r) }]}/>
    </li>; })}</ul>
  </>;
  const confirmar = excluindo && <Confirmar titulo="Excluir anotação" texto={`Excluir "${excluindo.title}"?`} acao="Excluir" perigo fazer={() => excluir(excluindo)} onFechar={() => setExcluindo(undefined)}/>;
  if (abertaAqui) return <div className={`anotacoes-layout${recolhida ? " recolhida" : ""}`} data-testid="anotacoes">
    <aside className="anotacoes-lateral" aria-label="Lista de anotações">
      <div className="anotacoes-lateral-topo">
        <button type="button" className="icon" aria-label={recolhida ? "Expandir a lista de anotações" : "Recolher a lista de anotações"} aria-expanded={!recolhida} onClick={() => setRecolhida(v => !v)}>{recolhida ? <PanelLeftOpen size={16} aria-hidden="true"/> : <PanelLeftClose size={16} aria-hidden="true"/>}</button>
        {!recolhida && <><strong>Anotações</strong><button type="button" className="icon" aria-label="Nova anotação" disabled={criando} onClick={() => void nova()}><Plus size={16} aria-hidden="true"/></button></>}
      </div>
      {!recolhida && <div className="anotacoes-lateral-lista">{listaJsx}</div>}
    </aside>
    <main className="anotacoes-editor"><Nota key={abertaAqui.id} id={abertaAqui.id} onVoltar={() => setAberta(undefined)} menu={<MenuDeAcoes rotulo="Ações da anotação" acoes={[
      ...(onOpenContent ? [{ rotulo: "Abrir em aba própria", icone: ExternalLink, acao: () => onOpenContent({ kind: "documento", ref: abertaAqui.id, title: "Anotação" }) }] : []),
      { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => { const r = notas?.find(x => x.id === abertaAqui.id); if (r) setExcluindo(r); } }]}/>}/></main>
    {confirmar}
  </div>;
  return <div className="content anotacoes" data-testid="anotacoes">
    <div className="row-between"><h1>Anotações</h1><button type="button" className="btn-primary" disabled={criando} onClick={() => void nova()}><Plus size={15} aria-hidden="true"/> Nova anotação</button></div>
    {listaJsx}
    {confirmar}
  </div>;
}

/** A anotação aberta. Salva sozinha; se falhar, o texto continua na tela. */
export function Nota({ id, onVoltar, tabId, menu }: { id: string; onVoltar?: () => void; tabId?: string; menu?: ReactNode }) {
  const api = useRegistros(), origem = useRef(novaOrigem()).current, citaveis = useCitaveis(id);
  const [reg, setReg] = useState<Registro | null | undefined>(), [chave, setChave] = useState(0);
  const [titulo, setTitulo] = useState(""), [blocos, setBlocos] = useState<BlocoTexto[]>([]), [editou, setEditou] = useState(false), [erro, setErro] = useState("");
  const aplicar = useCallback((r: Registro) => { setReg(r); setTitulo(r.title); setBlocos(r.content); setEditou(false); }, []);
  useEffect(() => {
    if (!api) return; let vivo = true;
    void api.get(id).then(r => { if (!vivo) return; if (!r.ok) { setErro(r.error); return; } if (r.data) { aplicar(r.data); setChave(k => k + 1); } else setReg(null); });
    return () => { vivo = false; };
  }, [api, id, aplicar]);
  const sujo = !!reg && (editou || titulo !== reg.title);
  const sinc = useSincronia({ id, versao: reg?.version ?? 0, sujo, origem,
    aoRemoto: r => { aplicar(r); setChave(k => k + 1); }, aoExcluido: () => setReg(null), aoManter: r => setReg(x => x ? { ...x, version: r.version } : x) });
  useUnsavedGuard(tabId ?? `nota:${id}`, sujo);
  const salvar = useAutossalvar(!!api && sujo && !sinc.conflito, [titulo, blocos], async () => {
    const r = await api!.update(reg!.id, reg!.version, { title: titulo.trim() || SEM_TITULO, content: blocos });
    if (!r.ok) {
      if (/alterou/i.test(r.error)) { const g = await api!.get(reg!.id); if (g.ok) sinc.sinalizar(g.data); }
      setErro(r.error); return false;
    }
    setErro(""); publicarRegistro(r.data, origem);
    return r.data;
  }, (r, atual) => { setReg(r); if (atual) { setEditou(false); setTitulo(r.title); } });
  const voltar = onVoltar && <button type="button" className="btn-link diario-voltar so-celular" onClick={() => void salvar().then(ok => { if (ok) onVoltar(); })}><ArrowLeft size={16} aria-hidden="true"/> Anotações</button>;
  if (reg === undefined) return <div className="content">{erro ? <Aviso erro t={erro}/> : <p role="status" className="muted">Carregando…</p>}</div>;
  if (reg === null) return <div className="content">{voltar}<Aviso t="Anotação não encontrada ou excluída."/></div>;
  return <div className="nota">
    {voltar}
    <div className="nota-cabeca"><label className="nota-titulo-campo"><span className="sr-only">Título</span><input className="nota-titulo" aria-label="Título" value={titulo} maxLength={120} placeholder={SEM_TITULO} onChange={e => setTitulo(e.target.value)}/></label>
      {menu}
      <span role="status" className="nota-estado muted">{erro ? "Não salvou" : sujo ? "Salvando…" : "Salvo"}</span></div>
    <EditorLazy key={chave} inicial={reg.content} rotulo="Texto da anotação" citaveis={citaveis} onChange={b => { setBlocos(b); setEditou(true); }}/>
    {erro && <Aviso erro t={erro} onRetry={() => void salvar()}/>}
    {sinc.conflito && <ConflitoAviso conflito={sinc.conflito} onUsarRemoto={sinc.usarRemoto} onManter={sinc.manterMinhas} onFechar={sinc.descartarAviso}/>}
  </div>;
}
