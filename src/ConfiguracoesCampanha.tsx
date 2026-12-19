import "./configuracoes.css";
// Configurações da campanha: o único lugar onde tudo o que é da campanha (e não de uma página) se ajusta.
// Mestre: Geral (nome, descrição, capa), Participantes (convites), Moedas, Imagens padrão, Assistente e Zona de risco.
// Jogador: só Participantes (lista) e a saída da campanha.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useCampaigns } from "./CampaignsContext";
import { CampaignPanel, Notice, useAction, ZonaDeRisco } from "./CampaignPanels";
import { EditorCapa, useCapaCampanha } from "./CapaCampanha";
import { MAX_DESCRIPTION, MAX_NAME, validateCampaign } from "./campaigns";
import { ImagensPadrao } from "./compendio/imagensDaCampanha";
import { ChaveDoAssistente } from "./assistente/ChaveDoAssistente";
import { ConfigMoedas } from "./moedas/ConfigMoedas";
import { useUnsavedGuard } from "./unsaved";

type Aba = "geral" | "participantes" | "moedas" | "imagens" | "assistente" | "risco";
const ABAS_MESTRE: [Aba, string][] = [["geral", "Geral"], ["participantes", "Participantes"], ["moedas", "Moedas"], ["imagens", "Imagens padrão"], ["assistente", "Assistente"], ["risco", "Zona de risco"]];
const ABAS_JOGADOR: [Aba, string][] = [["participantes", "Participantes"], ["risco", "Sair da campanha"]];

function Informacoes({ id, aoSujar }: { id: string; aoSujar: (v: boolean) => void }) {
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
    if (r?.ok) await refresh();
  };
  return <form noValidate onSubmit={onSave} className="home-form">
    <label>Nome<input value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)}/></label>
    <label>Descrição<textarea value={desc} maxLength={MAX_DESCRIPTION} rows={4} onChange={e => setDesc(e.target.value)}/></label>
    <div className="row"><button className="btn-primary" disabled={save.busy || !dirty}>{save.busy ? "Salvando…" : "Salvar informações"}</button></div>
    <Notice m={save.msg}/>
  </form>;
}

/** Quem abre as Configurações pode pedir uma aba (ex.: "Gerenciar pessoas" do Início vai direto em Participantes). */
let abaPedida: { aba: Aba; em: number } | null = null;   // vale poucos segundos: se a página não abrir, o pedido não fica para a próxima vez
const EVENTO_ABA = "compendio:configuracoes-aba";
/** `null`: abertura comum, sem aba pedida (descarta um pedido antigo). */
export function pedirAbaDasConfiguracoes(aba: "participantes" | null) { abaPedida = aba ? { aba, em: Date.now() } : null; if (aba) window.dispatchEvent(new Event(EVENTO_ABA)); }

export function ConfiguracoesCampanha() {
  const { active } = useCampaigns();
  if (!active) return <div className="auth"><h1>Configurações da campanha</h1><div className="notice" role="status">Escolha uma campanha ativa para ver as configurações.</div></div>;
  return <Pagina key={`${active.campaign.id}|${active.role}`} id={active.campaign.id} nome={active.campaign.name} mestre={active.role === "mestre"}/>;
}

function Pagina({ id, nome, mestre }: { id: string; nome: string; mestre: boolean }) {
  const abas = mestre ? ABAS_MESTRE : ABAS_JOGADOR;
  // espiar sem consumir (o React pode chamar o inicializador duas vezes); o pedido é descartado depois de usado
  const espiar = (): Aba | null => { const p = abaPedida, a = p && Date.now() - p.em < 5000 ? p.aba : null; return a && abas.some(([x]) => x === a) ? a : null; };
  const [aba, setAba] = useState<Aba>(() => espiar() ?? abas[0][0]);
  useEffect(() => { abaPedida = null; const f = () => { const a = espiar(); abaPedida = null; if (a) setAba(a); }; window.addEventListener(EVENTO_ABA, f); return () => window.removeEventListener(EVENTO_ABA, f); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const capa = useCapaCampanha(id);
  const [infoSuja, setInfoSuja] = useState(false), [moedasSujas, setMoedasSujas] = useState(false);
  const aoSujarInfo = useCallback((v: boolean) => setInfoSuja(v), []), aoSujarMoedas = useCallback((v: boolean) => setMoedasSujas(v), []);
  useUnsavedGuard("secao:configuracoes", mestre && (infoSuja || moedasSujas || capa.alterado));
  return <div className="content cd-page config-campanha">
    <header className="cd-heading"><h1>Configurações da campanha</h1><span className="badge">{nome}</span></header>
    <div className="ficha-subnav abas-padrao" role="tablist" aria-label="Seções das configurações">
      {abas.map(([a, rotulo]) => <button key={a} type="button" role="tab" aria-selected={aba === a} className={aba === a ? "active" : ""} onClick={e => { setAba(a); e.currentTarget.scrollIntoView?.({ inline: "center", block: "nearest" }); }}>{rotulo}</button>)}
    </div>
    <div className="config-corpo" role="tabpanel" aria-label={abas.find(([a]) => a === aba)?.[1]}>
      {mestre && aba === "geral" && <><h2>Informações</h2><Informacoes id={id} aoSujar={aoSujarInfo}/><h2>Imagem da capa</h2><EditorCapa capa={capa}/></>}
      {aba === "participantes" && <CampaignPanel id={id} readOnly={!mestre}/>}
      {mestre && aba === "moedas" && <><h2>Moedas da campanha</h2><ConfigMoedas campaignId={id} aoSujar={aoSujarMoedas}/></>}
      {mestre && aba === "imagens" && <><h2>Imagens padrão dos documentos</h2><ImagensPadrao/></>}
      {mestre && aba === "assistente" && <ChaveDoAssistente campanha={id}/>}
      {aba === "risco" && <><h2>{mestre ? "Zona de risco" : "Sair da campanha"}</h2><ZonaDeRisco id={id}/></>}
    </div>
  </div>;
}
