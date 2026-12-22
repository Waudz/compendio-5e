import { Carregando } from "./ui/Carregando";
// Anotações privadas (mestre e jogadores, desktop e celular): lista com busca e a anotação aberta, com salvamento automático.
// Cada anotação é um registro `scene` já existente: as antigas, feitas nos quadros, aparecem aqui sem cópia nem migração.
// Os quadros (Planning.tsx) continuam no código e nos dados, desativados: nada os cria, altera ou apaga.
import { Esqueleto } from "./ui/Esqueleto";
import { ArrowLeft, ExternalLink, FolderOpen, NotebookPen, PanelRight, Plus, Trash2 } from "lucide-react";
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { useCampaigns } from "./CampaignsContext";
import { ConflitoAviso } from "./ConflitoAviso";
import { Aviso } from "./Diario";
import { EditorLazy } from "./EditorLazy";
import { PaginasDaNota } from "./PaginasDaNota";
import { juntarPaginas, mover, novaPagina, paginasDaNota, type Pagina } from "./paginasDaNota";
import { previaTexto, resumirTexto } from "./inicio";
import { semReferencias, useCitaveis } from "./compendio/referencias";
import { normalizar } from "./catalogue/nucleo/busca";
import type { Registro } from "./registros";
import { useRegistros } from "./RegistrosContext";
import { novaOrigem, publicarExclusao, publicarRegistro, useSincronia, useVersaoRegistros } from "./registrosStore";
import { Explorador } from "./ui/Explorador";
import { Confirmar } from "./ui/Confirmar";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { ehCelular } from "./ui/celular";
import { AbrirEmAbaContext, OrigemAbaContext, useAbrirEmAba } from "./abrirEmAba";
import { abrirEmNovaAbaDoNavegador } from "./enderecoDaPagina";
import { useAutossalvar } from "./useAutossalvar";
import { EstadoDeSalvamento } from "./ui/EstadoDeSalvamento";
import { BarraDeSelecao, MarcaDeSelecao, useSelecao } from "./ui/SelecaoMultipla";
import { useUnsavedGuard } from "./unsaved";
import type { TabSpec } from "./workspace";
import "./anotacoes.css";

const SEM_TITULO = "Sem título";
export const textoDaNota = (r: Registro) => semReferencias(previaTexto(r.content, 2000, " ") ?? "");
const quando = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }); };

/** Última lista e busca de cada pessoa em cada campanha: voltar à tela não a esvazia enquanto a consulta é refeita. */
const lembradas = new Map<string, { notas: Registro[]; busca: string }>();
/** Anotação aberta de cada pessoa em cada campanha: ao voltar de um link aberto no painel lateral, a mesma anotação reaparece (não a lista). */
const abertasLembradas = new Map<string, { cid: string; id: string }>();

export function AnotacoesPanel(_: { onOpenContent?: (s: TabSpec) => void }) {
  const api = useRegistros(), { active } = useCampaigns(), { user } = useAuth(), versao = useVersaoRegistros(), cid = active?.campaign.id;
  const chave = `${user?.id}:${cid}`, antes = lembradas.get(chave);
  const [lista, setLista] = useState<{ cid: string; notas: Registro[] } | undefined>(antes && cid ? { cid, notas: antes.notas } : undefined), [erro, setErro] = useState(""), [tentativa, setTentativa] = useState(0);
  const [aberta, setAbertaSimples] = useState<{ cid: string; id: string } | undefined>(abertasLembradas.get(chave)), [busca, setBusca] = useState(antes?.busca ?? ""), [criando, setCriando] = useState(false);
  const [excluindo, setExcluindo] = useState<Registro>(), [excluindoVarias, setExcluindoVarias] = useState<string[]>();
  const selecaoDe = useSelecao(chave);
  const abas = useAbrirEmAba(), contextoAbas = useContext(AbrirEmAbaContext), origemAbas = useContext(OrigemAbaContext);
  const setAberta = (a: { cid: string; id: string } | undefined) => { if (a) abertasLembradas.set(chave, a); else abertasLembradas.delete(chave); setAbertaSimples(a); };
  useEffect(() => {
    if (!api || !cid) return; let vivo = true;
    void api.list(cid, "scene").then(r => { if (!vivo) return; if (r.ok) { setLista({ cid, notas: r.data }); setErro(""); } else setErro(r.error); });
    return () => { vivo = false; };
  }, [api, cid, versao, tentativa, aberta]);
  useEffect(() => { if (lista && lista.cid === cid) lembradas.set(chave, { notas: lista.notas, busca }); }, [lista, busca, chave, cid]);
  if (!active) return <div className="content"><h1>Anotações</h1><Aviso t="As anotações pertencem a uma campanha. Escolha uma campanha ativa na barra lateral."/></div>;
  if (!api) return <div className="content"><h1>Anotações</h1><Aviso t="Conta necessária para usar Anotações."/></div>;
  const notas = lista?.cid === cid ? lista!.notas.filter(r => r.ownerId === user?.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : null;
  const alvo = normalizar(busca.trim());
  const vistas = notas?.filter(r => !alvo || normalizar(`${r.title} ${textoDaNota(r)}`).includes(alvo));
  const sel = selecaoDe((vistas ?? []).map(r => r.id));
  const excluirVarias = async (ids: string[]) => {
    let falhas = 0;
    for (const id of ids) { const x = await api.remove(id); if (x.ok) { publicarExclusao(id, ""); if (aberta?.id === id) setAberta(undefined); } else falhas++; }
    sel.limpar(); setTentativa(n => n + 1);
    if (falhas) setErro(falhas === 1 ? "Uma anotação não pôde ser excluída." : `${falhas} anotações não puderam ser excluídas.`);
  };
  const nova = async () => {
    if (criando) return; setCriando(true);
    const r = await api.create({ kind: "scene", campaignId: active.campaign.id, title: SEM_TITULO, visibility: "private" });
    setCriando(false);
    if (!r.ok) { setErro(r.error); return; }
    setAberta({ cid: active.campaign.id, id: r.data.id });
  };
  const excluir = async (r: Registro) => { const x = await api.remove(r.id); if (!x.ok) { setErro(x.error); return; } publicarExclusao(r.id, ""); if (aberta?.id === r.id) setAberta(undefined); setTentativa(n => n + 1); };
  const abertaAqui = aberta && aberta.cid === cid ? aberta : undefined;
  const especDe = (r: Registro): TabSpec => ({ kind: "documento", ref: r.id, title: r.title });
  // mesmas opções dos outros registros: abrir aqui, no painel lateral ou numa nova guia do navegador (só no computador)
  const acoesDe = (r: Registro, naLista: boolean): AcaoDeMenu[] => [
    ...(!ehCelular() && naLista ? [{ rotulo: "Abrir", icone: FolderOpen, acao: () => setAberta({ cid: cid ?? "", id: r.id }) }] : []),
    ...(!ehCelular() && abas.disponivel ? [{ rotulo: "Abrir no painel lateral", icone: PanelRight, acao: () => abas.aoLado(especDe(r)) }] : []),
    ...(!ehCelular() ? [{ rotulo: "Abrir em nova guia", icone: ExternalLink, acao: () => abrirEmNovaAbaDoNavegador(especDe(r), cid) }] : []),
    { rotulo: "Excluir", icone: Trash2, perigo: true, separa: true, acao: () => setExcluindo(r) }];
  const menuDireito = (e: React.MouseEvent, r: Registro) => {
    if (ehCelular() || !contextoAbas) return;
    e.preventDefault();
    contextoAbas.mostrar(e.clientX, e.clientY, especDe(r), origemAbas, [{ label: "Excluir", danger: true, onSelect: () => setExcluindo(r) }], () => setAberta({ cid: cid ?? "", id: r.id }));
  };
  const listaJsx = <>
    {erro && <Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/>}
    {!notas && !erro && <Esqueleto forma="linhas" n={5} texto="Carregando anotações…"/>}
    <BarraDeSelecao selecao={sel} entrada="Selecionar anotações" rotulo="Seleção de anotações" acoes={<button type="button" className="perigo" onClick={() => setExcluindoVarias([...sel.marcados])}>Excluir</button>}/>
    {vistas && !vistas.length && <p className="muted">{alvo ? "Nenhum resultado para esta busca." : "Nenhuma anotação ainda."}</p>}
    <ul className="registro-lista">{vistas?.map(r => { const t = textoDaNota(r); return <li key={r.id} className={`registro-linha${abertaAqui?.id === r.id ? " selecionada" : ""}`} onContextMenu={e => menuDireito(e, r)}>
      {sel.ativa && <MarcaDeSelecao marcado={sel.marcado(r.id)} onAlternar={() => sel.alternar(r.id)} rotulo={`Selecionar ${r.title}`}/>}
      <button type="button" className="registro-item" aria-current={abertaAqui?.id === r.id ? "true" : undefined} onClick={() => sel.ativa ? sel.alternar(r.id) : setAberta({ cid: cid ?? "", id: r.id })}>
        <strong>{r.title}</strong><span className="muted">{quando(r.updatedAt)}</span>{t && <span className="registro-previa">{resumirTexto(t, 80)}</span>}</button>
      <MenuDeAcoes rotulo={`Ações de ${r.title}`} acoes={acoesDe(r, true)}/>
    </li>; })}</ul>
  </>;
  const confirmarVarias = excluindoVarias && <Confirmar titulo="Excluir anotações" texto={`Excluir ${excluindoVarias.length === 1 ? "1 anotação" : `${excluindoVarias.length} anotações`}? Isso não pode ser desfeito.`} acao="Excluir" perigo fazer={() => excluirVarias(excluindoVarias)} onFechar={() => setExcluindoVarias(undefined)}/>;
  const confirmar = excluindo && <Confirmar titulo="Excluir anotação" texto={`Excluir "${excluindo.title}"?`} acao="Excluir" perigo fazer={() => excluir(excluindo)} onFechar={() => setExcluindo(undefined)}/>;
  return <Explorador id="anotacoes" testid="anotacoes" titulo="Anotações" busca={busca} onBusca={setBusca} rotuloBusca="Buscar nas anotações"
    aberto={!!abertaAqui} onFechar={() => setAberta(undefined)} lateral={listaJsx}
    criar={<button type="button" className="icon" aria-label="Nova anotação" title="Nova anotação" disabled={criando} onClick={() => void nova()}><Plus size={16} aria-hidden="true"/><span className="explorador-criar-texto">Nova anotação</span></button>}>
    <div className="content anotacoes-editor">
      {abertaAqui ? <Nota key={abertaAqui.id} id={abertaAqui.id} menu={<MenuDeAcoes rotulo="Ações da anotação" acoes={(() => { const r = notas?.find(x => x.id === abertaAqui.id); return r ? acoesDe(r, false) : []; })()}/>}/>
      : <div className="explorador-vazio"><NotebookPen size={30} aria-hidden="true"/><p>Selecione uma anotação para começar.</p>
        <button type="button" className="btn-primary" disabled={criando} onClick={() => void nova()}>Criar anotação</button></div>}
    </div>
    {confirmar}{confirmarVarias}
  </Explorador>;
}

/** A anotação aberta. Salva sozinha; se falhar, o texto continua na tela. */
export function Nota({ id, onVoltar, tabId, menu }: { id: string; onVoltar?: () => void; tabId?: string; menu?: ReactNode }) {
  const api = useRegistros(), origem = useRef(novaOrigem()).current, citaveis = useCitaveis(id);
  const [reg, setReg] = useState<Registro | null | undefined>(), [chave, setChave] = useState(0);
  const [titulo, setTitulo] = useState(""), [paginas, setPaginas] = useState<Pagina[]>([]), [ativa, setAtiva] = useState("p1"), [editou, setEditou] = useState(false), [erro, setErro] = useState(""), [excluindoPagina, setExcluindoPagina] = useState<string>();
  const aplicar = useCallback((r: Registro) => { setReg(r); setTitulo(r.title); const p = paginasDaNota(r.content, r.meta); setPaginas(p); setAtiva(a => p.some(x => x.id === a) ? a : p[0].id); setEditou(false); }, []);
  useEffect(() => {
    if (!api) return; let vivo = true;
    void api.get(id).then(r => { if (!vivo) return; if (!r.ok) { setErro(r.error); return; } if (r.data) { aplicar(r.data); setChave(k => k + 1); } else setReg(null); });
    return () => { vivo = false; };
  }, [api, id, aplicar]);
  // o servidor apara o título (e dá um a quem ficou sem): comparar assim evita devolver o texto ao campo durante a digitação
  const sujo = !!reg && (editou || (titulo.trim() || SEM_TITULO) !== reg.title);
  const sinc = useSincronia({ id, versao: reg?.version ?? 0, sujo, origem,
    aoRemoto: r => { aplicar(r); setChave(k => k + 1); }, aoExcluido: () => setReg(null), aoManter: r => setReg(x => x ? { ...x, version: r.version } : x) });
  useUnsavedGuard(tabId ?? `nota:${id}`, sujo);
  const salvar = useAutossalvar(!!api && sujo && !sinc.conflito, [titulo, paginas], async () => {
    const r = await api!.update(reg!.id, reg!.version, { title: titulo.trim() || SEM_TITULO, ...juntarPaginas(paginas, reg!.meta) });
    if (!r.ok) {
      if (/alterou/i.test(r.error)) { const g = await api!.get(reg!.id); if (g.ok) sinc.sinalizar(g.data); }
      setErro(r.error); return false;
    }
    setErro(""); publicarRegistro(r.data, origem);
    return r.data;
  }, (r, atual) => { setReg(r); if (atual) setEditou(false); });
  const voltar = onVoltar && <button type="button" className="btn-link diario-voltar so-celular" onClick={() => void salvar().then(ok => { if (ok) onVoltar(); })}><ArrowLeft size={16} aria-hidden="true"/> Anotações</button>;
  if (reg === undefined) return <div className="content">{erro ? <Aviso erro t={erro}/> : <Carregando/>}</div>;
  if (reg === null) return <div className="content">{voltar}<Aviso t="Anotação não encontrada ou excluída."/></div>;
  const atual = paginas.find(p => p.id === ativa) ?? paginas[0];
  if (!atual) return <div className="content"><Carregando/></div>;
  return <div className="nota">
    {voltar}
    <div className="nota-cabeca"><label className="nota-titulo-campo"><span className="sr-only">Título</span><input className="nota-titulo" aria-label="Título" value={titulo} maxLength={120} placeholder={SEM_TITULO} onChange={e => setTitulo(e.target.value)}/></label>
      {menu}
      <EstadoDeSalvamento className="nota-estado" salvando={sujo && !erro} sujo={sujo} erro={!!erro}/></div>
    <PaginasDaNota paginas={paginas} ativa={atual.id} onAtiva={setAtiva} onAdicionar={() => { const n = novaPagina(); setPaginas(l => [...l, n]); setAtiva(n.id); setEditou(true); }}
      onRenomear={(pid, t) => { setPaginas(l => l.map(x => x.id === pid ? { ...x, titulo: t } : x)); setEditou(true); }}
      onMover={(de, para) => { setPaginas(l => mover(l, de, para)); setEditou(true); }} onExcluir={pid => setExcluindoPagina(pid)}/>
    <EditorLazy key={`${chave}:${atual.id}`} inicial={atual.blocos} rotulo="Texto da anotação" citaveis={citaveis} onChange={b => { setPaginas(l => l.map(x => x.id === atual.id ? { ...x, blocos: b } : x)); setEditou(true); }}/>
    {excluindoPagina && <Confirmar titulo="Excluir página" texto="Excluir esta página e o texto dela?" acao="Excluir" perigo onFechar={() => setExcluindoPagina(undefined)}
      fazer={() => { const l = paginas.filter(x => x.id !== excluindoPagina); setPaginas(l); if (atual.id === excluindoPagina) setAtiva(l[0].id); setEditou(true); }}/>}
    {erro && <Aviso erro t={erro} onRetry={() => void salvar()}/>}
    {sinc.conflito && <ConflitoAviso conflito={sinc.conflito} onUsarRemoto={sinc.usarRemoto} onManter={sinc.manterMinhas} onFechar={sinc.descartarAviso}/>}
  </div>;
}
