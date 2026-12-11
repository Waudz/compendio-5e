// Início da campanha: capa, nome e descrição, prévia do Diário e Aventureiros. É a aba `campanha:<id>` (mesma entidade de sempre).
// Capa, Diário e Personagens ainda não têm módulo/persistência: cada seção recebe uma fonte opcional (ver inicio.ts) e,
// sem ela, mostra um estado honesto "ainda não disponível". Nada aqui inventa dados nem cria um segundo Diário.
import { NomeComAlcunha } from "./ui/NomeComAlcunha";
import { confirmarApp } from "./ui/ConfirmarGlobal";
import { ScrollText, Settings, Users, X } from "lucide-react";
import { consumirPedido, EVENTO_GERENCIAR } from "./gerenciarCampanha";
import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import { useModoJogador } from "./modoJogador";
import { EditorCapa, FaixaCapa, useCapaCampanha, type EstadoCapa } from "./CapaCampanha";
import { ConfigMoedas } from "./moedas/ConfigMoedas";
import { RetratoQuadrado } from "./RetratoCombate";
import { useAbrirEmAba } from "./abrirEmAba";
import { useAbrirConsulta } from "./compendio/ConsultaCarta";
import { identidadeSpec } from "./compendio/navegacao";
import { AventureirosContext } from "./AventureirosContext";
import { fonteAventureirosDoInicio } from "./personagensCampanha";
import { useCapa, useFichas, useRegistros } from "./RegistrosContext";
import { fonteDiario, useVersaoRegistros } from "./registrosStore";
import { CampaignPanel, Notice, useAction } from "./CampaignPanels";
import { useCampaigns } from "./CampaignsContext";
import { lembrado, lembrar, type Memoria } from "./memoria";
import { Esqueleto } from "./ui/Esqueleto";
import { MAX_DESCRIPTION, MAX_NAME, validateCampaign, type Res } from "./campaigns";
import { formatarDataHarptos, maisRecenteCompartilhada, primeiroParagrafo, resumirTexto, type Aventureiro, type EntradaDiario, type FonteAventureiros, type FonteDiario } from "./inicio";
import type { NavMode } from "./navigation";
import { useUnsavedGuard } from "./unsaved";
import type { TabSpec } from "./workspace";

type Load<T> = { s: "carregando" } | { s: "erro"; msg: string } | { s: "ok"; data: T };

/** Carrega uma vez por (fonte, campanha); recarrega quando a chave muda. Sem fonte: nunca chama nada. */
function useFonte<T>(chave: string, carregar: (() => Promise<Res<T>>) | null, memoria?: Memoria): (Load<T> & { recarregar: () => void }) | null {
  const guardado = (): Load<T> => { const d = lembrado<T>(memoria); return d === undefined ? { s: "carregando" } : { s: "ok", data: d }; };
  const [st, setSt] = useState<Load<T>>(guardado), [tick, setTick] = useState(0);
  useEffect(() => {
    if (!carregar) return;
    let vivo = true; const antes = guardado(); setSt(antes);
    // com algo já mostrado, a releitura é silenciosa e uma falha de rede não apaga a tela
    const falhar = (msg: string) => { if (antes.s !== "ok") setSt({ s: "erro", msg }); };
    carregar().then(r => { if (!vivo) return; if (r.ok) { lembrar(memoria, r.data); setSt({ s: "ok", data: r.data }); } else falhar(r.error); })
      .catch(() => { if (vivo) falhar("Não foi possível carregar."); });
    return () => { vivo = false; };
  }, [chave, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return carregar ? { ...st, recarregar: () => setTick(n => n + 1) } : null;
}

function InformacoesForm({ id, onOpen, salvo, cancelar, aoSujar }: { id: string; onOpen: (s: TabSpec, mode?: NavMode) => void; salvo: () => void; cancelar: () => void; aoSujar: (sujo: boolean) => void }) {
  const { api, memberships, refresh } = useCampaigns();
  const c = memberships.find(m => m.campaign.id === id)?.campaign;
  const [name, setName] = useState(c?.name ?? ""), [desc, setDesc] = useState(c?.description ?? "");
  const save = useAction();
  const dirty = name !== (c?.name ?? "") || desc !== (c?.description ?? "");
  useEffect(() => { aoSujar(dirty); return () => aoSujar(false); }, [dirty, aoSujar]);
  if (!c) return null;
  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    const bad = validateCampaign(name, desc); if (bad) { save.setMsg({ kind: "err", text: bad }); return; }
    if (!api) return;
    const r = await save.run(() => api.update(id, name, desc), "Informações salvas.");
    if (r?.ok) { await refresh(); onOpen({ kind: "campanha", ref: id, title: r.data.name }); salvo(); }
  };
  return <form noValidate onSubmit={onSave} className="home-form">
    <label>Nome<input value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)}/></label>
    <label>Descrição<textarea value={desc} maxLength={MAX_DESCRIPTION} rows={4} onChange={e => setDesc(e.target.value)}/></label>
    <div className="row"><button className="btn-secondary" disabled={save.busy}>{save.busy ? "Salvando…" : "Salvar informações"}</button>
      <button type="button" className="btn-secondary" onClick={cancelar}>Cancelar</button></div>
    <Notice m={save.msg}/>
  </form>;
}

/** Único lugar de configuração da campanha (só o mestre): informações, capa e enquadramento, participantes, convites e exclusão. */
function EditarCampanha({ id, capa, onOpen, fechar, sujo, aoSujar }: { id: string; capa: EstadoCapa; onOpen: (s: TabSpec, mode?: NavMode) => void; fechar: () => void; sujo: boolean; aoSujar: (v: boolean) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialogo.current?.open) dialogo.current?.showModal(); }, []);
  const [moedasSujas, setMoedasSujas] = useState(false);
  const sair = () => { capa.descartar(); fechar(); };
  // salvar uma seção não pode descartar o que ainda está pendente nas outras: só fecha se não sobrar nada
  const salvo = () => { if (!capa.alterado && !moedasSujas) sair(); };
  // fechar pelo X ou por Escape confirma antes de descartar o que não foi salvo
  const pedirSaida = () => { if (!(sujo || capa.alterado || moedasSujas)) { sair(); return; } void confirmarApp("Descartar as alterações não salvas?", { titulo: "Descartar alterações", acao: "Descartar", perigo: true }).then(ok => { if (ok) sair(); }); };
  return <dialog ref={dialogo} className="ini-dialogo campanha-dialogo" aria-label="Gerenciar campanha" onCancel={e => { e.preventDefault(); pedirSaida(); }}>
    <header><h2>Gerenciar campanha</h2><button type="button" className="btn-secondary ini-icone" aria-label="Fechar edição" title="Fechar" onClick={pedirSaida}><X size={16} aria-hidden="true"/></button></header>
    <section aria-label="Informações da campanha"><h3>Informações</h3><InformacoesForm id={id} onOpen={onOpen} salvo={salvo} cancelar={pedirSaida} aoSujar={aoSujar}/></section>
    <section aria-label="Imagem e enquadramento"><h3>Imagem da capa</h3><EditorCapa capa={capa}/></section>
    <section aria-label="Moedas da campanha"><h3>Moedas da campanha</h3><ConfigMoedas campaignId={id} aoSujar={setMoedasSujas}/></section>
    <section aria-label="Participantes e convites"><CampaignPanel id={id} onOpen={onOpen} embedded/></section>
  </dialog>;
}

export function DiarioPrevia({ campaignId, isMaster, fonte, onOpenContent, onOpen, memoria }: { memoria?: Memoria; campaignId: string; isMaster: boolean; fonte?: FonteDiario; onOpenContent: (s: TabSpec) => void; onOpen?: (s: TabSpec, mode?: NavMode) => void }) {
  const papel = isMaster ? "mestre" : "jogador", { aoClicarDireito } = useAbrirEmAba();
  const v = useVersaoRegistros();   // recarrega a prévia quando o Diário muda
  const st = useFonte(`${campaignId}|${papel}|${v}`, fonte ? () => fonte.maisRecente(campaignId, papel) : null, memoria);
  let corpo;
  if (!st) corpo = <p className="muted" data-testid="diario-indisponivel">O Diário ainda não está disponível nesta versão.</p>;
  else if (st.s === "carregando") corpo = <Esqueleto forma="linhas" texto="Carregando o Diário…" onTentar={st.recarregar}/>;
  else if (st.s === "erro") corpo = <div className="notice err" role="alert">{st.msg} <button className="btn-link" onClick={st.recarregar}>Tentar de novo</button></div>;
  else {
    const e: EntradaDiario | null = st.data ? maisRecenteCompartilhada([st.data]) : null;   // defesa: privada nunca aparece aqui
    if (!e) corpo = <p className="muted" data-testid="diario-vazio">Nenhuma entrada compartilhada ainda.</p>;
    else {
      const data = formatarDataHarptos(e.dataSessao), texto = primeiroParagrafo(e.conteudo);
      corpo = <article className="home-diario-entry">
        <h3>{e.titulo}</h3>{data && <time className="muted">{data}</time>}
        {texto && <p>{resumirTexto(texto)}</p>}
        <button className="btn-link" onClick={() => onOpenContent({ kind: "documento", ref: e.id, title: e.titulo })} onContextMenu={ev => aoClicarDireito(ev, { kind: "documento", ref: e.id, title: e.titulo })}>Ver registro completo</button></article>;
    }
  }
  const todo: TabSpec = { kind: "secao", ref: "diario", title: "Diário" };
  return <section className="home-sec" aria-label="Diário"><h2><ScrollText size={16} aria-hidden="true"/> Diário</h2>{corpo}
    {st && st.s === "ok" && <button type="button" className="btn-link home-diario-todo" onClick={() => (onOpen ?? onOpenContent)(todo)}>Ver todo o Diário</button>}</section>;
}

export function Aventureiros({ campaignId, fonte, onOpenContent, mestre = false, memoria }: { memoria?: Memoria; campaignId: string; fonte?: FonteAventureiros; onOpenContent: (s: TabSpec) => void; mestre?: boolean }) {
  const { aoClicarDireito } = useAbrirEmAba(), consultar = useAbrirConsulta(onOpenContent);
  /** O próprio personagem abre a ficha; os demais (e o mestre) veem a carta de identidade pública. */
  const destino = (a: Aventureiro): TabSpec => (a.meu && !mestre ? { kind: "ficha", ref: a.id, title: `Ficha: ${a.nome}` } : identidadeSpec(a.id, a.nome));
  const st = useFonte(`${campaignId}|${useVersaoRegistros()}`, fonte ? () => fonte.listar(campaignId) : null, memoria);
  let corpo;
  if (!st) corpo = <p className="muted" data-testid="aventureiros-indisponivel">Os personagens ainda não estão disponíveis nesta versão.</p>;
  else if (st.s === "carregando") corpo = <Esqueleto forma="cartoes" n={2} texto="Carregando aventureiros…" onTentar={st.recarregar}/>;
  else if (st.s === "erro") corpo = <div className="notice err" role="alert">{st.msg} <button className="btn-link" onClick={st.recarregar}>Tentar de novo</button></div>;
  else if (st.data.length === 0) corpo = <p className="muted" data-testid="aventureiros-vazio">Nenhum aventureiro vinculado a esta campanha.</p>;
  else corpo = <ul className="home-party">{st.data.map((a: Aventureiro) => <li key={a.id}>
    <button className="home-char" onClick={() => consultar(destino(a))} onContextMenu={ev => aoClicarDireito(ev, destino(a))} title={a.meu && !mestre ? `Abrir ficha de ${a.nome}` : `Ver ${a.nome}`}>
      <RetratoQuadrado src={a.retratoUrl} tipo="personagem" tamanho={72}/>
      <span><NomeComAlcunha nome={a.nome} alcunha={a.alcunha}/>{" "}<small>{a.classe}{a.nivel != null ? ` · nível ${a.nivel}` : ""}</small>{a.nota && <small className="home-char-nota">{a.nota}</small>}</span></button></li>)}</ul>;
  return <section className="home-sec" aria-label="Aventureiros"><h2><Users size={16} aria-hidden="true"/> Aventureiros</h2>{corpo}</section>;
}

/** Aba `campanha:<id>`. Mestre e jogador usam a mesma página; só o mestre vê edição e a gestão (convites/exclusão). */
export function CampaignHome({ id, onOpen, onOpenContent, diario, aventureiros }: {
  id: string; onOpen: (s: TabSpec, mode?: NavMode) => void; onOpenContent: (s: TabSpec) => void;
  diario?: FonteDiario; aventureiros?: FonteAventureiros;
}) {
  const { api, memberships, consulta } = useCampaigns();
  const mem = memberships.find(m => m.campaign.id === id);
  const regApi = useRegistros(), capaApi = useCapa(), fichasApi = useFichas(), { user } = useAuth(), fonteExplicita = useContext(AventureirosContext), versaoRegistros = useVersaoRegistros();
  // "Ver como jogador": a mesma página. A sessão segue sendo a do mestre, então as fichas (que só ele lê) ficam de fora
  // e nenhum personagem é tratado como próprio.
  const previa = useModoJogador().ativa;
  // todos os personagens autorizados para quem olha: publicados, os próprios e, para o mestre, todas as fichas
  const fonteAv = useMemo(() => fonteExplicita ?? (regApi ? fonteAventureirosDoInicio(regApi, capaApi, previa && fichasApi ? { ...fichasApi, listar: async () => ({ ok: true as const, data: [] }) } : fichasApi, previa ? null : user?.id ?? null, mem?.role === "mestre") : null), [fonteExplicita, regApi, capaApi, fichasApi, user?.id, mem?.role, versaoRegistros, previa]);
  const diarioFonte = useMemo(() => diario ?? (regApi ? fonteDiario(regApi) : undefined), [diario, regApi]);
  const [editing, setEditing] = useState(false);
  const capa = useCapaCampanha(id);
  const [formSujo, setFormSujo] = useState(false);
  useUnsavedGuard(`campanha:${id}`, editing && (formSujo || capa.alterado));   // texto ou enquadramento ainda não salvos
  // aberto direto nos participantes quando o atalho é o deles
  const [naGente, setNaGente] = useState(false);
  useEffect(() => { setEditing(false); setNaGente(false); }, [id]);
  useEffect(() => {
    const abrir = () => { if (consumirPedido(id)) { setNaGente(false); setEditing(true); } };
    abrir(); window.addEventListener(EVENTO_GERENCIAR, abrir); return () => window.removeEventListener(EVENTO_GERENCIAR, abrir);
  }, [id]);
  useEffect(() => { if (editing && naGente) requestAnimationFrame(() => document.querySelector('[aria-label="Participantes e convites"]')?.scrollIntoView?.({ block: "start" })); }, [editing, naGente]);
  if (!api && !consulta) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Conta necessária para usar campanhas.</div></div>;
  if (!mem) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Você não participa desta campanha (ou ela foi removida).</div></div>;
  const isMaster = mem.role === "mestre", descricao = mem.campaign.description;
  const memoria = (parte: string): Memoria | undefined => (regApi ? { dono: regApi, chave: `${parte}|${user?.id}|${id}|${mem.role}` } : undefined);
  return <div className="home" data-testid="campanha-inicio">
    <FaixaCapa capa={capa} nome={mem.campaign.name} acao={isMaster && <button type="button" className="home-edit" aria-label="Gerenciar campanha" title="Gerenciar campanha" aria-haspopup="dialog" onClick={() => { setNaGente(false); setEditing(true); }}><Settings size={14} aria-hidden="true"/> Gerenciar</button>}/>
    {capa.msg && !editing && <div className="notice err" role="alert">{capa.msg}</div>}
    {descricao && <p className="home-desc">{descricao}</p>}
    <Aventureiros campaignId={id} fonte={aventureiros ?? fonteAv ?? undefined} onOpenContent={onOpenContent} mestre={isMaster} memoria={memoria("aventureiros")}/>
    <div className="home-columns">
      <DiarioPrevia campaignId={id} isMaster={isMaster} fonte={diarioFonte} onOpenContent={onOpenContent} onOpen={onOpen} memoria={memoria("diario")}/>
      <div className="home-people">{!editing && <CampaignPanel id={id} onOpen={onOpen} embedded readOnly={isMaster} onGerenciar={isMaster ? () => { setNaGente(true); setEditing(true); } : undefined}/>}</div>
    </div>
    {isMaster && editing && <EditarCampanha id={id} capa={capa} onOpen={onOpen} fechar={() => setEditing(false)} sujo={formSujo} aoSujar={setFormSujo}/>}
  </div>;
}
