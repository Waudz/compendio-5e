import { EVENTO_ABA_DA_FICHA } from "./recebidos";
import { avisarAtencao, avisarSucesso } from "../ui/aviso";
// Ficha de jogo (D&D 5e 2014): cabeçalho compartilhado e exatamente três abas (Ficha, Habilidades, Inventário), iguais no computador e no
// celular. Os cálculos vêm do motor `regras-2014`; o que muda durante o jogo é guardado no próprio rascunho (`estadoJogo`). A aba, a
// rolagem de cada aba e a exibição do inventário são lembradas nesta sessão do navegador, por personagem.
import { Condicoes } from "../ui/Condicoes";
import { Exaustao } from "../ui/Exaustao";
import { AjusteDePv } from "../ui/AjusteDePv";
import { ehMulticlasse } from "../criador/classes-do-personagem";
import { rotuloDasClasses2014 } from "../criador/regras-2014";
import { useConhecimento } from "../compendio/conhecimento";
import { apresentarNome, apresentarNomeDaFicha, alcunhaDoNpc, exibicaoDoNpc } from "../rules/nome-exibicao";
import { HeartPulse, UserRound, Leaf, Swords, BookOpen, Dumbbell } from "lucide-react";
import { MenuDeAcoes, type AcaoDeMenu } from "../ui/MenuDeAcoes";
import { PedidoDeIdentidadeContext } from "./pedidoDeEdicao";
import type { EtapaId } from "../criador/pendencias";
import { useVidas } from "../npc/estado";
import { useModoJogador } from "../modoJogador";
import { useRegistros } from "../RegistrosContext";
import { cartaoPublico } from "../fichas";
import { presentation } from "../rules/public-identity";
import { JanelaDeEstado } from "../npc/ControleVital";
import {useCiclo} from "../CicloPersonagens";
import './ficha.css';
import { ChevronsUp, Coffee, Droplet, Flame, Image as ImageIcon, Moon, MoreVertical, Pencil, Shield, Skull, Snowflake, Zap, type LucideIcon } from "lucide-react";
import { Indicador, IndicadorPV } from "../dnd/elementos";
import { useRetratoDoRegistro } from "../npc/RetratoDoNpc";
import { CampoRetrato } from "../criador/CampoRetrato";
import { Modal } from "../ui/Modal";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { label2014, raceTraits2014, resourceLabel2014, selected2014, sheet2014, statistics2014 } from "../criador/regras-2014";
import { origem2014 } from "../criador/origens-2014";
import { retratoValido } from "../fichas";
import { RetratoQuadrado } from "../RetratoCombate";
import type { CharacterDraft } from "../rules/character-domain";
import { useFecharMenu } from "../useFecharMenu";
import type { TabSpec } from "../workspace";
import { AbaFicha } from "./AbaFicha";
import { AbaMagias } from "./AbaMagias";
import { conjuracaoDaFicha } from "./magiasUI";
import { CabecalhoFicha, CartaEmbutidaContext, TAMANHO_RETRATO_FICHA } from "./CabecalhoFicha";
import { AbaHabilidades, type FiltroHab } from "./AbaHabilidades";
import { abaVizinha, useGestoAbas } from "./gestoAbas";
import { useVersaoCatalogo } from "../catalogue/campanha";
import { GrupoNaFicha } from "../grupo/InventarioDoGrupo";
import { AbaInventario, type FiltroInv, type VistaInv } from "./AbaInventario";
import { definirExaustao, deslocamentoComExaustao, pvMaximoComExaustao, defesasDerivadas, descansoCurto, descansoLongo, lerEstadoJogo, resumoDeDescanso, ROTULO_DEFESA, somaTemporaria, type AlvoMod } from "./estadoJogo";
import type { AcaoVital } from "../vitais/vitais";
import { metros, sinal } from "./tipos";
import type { ChaveMoeda } from "../moedas/moedas";

export type AbaId = string;
import { AcoesDoRegistroContext } from "./acoesDoRegistro";
import { AbasExtrasContext, InventarioExtraContext } from "./abasExtras";
const ABAS: [AbaId, string][] = [["ficha", "Ficha"], ["habilidades", "Habilidades"], ["magias", "Magias"], ["inventario", "Inventário"], ["identidade", "Sobre"]];
type Memoria = { aba: AbaId; rolagem: Partial<Record<AbaId, number>>; vista: VistaInv; filtro: FiltroInv; filtroHab: FiltroHab };
const PADRAO: Memoria = { aba: "ficha", rolagem: {}, vista: "lista", filtro: "todos", filtroHab: "todas" };
const lerMemoria = (chave: string): Memoria => {
  try { const m = JSON.parse(sessionStorage.getItem(chave) ?? "null") as Partial<Memoria> | null; return m && typeof m.aba === "string" ? { ...PADRAO, ...m, rolagem: { ...m.rolagem } } : { ...PADRAO, rolagem: {} }; }
  catch { return { ...PADRAO, rolagem: {} }; }
};
/** Quem rola a ficha: o primeiro ancestral (ou ela mesma) com rolagem própria; senão, o documento. */
function quemRola(el: HTMLElement): Element {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if (o === "auto" || o === "scroll") return n; }
  return document.scrollingElement ?? document.documentElement;
}
/** Para qual aba um arrasto leva (ou `null` se não for um gesto horizontal claro). */
export function abaDoGesto(atual: AbaId, dx: number, dy: number): AbaId | null {
  return abaVizinha(ABAS.map(([id]) => id), atual, dx, dy);
}

export type FichaJogoProps = {
  draft: CharacterDraft; campanha: string;
  /** Identifica usuário, campanha e personagem (memória de aba e rolagem). */
  memoria: string;
  onChange: (d: CharacterDraft) => void; onOpenContent: (s: TabSpec) => void;
  /** Abre a edição na parte escolhida (a identidade fica na aba); sem parte, na identidade. */ onEditar: (etapa?: EtapaId) => void; onProgredir: () => void; /** Abre a edição na primeira escolha que falta. */ onResolver?: () => void;
  /** Cura pelas Mãos no servidor; `alvo` nulo é o próprio personagem. */ curarComMaos?: (pontos: number, alvo: string | null, modo: "curar" | "neutralizar") => Promise<string | null>;
  /** Moedas em uso na campanha (`null` enquanto carregam). */
  moedas?: readonly ChaveMoeda[] | null;
  /** O mestre pode entregar talentos, magias e habilidades. */
  podeConceder?: boolean;
  /** Estado do salvamento e avisos (conflito, recuperação, sincronização). */
  salvamento?: ReactNode; avisos?: ReactNode;
  /** Conteúdo da aba Identidade (a projeção pública do mesmo personagem). */
  identidade?: ReactNode;
  /** Ficha de outra pessoa (ex.: personagem-NPC): a identidade se edita no criador, onde ficam os olhos do mestre, e não na janela da aba. */ identidadePeloCriador?: boolean;
  /** PV, temporários, condições e salvaguardas contra a morte: operações aplicadas na fonte única. */
  vital: (acao: AcaoVital) => void;
  /** Usa uma unidade de um item, com a cura informada. Devolve a mensagem de erro, ou `null`. */
  identificarExemplar?: (instancia: string) => Promise<string | null>;
  sintonizar?: (instancia: string, ativa: boolean) => Promise<string | null>;
  usarItem: (instancia: string, cura: number) => Promise<string | null>;
  /** Cura outro personagem (0031); ausente onde não há como gravar. */ usarEmOutro?: (instancia: string, cura: number, alvo: string) => Promise<string | null>;
  /** Transfere unidades a outro personagem da campanha. Ausente quando não há ficha no servidor. */
  transferir?: (destino: string, instancia: string, quantidade: number) => Promise<string | null>;
  transferirMoedas?: (destino: string, moeda: ChaveMoeda, quantidade: number) => Promise<string | null>;
  /** Identificador deste personagem (para não se oferecer como destino). */
  personagemId?: string; campaignId?: string;
  /** Ficha de NPC: o ciclo de vida dos aventureiros não se aplica. */
  semCiclo?: boolean;
};

export default function FichaJogo({ identidadePeloCriador, draft, memoria, onChange, onOpenContent, onEditar, onProgredir, salvamento, avisos, vital, onResolver, curarComMaos, usarItem, usarEmOutro, transferir, transferirMoedas, identificarExemplar, sintonizar, personagemId, semCiclo, campaignId, podeConceder, moedas, identidade }: FichaJogoProps) {
  const doRegistro = useRetratoDoRegistro()?.imagem, retrato = doRegistro ?? (retratoValido(draft.portrait) ? draft.portrait : null);
  const ciclo=useCiclo();
  const catalogo = useVersaoCatalogo();
  const sheet = useMemo(() => sheet2014({ ...draft, name: draft.name.trim() || "Sem nome" }), [draft, catalogo]);
  const base = useMemo(() => statistics2014({ ...draft, name: draft.name.trim() || "Sem nome" }), [draft, catalogo]);
  const estado = lerEstadoJogo(draft);
  const chave = `compendio5e:ficha:${memoria}`;
  const [mem, setMem] = useState<Memoria>(() => lerMemoria(chave));
  const guardada = useRef(mem);
  const guardar = useCallback((m: Memoria) => { guardada.current = m; try { sessionStorage.setItem(chave, JSON.stringify(m)); } catch { /* sem armazenamento: só não lembra */ } }, [chave]);
  const mudarMemoria = (patch: Partial<Memoria>) => { const m = { ...guardada.current, ...patch }; guardar(m); setMem(m); };
  const raiz = useRef<HTMLDivElement>(null);
  const [topoFora, setTopoFora] = useState(false);
  useEffect(() => {
    const el = raiz.current?.querySelector(".ficha-cabecalho"); if (!el || typeof IntersectionObserver === "undefined") return;
    const o = new IntersectionObserver(([e]) => setTopoFora(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(el); return () => o.disconnect();
  }, []);
  // um aviso de item recebido pede o Inventário com a ficha já aberta
  useEffect(() => {
    const ir = (e: Event) => { if ((e as CustomEvent<string>).detail === chave) { const m: Memoria = { ...guardada.current, aba: "inventario" }; guardar(m); setMem(m); } };
    window.addEventListener(EVENTO_ABA_DA_FICHA, ir); return () => window.removeEventListener(EVENTO_ABA_DA_FICHA, ir);
  }, [chave, guardar]);

  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const rola = quemRola(el), alvo: EventTarget = rola === document.scrollingElement ? window : rola;
    // elemento oculto (outra aba do espaço de trabalho) informa rolagem zero: não sobrescreve a posição lembrada
    const aoRolar = () => { if (el.getClientRects().length) guardar({ ...guardada.current, rolagem: { ...guardada.current.rolagem, [guardada.current.aba]: rola.scrollTop } }); };
    alvo.addEventListener("scroll", aoRolar, { passive: true });
    return () => alvo.removeEventListener("scroll", aoRolar);
  }, [guardar]);
  // ao montar (volta de outro menu), a ficha reaparece onde estava; entre abas quem cuida é a regra única de `ui/abasFixas`
  useLayoutEffect(() => {
    const el = raiz.current; if (!el) return;
    const y = guardada.current.rolagem[guardada.current.aba];
    if (y !== undefined) quemRola(el).scrollTop = y;
  }, []);

  const trocarAba = (aba: AbaId) => {
    if (aba !== mem.aba) mudarMemoria({ aba });
  };

  const extras = useContext(AbasExtrasContext), inventarioExtra = useContext(InventarioExtraContext);
  const temMagias = conjuracaoDaFicha({ draft, sheet, stats: base, estado }).tem;
  const abas: [AbaId, string][] = [...ABAS.filter(([id]) => (identidade || id !== "identidade") && (temMagias || id !== "magias")), ...extras.map((e): [AbaId, string] => [e.id, e.rotulo])];
  const aba: AbaId = abas.some(([id]) => id === mem.aba) ? mem.aba : "ficha";
  // um só "Editar": a parte escolhida abre a identidade (na aba) ou a etapa certa do criador
  const [pedidoDeIdentidade, setPedidoDeIdentidade] = useState(false);
  const pedido = useMemo(() => ({ pendente: pedidoDeIdentidade, consumir: () => setPedidoDeIdentidade(false) }), [pedidoDeIdentidade]);
  const partesParaEditar: AcaoDeMenu[] = [
    ...(identidade ? [{ rotulo: "Identidade", icone: UserRound, acao: identidadePeloCriador || (!!personagemId && ciclo.situacaoDe(personagemId) === "npc") ? () => onEditar("identidade") : () => { mudarMemoria({ aba: "identidade" }); setPedidoDeIdentidade(true); } }] : []),
    { rotulo: "Raça", icone: Leaf, acao: () => onEditar("raca") }, { rotulo: "Classe e nível", icone: Swords, acao: () => onEditar("classe") },
    { rotulo: "Origem", icone: BookOpen, acao: () => onEditar("origem") }, { rotulo: "Atributos", icone: Dumbbell, acao: () => onEditar("atributos") },
  ];
  const gesto = useGestoAbas(abas.map(([id]) => id), aba, trocarAba);

  const temp = (a: AlvoMod) => somaTemporaria(estado, a);
  // os modificadores temporários entram só no que é exibido; a construção do personagem não muda
  const stats = base;
  // "Ver como jogador": nome e raça são os da identidade pública, como os outros jogadores veem
  const previa = useModoJogador().ativa, registros = useRegistros();
  const [publica, setPublica] = useState<{ nome: string; alcunha: string | null; raca: string | null } | null>(null);
  useEffect(() => {
    setPublica(null);
    if (!previa || !registros || !personagemId) return; let vivo = true;
    void registros.get(personagemId).then(r => { const c = r.ok && r.data ? cartaoPublico(r.data.meta) : null; if (vivo && c) setPublica({ ...presentation(c), raca: c.race ?? null }); });
    return () => { vivo = false; };
  }, [previa, registros, personagemId]);
  const raca = publica?.raca ?? label2014(draft.raceId), subclasse = selected2014(draft, "subclass")[0];
  const defesas = [...defesasDerivadas(draft, raceTraits2014(draft), selected2014(draft, "dragon-ancestry")[0]), ...estado.defesas];
  const pvMax = pvMaximoComExaustao(sheet.maxHp, estado.exaustao);
  const extra = (alvo: AlvoMod) => (temp(alvo) !== 0 ? <small className="ficha-temp">{sinal(temp(alvo))} temp.</small> : null);
  const propsAba = { draft, sheet, stats, estado, onChange, onOpenContent, vital };

  const origem = origem2014(draft.backgroundId)?.nome ?? label2014(draft.backgroundId);
  const [editandoRetrato, setEditandoRetrato] = useState(false), [alterandoEstado, setAlterandoEstado] = useState(false), vidas = useVidas();
  const [encaixe, setEncaixe] = useState<HTMLElement | null>(null);
  const nomeReal = draft.name.trim() || "Personagem sem nome";
  // NPC: a identidade é a página dele no Compêndio
  const npc = useConhecimento().items.find(e => e.id === personagemId && e.category === "npc");
  const visto = npc ? apresentarNome(npc.title, alcunhaDoNpc(npc.fields), exibicaoDoNpc(npc.fields)) : (publica ?? apresentarNomeDaFicha(nomeReal, draft.nickname, draft.nameDisplay)), nomeExibido = visto.nome;
  return <div ref={raiz} className="content ficha auth wide ficha-jogo sistema-dnd" data-testid="ficha-guiada-leitura" {...gesto}><div className="ficha-largura">
    <section className="ficha-cabecalho" aria-label="Resumo do personagem">
      <CabecalhoFicha nome={nomeExibido}
        onEditarRetrato={() => setEditandoRetrato(true)}
        retrato={<span className="ficha-retrato"><RetratoQuadrado tipo="personagem" tamanho={TAMANHO_RETRATO_FICHA} src={retrato} ampliar={retrato ? nomeExibido : undefined}/></span>}
        linhas={<>{visto.alcunha && <p className="identidade-alcunha"><em>{visto.alcunha}</em></p>}
          <p className="ficha-linha-origem">{[raca, rotuloDasClasses2014(draft) + (subclasse && !ehMulticlasse(draft) ? ` (${label2014(subclasse)})` : ""), origem].join(" · ")}</p>
          <p className="ficha-linha-nivel">Nível {draft.level}</p></>}
        acoes={<><MenuDeAcoes rotulo="Editar personagem" texto="Editar" icone={Pencil} acoes={partesParaEditar}/>
          <MenuAcoes onEstado={podeConceder && personagemId && vidas.disponivel ? () => setAlterandoEstado(true) : undefined} nivel={{ maximo: draft.level >= 20, acao: onProgredir }} onRetrato={() => setEditandoRetrato(true)} ciclo={personagemId && !semCiclo && ciclo.disponivel ? (podeConceder ? { rotulo: "Gerenciar personagem", acao: () => ciclo.gerenciar(personagemId) } : { rotulo: "Excluir personagem", perigo: true, acao: () => ciclo.pedirRenuncia(personagemId) }) : undefined}/></>}/>
      <div className="ficha-numeros">
        <Indicador tipo="ca" rotulo="CA" valor={stats.ac + temp("ac")} extra={extra("ac")}/>
        <IndicadorPV atual={Math.min(draft.currentHp, pvMax)} maximo={pvMax} temporarios={draft.temporaryHp} morto={estado.exaustao >= 6}/>
        <Indicador tipo="iniciativa" rotulo="Iniciativa" valor={sinal(stats.initiative + temp("initiative"))} extra={<>{extra("initiative")}{estado.exaustao >= 1 && <abbr className="ficha-desv" title="desvantagem">D</abbr>}</>}/>
        <Indicador tipo="percepcao" rotulo="Percepção passiva" valor={stats.passivePerception + temp("passivePerception")} extra={extra("passivePerception")}/>
        <Indicador tipo="deslocamento" rotulo="Deslocamento" valor={metros(deslocamentoComExaustao(Math.max(0, stats.speed + temp("speed")), estado.exaustao))} extra={<>{stats.flight !== undefined && <small>{stats.flight ? `voo ${metros(deslocamentoComExaustao(Math.max(0, stats.flight + temp("speed")), estado.exaustao))}` : "sem voo com essa armadura"}</small>}{extra("speed")}</>}/>
        <Indicador tipo="proficiencia" rotulo="Proficiência" valor={sinal(stats.prof)}/>
      </div>
      <div className="ficha-painel-jogo">
        <div className="ficha-controles">
          <AjusteDePv pv={draft.currentHp} temp={draft.temporaryHp} maximo={pvMax} concentracao={estado.concentracao} onAcao={vital}/>
        </div>
        {/* condições crescem para baixo: a calculadora de PV não sai do lugar */}
        <div className="ficha-estados">
          <Exaustao nivel={estado.exaustao} onNivel={n => onChange(definirExaustao(draft, n))}/>
          <Condicoes ativas={estado.condicoes} semExaustao onAlternar={(nome, ativa) => vital({ tipo: "condicao", nome, ativa })}/>
          {estado.concentracao && <span className="ficha-etiqueta" title="Concentração ativa">Concentração: {estado.concentracao}</span>}
        </div>
        {estado.exaustao >= 6 && <p className="ficha-aviso" role="alert">Exaustão nível 6: o personagem morre.{podeConceder ? " Reduza o nível para corrigir." : ""}</p>}
        {estado.exaustao >= 4 && estado.exaustao < 6 && <p className="muted" role="note">PV máximo reduzido pela exaustão: {pvMax} de {sheet.maxHp}.</p>}
        {defesas.length > 0 && <div className="ficha-defesas">{(Object.keys(ROTULO_DEFESA) as (keyof typeof ROTULO_DEFESA)[]).map(tipo => { const l = [...new Set(defesas.filter(d => d.tipo === tipo).map(d => d.texto))]; return l.length ? <p key={tipo}><span className="ficha-defesas-rotulo">{PLURAL_DEFESA[tipo]}</span>{l.map(t => { const Icone = iconeDeDano(t); return <span key={t} className="ficha-etiqueta"><Icone size={12} aria-hidden="true"/> {t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1)}</span>; })}</p> : null; })}</div>}
        <Descansos draft={draft} maximo={pvMax} onChange={onChange} vital={vital}/>
      </div>
    </section>
    <nav className="ficha-subnav" aria-label="Seções da ficha">{abas.map(([id, rotulo]) => <button key={id} type="button" className={aba === id ? "active" : ""} aria-current={aba === id ? "true" : undefined} onClick={() => trocarAba(id)}>{rotulo}</button>)}{topoFora && <span className="ficha-subnav-resumo" aria-hidden="true"><strong>{nomeExibido}</strong><span>CA {stats.ac + temp("ac")}</span><span>PV {Math.min(draft.currentHp, pvMax)}/{pvMax}</span></span>}</nav>
    {salvamento}
    {avisos}
    {alterandoEstado && personagemId && <JanelaDeEstado noteId={personagemId} onFechar={() => setAlterandoEstado(false)}/>}
    {sheet.pending.length > 0 && <button type="button" className="notice ficha-pendente" onClick={onResolver ?? (() => onEditar())}>Ficha com escolhas pendentes. Toque para resolver.</button>}
    {editandoRetrato && <Modal titulo={`Retrato de ${nomeExibido}`} onFechar={() => setEditandoRetrato(false)} sistema="sistema-dnd" largura={520}>
      <div className="criador"><CampoRetrato valor={draft.portrait ?? ""} campaignId={campaignId ?? ""} onChange={portrait => onChange({ ...draft, portrait })}/></div>
    </Modal>}
    <div className="ficha-conteudo" data-aba={aba}>
      {aba === "ficha" && <AbaFicha {...propsAba}/>}
      {aba === "habilidades" && <AbaHabilidades {...propsAba} curarComMaos={curarComMaos} campaignId={campaignId} personagemId={personagemId} pvMaximo={pvMax} podeConceder={podeConceder} filtro={mem.filtroHab} onFiltro={filtroHab => mudarMemoria({ filtroHab })}/>}
      {aba === "magias" && <AbaMagias {...propsAba} podeConceder={podeConceder}/>}
      {aba === "inventario" && <><AbaInventario {...propsAba} usarItem={usarItem} usarEmOutro={usarEmOutro} transferir={transferir} transferirMoedas={transferirMoedas} identificarExemplar={identificarExemplar} sintonizar={sintonizar} personagemId={personagemId} campaignId={campaignId} moedas={moedas} mestre={podeConceder} vista={mem.vista} onVista={vista => mudarMemoria({ vista })} filtro={mem.filtro} onFiltro={filtro => mudarMemoria({ filtro })} antesDoHistorico={personagemId && campaignId && !inventarioExtra ? <GrupoNaFicha personagemId={personagemId} onOpenContent={onOpenContent}/> : undefined}/>{inventarioExtra}</>}
      {extras.find(e => e.id === aba)?.conteudo}
      {aba === "identidade" && <><div className="ficha-acoes-encaixe ficha-identidade-acoes" ref={setEncaixe}/><PedidoDeIdentidadeContext.Provider value={pedido}><CartaEmbutidaContext.Provider value={encaixe}>{identidade}</CartaEmbutidaContext.Provider></PedidoDeIdentidadeContext.Provider></>}
    </div>
  </div></div>;
}

/** Reticências do cabeçalho: ações que não precisam ficar à vista. */
function MenuAcoes({ onRetrato, ciclo, nivel, onEstado }: { /** Só o mestre, quando o banco guarda o estado vital. */ onEstado?: () => void; nivel: { maximo: boolean; acao: () => void }; onRetrato: () => void; ciclo?: { rotulo: string; perigo?: boolean; acao: () => void } }) {
  const [aberto, setAberto] = useState(false), registro = useContext(AcoesDoRegistroContext);
  const menu = useRef<HTMLDivElement>(null), gatilho = useRef<HTMLButtonElement>(null);
  useFecharMenu(aberto, menu, gatilho, () => setAberto(false));
  return <div className="ficha-menu">
    <button ref={gatilho} type="button" className="ficha-botao" aria-haspopup="true" aria-expanded={aberto} aria-label="Mais ações do personagem" title="Mais ações" onClick={() => setAberto(a => !a)}><MoreVertical size={15} aria-hidden="true"/></button>
    {aberto && <div ref={menu} className="barra-menu ficha-menu-lista" role="group" aria-label="Ações do personagem">
      <button type="button" className="barra-item" disabled={nivel.maximo} onClick={() => { setAberto(false); nivel.acao(); }}><ChevronsUp size={14} aria-hidden="true"/> Subir de nível</button>
      <button type="button" className="barra-item" onClick={() => { setAberto(false); onRetrato(); }}><ImageIcon size={14} aria-hidden="true"/> Alterar retrato</button>{onEstado && <button type="button" className="barra-item" onClick={() => { setAberto(false); onEstado(); }}><HeartPulse size={14} aria-hidden="true"/> Alterar estado</button>}{registro && <><hr/>{registro.menu.map(a => <button key={a.rotulo} type="button" className={"barra-item" + (a.perigo ? " danger" : "")} disabled={a.desabilitada} onClick={() => { setAberto(false); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button>)}</>}{ciclo && <><hr/><button type="button" className={"barra-item" + (ciclo.perigo ? " danger" : "")} onClick={() => { setAberto(false); ciclo.acao(); }}>{ciclo.rotulo}</button></>}
    </div>}
  </div>;
}

/** Descanso curto e longo, com confirmação. */
function Descansos({ draft, maximo, onChange, vital }: { draft: CharacterDraft; maximo: number; onChange: (d: CharacterDraft) => void; vital: (a: AcaoVital) => void }) {
  const [confirmar, setConfirmar] = useState<"curto" | "longo" | null>(null);
  const descansar = () => {
    const resumo = (depois: CharacterDraft) => { const l = resumoDeDescanso(draft, depois, resourceLabel2014); return l.length ? ` Recuperado: ${l.join("; ")}.` : " Nenhum recurso estava gasto."; };
    if (confirmar === "curto") { const d = descansoCurto(draft); onChange(d); avisarSucesso(`Descanso curto registrado.${resumo(d)} Para recuperar PV, use dados de vida, role o dado e informe a cura.`); }
    else { const r = descansoLongo(draft, maximo); if (r.ok) { onChange(r.draft); vital({ tipo: "descanso", maximo }); avisarSucesso(`Descanso longo registrado. PV no máximo.${resumo(r.draft)}`); } else avisarAtencao(r.motivo); }
    setConfirmar(null);
  };
  return <div className="ficha-descansos">
    <button type="button" onClick={() => setConfirmar("curto")}><Coffee size={13} aria-hidden="true"/> Descanso curto</button>
    <button type="button" onClick={() => setConfirmar("longo")}><Moon size={13} aria-hidden="true"/> Descanso longo</button>
    {confirmar && <Modal titulo={confirmar === "curto" ? "Descanso curto" : "Descanso longo"} onFechar={() => setConfirmar(null)} sistema="sistema-dnd"
      acoes={<><button type="button" className="btn-secondary" onClick={() => setConfirmar(null)}>Cancelar</button><button type="button" className="btn-primary" data-foco onClick={descansar}>Confirmar descanso</button></>}>
      <p>{confirmar === "curto" ? "Registrar descanso curto?" : "Registrar descanso longo? Os PV e os recursos serão recuperados."}</p>
    </Modal>}
  </div>;
}

const PLURAL_DEFESA = { resistencia: "Resistências", imunidade: "Imunidades", vulnerabilidade: "Vulnerabilidades", vantagem: "Vantagens" } as const;
const ICONES_DE_DANO: [RegExp, LucideIcon][] = [[/fogo/i, Flame], [/frio/i, Snowflake], [/el[ée]tric|rel[âa]mpago/i, Zap], [/[áa]cido/i, Droplet], [/veneno/i, Skull]];
const iconeDeDano = (texto: string): LucideIcon => ICONES_DE_DANO.find(([re]) => re.test(texto))?.[1] ?? Shield;
