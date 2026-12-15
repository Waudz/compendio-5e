import "./configuracoes.css";
// Início da campanha: capa, nome e descrição, prévia do Diário e Aventureiros. É a aba `campanha:<id>` (mesma entidade de sempre).
// Capa, Diário e Personagens ainda não têm módulo/persistência: cada seção recebe uma fonte opcional (ver inicio.ts) e,
// sem ela, mostra um estado honesto "ainda não disponível". Nada aqui inventa dados nem cria um segundo Diário.
import { NomeComAlcunha } from "./ui/NomeComAlcunha";
import { ScrollText, Settings, Users } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { useModoJogador } from "./modoJogador";
import { FaixaCapa, useCapaCampanha } from "./CapaCampanha";
import { RetratoQuadrado } from "./RetratoCombate";
import { useAbrirEmAba } from "./abrirEmAba";
import { useAbrirConsulta } from "./compendio/ConsultaCarta";
import { identidadeSpec } from "./compendio/navegacao";
import { AventureirosContext } from "./AventureirosContext";
import { fonteAventureirosDoInicio } from "./personagensCampanha";
import { useCapa, useFichas, useRegistros } from "./RegistrosContext";
import { fonteDiario, useVersaoRegistros } from "./registrosStore";
import { CampaignPanel } from "./CampaignPanels";
import { useCampaigns } from "./CampaignsContext";
import { lembrado, lembrar, type Memoria } from "./memoria";
import { Esqueleto } from "./ui/Esqueleto";
import type { Res } from "./campaigns";
import { formatarDataHarptos, maisRecenteCompartilhada, primeiroParagrafo, resumirTexto, type Aventureiro, type EntradaDiario, type FonteAventureiros, type FonteDiario } from "./inicio";
import type { NavMode } from "./navigation";
import { useUnsaved } from "./unsaved";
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
  const capa = useCapaCampanha(id), unsaved = useUnsaved(), { activeId, setActive } = useCampaigns();
  /** Abre as Configurações da campanha; se esta não for a ativa, ela passa a ser (as Configurações sempre tratam da ativa). */
  const abrirConfiguracoes = async () => { if (id !== activeId) { if (!(await unsaved.confirmAll())) return; setActive(id); } onOpen({ kind: "secao", ref: "configuracoes" }, "new"); };
  if (!api && !consulta) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Conta necessária para usar campanhas.</div></div>;
  if (!mem) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Você não participa desta campanha (ou ela foi removida).</div></div>;
  const isMaster = mem.role === "mestre", descricao = mem.campaign.description;
  const memoria = (parte: string): Memoria | undefined => (regApi ? { dono: regApi, chave: `${parte}|${user?.id}|${id}|${mem.role}` } : undefined);
  return <div className="home" data-testid="campanha-inicio">
    <FaixaCapa capa={capa} nome={mem.campaign.name} acao={isMaster && <button type="button" className="home-edit" aria-label="Configurações da campanha" title="Configurações da campanha" onClick={() => void abrirConfiguracoes()}><Settings size={14} aria-hidden="true"/><span className="home-edit-texto">Configurações</span></button>}/>
    {capa.msg && <div className="notice err" role="alert">{capa.msg}</div>}
    {descricao && <p className="home-desc">{descricao}</p>}
    <Aventureiros campaignId={id} fonte={aventureiros ?? fonteAv ?? undefined} onOpenContent={onOpenContent} mestre={isMaster} memoria={memoria("aventureiros")}/>
    <div className="home-columns">
      <DiarioPrevia campaignId={id} isMaster={isMaster} fonte={diarioFonte} onOpenContent={onOpenContent} onOpen={onOpen} memoria={memoria("diario")}/>
      <div className="home-people"><CampaignPanel id={id} readOnly onGerenciar={isMaster ? () => void abrirConfiguracoes() : undefined}/></div>
    </div>
  </div>;
}
