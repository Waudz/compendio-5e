import { PERFIL_ATUALIZADO } from "./profiles";
import { useModoJogador } from "./modoJogador";
import { confirmarApp } from "./ui/ConfirmarGlobal";
import { LogOut, Trash2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { lembrado, lembrar } from "./memoria";
import { convitePendente, esquecerConvite } from "./convite";
import { Esqueleto } from "./ui/Esqueleto";
import { useAuth } from "./AuthContext";
import { useCampaigns } from "./CampaignsContext";
import { MAX_DESCRIPTION, MAX_NAME, validateCampaign, validateCode, type Invite, type Member, type Res, type CampaignApi } from "./campaigns";
import type { NavMode } from "./navigation";
import { useUnsaved } from "./unsaved";
import type { TabSpec } from "./workspace";

type Msg = { kind: "ok" | "err"; text: string } | null;
export const Notice = ({ m }: { m: Msg }) => m ? <div className={`notice ${m.kind}`} role={m.kind === "err" ? "alert" : "status"}>{m.text}</div> : null;
const dateBr = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
export const inviteUrl = (code: string) => {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin);
  url.searchParams.set("convite", code);
  return url.toString();
};
const clearIncomingInvite = () => {
  esquecerConvite();
  const url = new URL(window.location.href);
  url.searchParams.delete("convite");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
};

/** Executa uma ação assíncrona com bloqueio de duplo clique e mensagem de resultado. */
export function useAction() {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<Msg>(null);
  const run = useCallback(async <T,>(fn: () => Promise<Res<T>>, okText?: string): Promise<Res<T> | null> => {
    if (busy) return null;
    setBusy(true); setMsg(null);
    const r = await fn();
    setBusy(false);
    setMsg(r.ok ? (okText ? { kind: "ok", text: okText } : null) : { kind: "err", text: r.error });
    return r;
  }, [busy]);
  return { busy, msg, setMsg, run };
}

/** Sem API de campanhas (só ocorre fora da porta de entrada, ex.: testes ou erro de configuração). */
function NeedLogin({ title }: { title: string; onOpen?: (s: TabSpec) => void }) {
  return <div className="auth"><h1>{title}</h1><div className="notice" role="status">Conta necessária para usar campanhas.</div></div>;
}

/** Hub: campanhas das quais participo, criar, entrar por convite, definir a ativa. */
export function CampaignsPanel({ onOpen }: { onOpen: (s: TabSpec, mode?: NavMode) => void }) {
  const { api, memberships, loading, error, activeId, setActive, refresh } = useCampaigns();
  const unsaved = useUnsaved();
  const { user } = useAuth();
  const [name, setName] = useState(""), [desc, setDesc] = useState(""), [code, setCode] = useState(() => convitePendente());
  const create = useAction(), join = useAction();
  const [autoJoinError, setAutoJoinError] = useState<string | null>(null);
  const [autoJoining, setAutoJoining] = useState(false);
  const autoAttempted = useRef<string | null>(null);
  const invite = convitePendente(user?.user_metadata?.convite, !loading && !error && memberships.length === 0);

  const acceptInvite = useCallback(async (inviteCode: string) => {
    if (!api) return;
    const bad = validateCode(inviteCode);
    if (bad) { setAutoJoinError(bad); return; }
    setAutoJoining(true);
    setAutoJoinError(null);
    try {
      const result = await api.join(inviteCode);
      if (!result.ok) { if (/inv[aá]lido/i.test(result.error)) esquecerConvite(); setAutoJoinError(result.error); return; }
      clearIncomingInvite();
      setCode("");
      await refresh();
      if (await unsaved.confirmAll()) setActive(result.data);
      onOpen({ kind: "campanha", ref: result.data }, "new");
    } catch {
      setAutoJoinError("Não foi possível aceitar o convite. Tente novamente.");
    } finally {
      setAutoJoining(false);
    }
  }, [api, refresh, setActive, onOpen, unsaved]);

  useEffect(() => {
    if (!api || !invite || autoAttempted.current === invite) return;
    autoAttempted.current = invite;
    void acceptInvite(invite);
  }, [api, invite, acceptInvite]);

  if (!api) return <NeedLogin title="Campanhas"/>;

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    const bad = validateCampaign(name, desc); if (bad) { create.setMsg({ kind: "err", text: bad }); return; }
    const r = await create.run(() => api.create(name.trim(), desc), "Campanha criada.");
    if (r?.ok) { setName(""); setDesc(""); await refresh(); if (await unsaved.confirmAll()) setActive(r.data); onOpen({ kind: "campanha", ref: r.data, title: name.trim() }, "new"); }
  };
  const onJoin = async (e: FormEvent) => {
    e.preventDefault();
    const entered = code.includes("convite=") ? (() => { try { return new URL(code).searchParams.get("convite") ?? code; } catch { return code; } })() : code;
    const bad = validateCode(entered); if (bad) { join.setMsg({ kind: "err", text: bad }); return; }
    const r = await join.run(() => api.join(entered), "Você entrou na campanha.");
    if (r?.ok) { setCode(""); clearIncomingInvite(); await refresh(); if (await unsaved.confirmAll()) setActive(r.data); onOpen({ kind: "campanha", ref: r.data }, "new"); }
  };

  return <div className="auth wide campanhas-pagina"><h1>Campanhas</h1>
    <p className="campanhas-intro">Só uma campanha fica ativa por vez, cada uma com o seu espaço.</p>
    {loading && memberships.length === 0 && <Esqueleto forma="cartoes" n={2} texto="Carregando campanhas…"/>}
    {error && <div className="notice err" role="alert">{error} <button className="btn-link" onClick={() => void refresh()}>Tentar de novo</button></div>}
    {!loading && !error && memberships.length === 0 && <div className="notice">Você ainda não participa de nenhuma campanha. Crie uma ou entre com um convite.</div>}
    <ul className="camp-list">{memberships.map(({ campaign: c, role }) => <li key={c.id} className={c.id === activeId ? "camp active" : "camp"}>
      <div><strong>{c.name}</strong> <span className="badge">{role === "mestre" ? "Mestre" : "Jogador"}</span>{c.id === activeId && <span className="badge on">Ativa</span>}
        {c.description && <p>{c.description}</p>}</div>
      <div className="row">
        <button className="btn-primary" onClick={() => onOpen({ kind: "campanha", ref: c.id, title: c.name })}>Abrir</button>
        {role === "mestre" && <button className="btn-secondary" onClick={async () => { if (c.id !== activeId && !(await unsaved.confirmAll())) return; setActive(c.id); onOpen({ kind: "secao", ref: "configuracoes" }, "new"); }}>Configurações</button>}
        {c.id !== activeId && <button className="btn-secondary" onClick={async () => { if (await unsaved.confirmAll()) setActive(c.id); }}>Tornar ativa</button>}
      </div></li>)}</ul>

    <h2>Criar campanha</h2>
    <form noValidate onSubmit={onCreate}>
      <label>Nome<input name="nome-campanha" autoComplete="off" value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)}/></label>
      <label>Descrição (opcional)<textarea name="descricao-campanha" autoComplete="off" value={desc} maxLength={MAX_DESCRIPTION} rows={2} onChange={e => setDesc(e.target.value)}/></label>
      <button className="btn-primary" disabled={create.busy}>{create.busy ? "Criando…" : "Criar campanha"}</button></form>
    <Notice m={create.msg}/>

    <h2>Entrar com convite</h2>
    {invite ? <div role="status" aria-live="polite">
      {autoJoining ? <p>Aceitando convite e abrindo campanha…</p> : autoJoinError ? <>
        <div className="notice err" role="alert">{autoJoinError}</div>
        <button className="btn-secondary" disabled={autoJoining} onClick={() => void acceptInvite(invite)}>Tentar novamente</button>
      </> : <p>Preparando entrada na campanha…</p>}
    </div> : <form noValidate onSubmit={onJoin}>
      <label>Código ou link do convite<input name="convite" spellCheck={false} value={code} autoComplete="off" autoCapitalize="characters" onChange={e => setCode(e.target.value)}/></label>
      <button className="btn-secondary" disabled={join.busy}>{join.busy ? "Entrando…" : "Entrar na campanha"}</button></form>}
    {!invite && <Notice m={join.msg}/>}
  </div>;
}

/** Participantes e convites de uma campanha. No Início (`readOnly`) só a lista; nas Configurações, também remover e convidar. */
export function CampaignPanel({ id, readOnly = false, onGerenciar }: { id: string; readOnly?: boolean; onGerenciar?: () => void }) {
  const { api: completa, consulta, memberships, refresh } = useCampaigns();
  // na prévia do jogador só há a leitura dos participantes; as ações abaixo não aparecem
  const previa = useModoJogador().ativa, api = completa as CampaignApi, leitura = completa ?? consulta ?? null;
  const { user } = useAuth();
  const mem = memberships.find(m => m.campaign.id === id);
  const isMaster = mem?.role === "mestre";
  const memoria = leitura ? { dono: leitura, chave: `membros|${user?.id}|${id}` } : undefined;
  const [members, setMembers] = useState<Member[] | null>(() => lembrado<Member[]>(memoria) ?? null), [invites, setInvites] = useState<Invite[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const people = useAction(), inv = useAction();

  const load = useCallback(async () => {
    if (!leitura || !mem) return;
    if (typeof leitura.members !== "function") { setLoadErr("Participantes indisponíveis."); return; }
    const m = await leitura.members(id);
    if (!m.ok) { setLoadErr(m.error); return; }
    setLoadErr(null); setMembers(m.data); lembrar({ dono: leitura, chave: `membros|${user?.id}|${id}` }, m.data);
    if (api && mem.role === "mestre" && !readOnly) { const i = await api.invites(id); if (i.ok) setInvites(i.data); }
  }, [leitura, id, mem?.role, readOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const refreshProfile = () => { void load(); }; void load(); window.addEventListener(PERFIL_ATUALIZADO, refreshProfile); return () => window.removeEventListener(PERFIL_ATUALIZADO, refreshProfile); }, [load]);

  if (!leitura) return <NeedLogin title="Campanha"/>;
  if (!mem) return <div className="auth"><h1>Campanha</h1><div className="notice">Você não participa desta campanha (ou ela foi removida).</div></div>;
  const act = async (fn: () => Promise<Res<unknown>>, okText: string, target = people) => { const r = await target.run(fn, okText); if (r?.ok) { await load(); await refresh(); } };
  // relê a lista depois de remover (também na falha: a pessoa pode já ter saído), para não sobrar quem não está mais na campanha
  const leave = async (uid: string) => { const r = await people.run(() => api.removeMember(id, uid), "Participante removido."); await load(); if (r?.ok) await refresh(); };
  const remover = (uid: string, nome: string) => void confirmarApp(`Remover ${nome} da campanha? A pessoa deixa de ter acesso e precisa de um novo convite para voltar.`, { titulo: "Remover participante", acao: "Remover", perigo: true }).then(ok => { if (ok) void leave(uid); });

  return <div className="campaign-admin">

    <h2>Participantes</h2>
    {loadErr && <div className="notice err" role="alert">{loadErr} <button className="btn-link" onClick={() => void load()}>Tentar de novo</button></div>}
    {!members && !loadErr && <Esqueleto forma="linhas" texto="Carregando participantes…" onTentar={() => void load()}/>}
    <ul className="camp-list">{members?.map(m => <li key={m.user_id} className="camp">
      <div><strong>{m.display_name}</strong>{m.user_id === user?.id && !previa && " (você)"} <span className="badge">{m.role === "mestre" ? "Mestre" : "Jogador"}</span></div>
      <div className="row">
        {isMaster && !readOnly && m.user_id !== user?.id && <>
          <button className="btn-secondary" disabled={people.busy} onClick={() => remover(m.user_id, m.display_name)}>Remover</button></>}
      </div></li>)}</ul>
    <Notice m={people.msg}/>
    {readOnly && onGerenciar && <button type="button" className="btn-secondary btn-convidar" onClick={onGerenciar}><UserPlus size={15} aria-hidden="true"/> Convidar ou remover pessoas</button>}

    {isMaster && !readOnly && <><h2>Convites</h2>
      <p>Basta a pessoa abrir o link e entrar na conta (ou criar uma): não há código para digitar. Cada convite vale 7 dias e até 30 pessoas, sempre como jogador. Compartilhe só com quem deve participar.</p>
      <ul className="camp-list">{invites.map(i => <li key={i.id} className="camp">
        <div><code className="code">{inviteUrl(i.code)}</code> <span className="badge">{i.uses}/{i.max_uses} usos</span> <span className="badge">até {dateBr(i.expires_at)}</span></div>
        <div className="row">
          <button className="btn-secondary" onClick={() => void navigator.clipboard?.writeText(inviteUrl(i.code))}>Copiar link</button>
          <button className="btn-secondary" disabled={inv.busy} onClick={() => act(() => api.revokeInvite(i.id), "Convite revogado.", inv)}>Revogar</button></div></li>)}</ul>
      {invites.length === 0 && <p>Nenhum convite ativo.</p>}
      <button className="btn-primary" disabled={inv.busy} onClick={() => act(() => api.createInvite(id), "Convite criado.", inv)}>{inv.busy ? "Criando…" : "Criar convite"}</button>
      <Notice m={inv.msg}/>
    </>}
  </div>;
}

/** Zona de risco das Configurações: o mestre exclui a campanha; o jogador sai dela. Sempre com confirmação. */
export function ZonaDeRisco({ id }: { id: string }) {
  const { api, memberships, activeId, setActive, refresh } = useCampaigns(), { user } = useAuth();
  const mem = memberships.find(m => m.campaign.id === id), acao = useAction();
  if (!api || !mem || !user) return null;
  const c = mem.campaign, mestre = mem.role === "mestre";
  const executar = async () => {
    const r = await acao.run(() => (mestre ? api.remove(id) : api.removeMember(id, user.id)));
    if (r?.ok) { if (activeId === id) setActive(null); await refresh(); }
  };
  const pedir = () => void (mestre
    ? confirmarApp(`Excluir "${c.name}" apaga participantes e convites e não pode ser desfeito.`, { titulo: "Excluir campanha", acao: "Excluir definitivamente", perigo: true })
    : confirmarApp(`Sair da campanha "${c.name}"? Você deixará de ter acesso a ela e precisará de um novo convite para voltar.`, { titulo: "Sair da campanha", acao: "Sair", perigo: true })).then(ok => { if (ok) void executar(); });
  return <div className="config-risco">
    <p className="muted">{mestre ? "Excluir a campanha apaga participantes e convites. Não pode ser desfeito." : "Ao sair, você deixa de ver esta campanha e precisa de um novo convite para voltar."}</p>
    <button type="button" className="btn-secondary danger" disabled={acao.busy} onClick={pedir}>{mestre ? <><Trash2 size={15} aria-hidden="true"/> Excluir campanha</> : <><LogOut size={15} aria-hidden="true"/> Sair da campanha</>}</button>
    <Notice m={acao.msg}/>
  </div>;
}
