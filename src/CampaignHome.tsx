import "./configuracoes.css";
// Início da campanha: capa, último diário, locais fixados (+ Documentos) e o grupo (aventureiros e companheiros). É a aba `campanha:<id>` (mesma entidade de sempre).
// Capa, Diário e Personagens ainda não têm módulo/persistência: cada seção recebe uma fonte opcional (ver inicio.ts) e,
// sem ela, mostra um estado honesto "ainda não disponível". Nada aqui inventa dados nem cria um segundo Diário.
import { detalheDeFicha } from "./compendio/camposDePessoa";
import { BookPlus, FileText, Gift, MapPin, Pin, Settings, UserPlus, Users } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { useModoJogador } from "./modoJogador";
import { FaixaCapa, useCapaCampanha } from "./CapaCampanha";
import { useAbrirEmAba } from "./abrirEmAba";
import { identidadeSpec, registroSpec } from "./compendio/navegacao";
import { AventureirosContext } from "./AventureirosContext";
import { CartoesCategoria } from "./compendio/ComponentesCategoria";
import { useLinhasCampanha, type LinhaCompendio } from "./compendio/consulta";
import { pedirAbaDasConfiguracoes } from "./ConfiguracoesCampanha";
import { useFixados } from "./compendio/fixados";
import { useCompanheirosDoGrupo } from "./compendio/companheirosDoGrupo";
import { useJogadoresCampanha } from "./jogadoresCampanha";
import { useLocaisDoInicio } from "./compendio/locaisInicio";
import { usePais } from "./compendio/LocaisExplorador";
import { tipoEmLugar } from "./compendio/campos";
import { ImagemRegistro } from "./compendio/VisaoRegistro";
import { useCiclo } from "./CicloPersonagens";
import { EstadoNoCartao } from "./npc/EstadoNoCartao";
import { useFichasComNpcs, useVidas } from "./npc/estado";
import { useVitais } from "./vitais/loja";
import { useMaximos } from "./vitais/combate";
import "./compendio/compendio-categorias.css";
import { fonteAventureirosDoInicio } from "./personagensCampanha";
import { useCapa, useFichas, useRegistros } from "./RegistrosContext";
import { avisarRegistros, fonteDiario, proximoNumeroSessao, useVersaoRegistros } from "./registrosStore";
import { DistribuirItens } from "./itens/DistribuirItens";
import { EditorConhecimento } from "./compendio/RegistrosCampanha";
import { pedirEdicao } from "./Diario";
import { avisarConhecimento, useCodexApi } from "./compendio/conhecimento";
import { useCampaigns } from "./CampaignsContext";
import { lembrado, lembrar, type Memoria } from "./memoria";
import { Esqueleto } from "./ui/Esqueleto";
import type { Res } from "./campaigns";
import { formatarDataHarptos, maisRecenteCompartilhada, resumoDoDiario, primeiroTituloDoDiario, type Aventureiro, type EntradaDiario, type FonteAventureiros, type FonteDiario } from "./inicio";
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

export function DiarioPrevia({ campaignId, isMaster, fonte, onOpenContent, memoria }: { memoria?: Memoria; campaignId: string; isMaster: boolean; fonte?: FonteDiario; onOpenContent: (s: TabSpec) => void; onOpen?: (s: TabSpec, mode?: NavMode) => void }) {
  const papel = isMaster ? "mestre" : "jogador", { aoClicarDireito } = useAbrirEmAba();
  const v = useVersaoRegistros();   // recarrega a prévia quando o Diário muda
  const st = useFonte(`${campaignId}|${papel}|${v}|${useModoJogador().ativa}`, fonte ? () => fonte.maisRecente(campaignId, papel) : null, memoria);
  let corpo;
  if (!st) corpo = <p className="muted" data-testid="diario-indisponivel">O Diário ainda não está disponível nesta versão.</p>;
  else if (st.s === "carregando") corpo = <Esqueleto forma="diario" texto="Carregando o Diário…" onTentar={st.recarregar}/>;
  else if (st.s === "erro") corpo = <div className="notice err" role="alert">{st.msg} <button type="button" className="btn-link" onClick={st.recarregar}>Tentar de novo</button></div>;
  else {
    const e: EntradaDiario | null = st.data ? maisRecenteCompartilhada([st.data]) : null;   // defesa: privada nunca aparece aqui
    if (!e) corpo = <p className="muted" data-testid="diario-vazio">Nenhuma entrada compartilhada ainda.</p>;
    else {
      const data = formatarDataHarptos(e.dataSessao), texto = resumoDoDiario(e.conteudo, 360), subtitulo = primeiroTituloDoDiario(e.conteudo), spec: TabSpec = { kind: "documento", ref: e.id, title: typeof e.numero === "number" ? `Sessão ${e.numero} · ${e.titulo}` : e.titulo };
      // o cartão inteiro abre o registro: não há links pequenos dentro dele
      corpo = <button type="button" className="home-diario-card" onClick={() => onOpenContent(spec)} onContextMenu={ev => aoClicarDireito(ev, spec)}>
        <span className="home-diario-tag">{typeof e.numero === "number" ? `Última sessão · Sessão ${e.numero}` : "Último diário"}</span><h2>{e.titulo}</h2>{data && <time className="muted">{data}</time>}
        {(subtitulo || texto) && <p>{subtitulo && <strong className="home-diario-sub">{subtitulo}</strong>}{texto}</p>}<span className="home-diario-abrir">Abrir no Diário →</span></button>;
    }
  }
  return <section className="home-sec home-diario" aria-label="Diário">{corpo}</section>;
}

/** Grupo: todos os aventureiros em jogo e os companheiros, na mesma linha da lista de Personagens (retrato redondo, PV). NPCs comuns não entram. */
export function Aventureiros({ campaignId, fonte, onOpenContent, mestre = false, memoria, onGerenciar }: { memoria?: Memoria; campaignId: string; fonte?: FonteAventureiros; onOpenContent: (s: TabSpec) => void; mestre?: boolean; /** Só o mestre: abre as Configurações, onde ficam as pessoas da campanha. */ onGerenciar?: () => void }) {
  /** O próprio personagem abre a ficha; os demais (e o mestre) veem a carta de identidade pública. */
  const destino = (a: Aventureiro): TabSpec => (a.meu && !mestre ? { kind: "ficha", ref: a.id, title: `Ficha: ${a.nome}` } : identidadeSpec(a.id, a.nome));
  const st = useFonte(`${campaignId}|${useVersaoRegistros()}|${useModoJogador().ativa}`, fonte ? () => fonte.listar(campaignId) : null, memoria);
  // companheiros: personagens que viraram NPC e NPCs marcados, como em Personagens; PV só de quem a pessoa pode ver (mestre e o próprio)
  const deServidor = useCompanheirosDoGrupo(), jogador = useJogadoresCampanha(), ciclo = useCiclo(), fichas = useFichas(), linhasDaCampanha = useLinhasCampanha().rows;
  const comNpcs = useFichasComNpcs(fichas, mestre), vidas = useVidas();
  const ativos = st && st.s === "ok" ? st.data : [];
  const companheiros = useMemo(() => linhasDaCampanha.filter(r => (r.category === "npc" && (r.entry?.fields?.companion === "sim" || deServidor?.has(r.id))) || (r.category === "character" && r.pc?.situacao === "npc" && ciclo.companheiroDe(r.id) && (mestre || ciclo.visivelDe(r.id)))), [linhasDaCampanha, ciclo, mestre, deServidor]);
  const ids = [...ativos.filter(a => mestre || a.meu).map(a => a.id), ...(mestre ? companheiros.map(c => c.id) : [])];
  const vit = useVitais(comNpcs.api, ids, campaignId), maximos = useMaximos(ids.flatMap(i => { const l = vit.ver(i); return l ? [l] : []; }));
  const estado = (id: string) => { const vital = vit.ver(id), vitalidade = vidas.estadoDe(id); return vital || vitalidade === "desconhecido" ? <EstadoNoCartao vital={vital} maximo={maximos.get(id)} vitalidade={vitalidade ?? "vivo"}/> : undefined; };
  const linhas: LinhaCompendio[] = [
    ...ativos.map((a): LinhaCompendio => ({ id: a.id, title: a.nome, alcunha: a.alcunha ?? null, category: "character", body: "", image: a.retratoUrl ?? null, spec: destino(a), meu: !!a.meu && !mestre,
      subtitle: [a.raca, a.classe, a.nivel != null ? `nível ${a.nivel}` : null, a.meu && !mestre ? null : jogador(a.ownerId)].filter(Boolean).join(" · "), rodape: a.meu && !mestre ? "Meu personagem" : undefined, estado: estado(a.id) })),
    ...companheiros.map((c): LinhaCompendio => ({ ...c, selos: ["companheiro"], subtitle: c.pc ? detalheDeFicha(c.pc) : [c.entry?.fields?.race, c.entry?.fields?.occupation].filter(Boolean).join(" · ") || "Companheiro", estado: estado(c.id) })),
  ];
  let corpo;
  if (!st) corpo = <p className="muted" data-testid="aventureiros-indisponivel">Os personagens ainda não estão disponíveis nesta versão.</p>;
  else if (st.s === "carregando") corpo = <Esqueleto forma="pessoas" n={6} texto="Carregando aventureiros…" onTentar={st.recarregar}/>;
  else if (st.s === "erro") corpo = <div className="notice err" role="alert">{st.msg} <button type="button" className="btn-link" onClick={st.recarregar}>Tentar de novo</button></div>;
  else if (linhas.length === 0) corpo = <p className="muted" data-testid="aventureiros-vazio">Nenhum aventureiro vinculado a esta campanha.</p>;
  else corpo = <CartoesCategoria rows={linhas} view="lista" onOpen={onOpenContent} listLabel="Aventureiros e companheiros" enxuto padraoPersonagem/>;
  return <section className="home-sec home-grupo" aria-label="Aventureiros"><h2><Users size={16} aria-hidden="true"/> Grupo{linhas.length > 0 && <small> ({linhas.length})</small>}<button type="button" className="btn-link home-gerenciar" onClick={() => onOpenContent({ kind: "secao", ref: "personagens", title: "Personagens" })}>Todos os personagens →</button></h2>{corpo}
    {onGerenciar && <button type="button" className="btn-link home-gerenciar-rodape" onClick={onGerenciar}>Gerenciar pessoas</button>}</section>;
}

/** Locais fixados (no máximo 2, os primeiros da ordem de fixação) com foto retangular, e o acesso aos Documentos. */
export function LocaisFixados({ onOpen, mestre }: { onOpen: (s: TabSpec, mode?: NavMode) => void; mestre: boolean }) {
  const { rows } = useLinhasCampanha(), fx = useFixados("locais"), { aoClicarDireito } = useAbrirEmAba(), { ids: escolhidos, esperando } = useLocaisDoInicio();
  const locais = rows.filter(r => r.category === "location");
  // 1) os que o mestre escolheu para todos (0088); 2) os fixados da própria pessoa; sem nenhum, a seção não aparece (nada de locais sorteados)
  const doMestre = (escolhidos ?? []).map(id => locais.find(l => l.id === id)).filter((l): l is LinhaCompendio => !!l);
  const pessoais = fx.ordenar(locais);
  const fixados = (doMestre.length ? doMestre : pessoais.length ? pessoais : []).slice(0, 2);
  // enquanto a escolha do mestre não chega (no máximo 6 s), a seção mostra o esqueleto das fotos em vez de aparecer de repente
  const [espera, setEspera] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setEspera(false), 6000); return () => window.clearTimeout(t); }, []);
  const carregando = espera && esperando && fixados.length === 0;
  const pais = usePais(useCampaigns().active?.campaign.id, fixados);
  const tipoDe = (l: LinhaCompendio) => tipoEmLugar(l.entry?.fields?.type, locais.find(x => x.id === pais?.get(l.id))?.title) || l.subtitle;
  return <section className="home-sec home-locais" aria-label="Locais em destaque">
    {(fixados.length > 0 || mestre || carregando) && <div className="home-locais-topo"><h2><MapPin size={16} aria-hidden="true"/> Locais em destaque</h2>
      <button type="button" className="btn-link home-gerenciar" onClick={() => onOpen({ kind: "categoria", ref: "locais", title: "Locais" })}>Todos os locais →</button></div>}
    {carregando ? <Esqueleto forma="locais" n={2} texto="Carregando locais…"/> : fixados.length > 0 ? <ul className="home-locais-lista" data-n={fixados.length}>{fixados.map(l => <li key={l.id}><button type="button" className="home-local" onClick={() => onOpen(l.spec)} onContextMenu={ev => aoClicarDireito(ev, l.spec)}>
        <span className="home-local-foto">{l.entry ? <ImagemRegistro entry={l.entry} tamanho={320}/> : <MapPin size={22} aria-hidden="true"/>}</span>
        <span className="home-local-texto"><strong>{l.title}</strong><small>{tipoDe(l)}</small></span></button></li>)}</ul>
      // sem fixados: o jogador não vê a seção (só o botão Documentos); o mestre ganha um convite discreto que leva à lista de Locais
      : mestre ? <button type="button" className="home-local-vazio" onClick={() => onOpen({ kind: "categoria", ref: "locais", title: "Locais" })}><Pin size={14} aria-hidden="true"/> Escolha um local para destacar aqui</button> : null}
    <button type="button" className="btn-secondary home-documentos" onClick={() => onOpen({ kind: "categoria", ref: "descobertas", title: "Documentos" })}><FileText size={14} aria-hidden="true"/> Documentos</button>
  </section>;
}

/** Ações rápidas do mestre, só ícones, no canto da capa (o que já está no menu do topo não se repete aqui). */
function useAcoesDoMestre(campaignId: string, onOpenContent: (s: TabSpec) => void) {
  const regApi = useRegistros(), codex = useCodexApi(), [distribuindo, setDistribuindo] = useState(false), [criandoNpc, setCriandoNpc] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const novaEntrada = async () => {
    if (!regApi || ocupado) return; setOcupado(true); setErro("");
    const numero = await proximoNumeroSessao(regApi, campaignId);
    const r = await regApi.create({ kind: "diary", campaignId, title: "Nova sessão", visibility: "private", meta: numero ? { numero } : {} });
    setOcupado(false);
    if (!r.ok) { setErro(r.error); return; }
    pedirEdicao(r.data.id, true); avisarRegistros(); onOpenContent({ kind: "documento", ref: r.data.id, title: r.data.title });
  };
  const botoes = <>
    {regApi && <button type="button" className="home-acao" aria-label="Nova entrada no Diário" title="Nova entrada no Diário" disabled={ocupado} onClick={() => void novaEntrada()}><BookPlus size={16} aria-hidden="true"/></button>}
    {codex?.distribuirDoCatalogo && <button type="button" className="home-acao" aria-label="Distribuir itens e moedas" title="Distribuir itens e moedas" onClick={() => setDistribuindo(true)}><Gift size={16} aria-hidden="true"/></button>}
    <button type="button" className="home-acao" aria-label="Criar NPC rápido" title="Criar NPC rápido" onClick={() => setCriandoNpc(true)}><UserPlus size={16} aria-hidden="true"/></button></>;
  const janelas = <>
    {erro && <div className="notice err" role="alert">{erro}</div>}
    {distribuindo && <DistribuirItens onFechar={() => setDistribuindo(false)}/>}
    {criandoNpc && <EditorConhecimento category="npc" entry={null} onDone={id => { setCriandoNpc(false); if (!id) return; avisarRegistros(); avisarConhecimento(); onOpenContent(registroSpec(id)); }}/>}</>;
  return { botoes, janelas };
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
  const acoes = useAcoesDoMestre(id, onOpenContent), capa = useCapaCampanha(id), unsaved = useUnsaved(), { activeId, setActive } = useCampaigns();
  /** Abre as Configurações da campanha; se esta não for a ativa, ela passa a ser (as Configurações sempre tratam da ativa). */
  const abrirConfiguracoes = async (aba?: "participantes") => { if (id !== activeId) { if (!(await unsaved.confirmAll())) return; setActive(id); } pedirAbaDasConfiguracoes(aba ?? null); onOpen({ kind: "secao", ref: "configuracoes" }, "new"); };
  if (!api && !consulta) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Conta necessária para usar campanhas.</div></div>;
  if (!mem) return <div className="auth"><h1>Campanha</h1><div className="notice" role="status">Você não participa desta campanha (ou ela foi removida).</div></div>;
  const isMaster = mem.role === "mestre";
  const memoria = (parte: string): Memoria | undefined => (regApi ? { dono: regApi, chave: `${parte}|${user?.id}|${id}|${mem.role}|${previa ? "previa" : "real"}` } : undefined);
  return <div className="home" data-testid="campanha-inicio">
    <FaixaCapa capa={capa} nome={mem.campaign.name} convite={isMaster} acao={isMaster && <div className="home-cover-acoes">{!previa && acoes.botoes}<button type="button" className="home-edit" aria-label="Configurações da campanha" title="Configurações da campanha" onClick={() => void abrirConfiguracoes()}><Settings size={14} aria-hidden="true"/><span className="home-edit-texto">Configurações</span></button></div>}/>
    {isMaster && !previa && acoes.janelas}
    {capa.msg && <div className="notice err" role="alert">{capa.msg}</div>}
    <div className="home-topo">
      <DiarioPrevia campaignId={id} isMaster={isMaster} fonte={diarioFonte} onOpenContent={onOpenContent} onOpen={onOpen} memoria={memoria("diario")}/>
      <LocaisFixados onOpen={onOpen} mestre={isMaster && !previa}/>
    </div>
    <Aventureiros campaignId={id} fonte={aventureiros ?? fonteAv ?? undefined} onOpenContent={onOpenContent} mestre={isMaster} memoria={memoria("aventureiros")} onGerenciar={isMaster && !previa ? () => void abrirConfiguracoes("participantes") : undefined}/>
  </div>;
}
