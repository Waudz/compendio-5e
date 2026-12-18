import { useRetratoDoRegistro } from "../npc/RetratoDoNpc";
// Criação e edição do personagem D&D 5e (2014) por etapas, sobre o motor `regras-2014` (nada de regras é recalculado aqui). Na criação,
// as etapas seguem uma ordem sugerida (história, opcional, por último), mas se pode saltar, avançar com pendências e salvar incompleto. Na edição, cada categoria é
// aberta direto. Nada do que pertence à mesa (PV atuais, moedas, inventário, recursos, condições) é editado aqui.
import "./etapas-criador.css";
import { Anchor, BookOpen, Compass, Crown, Feather, Hammer, HeartHandshake, Home, Mountain, Music, Scroll, Shield, Swords, Theater, VenetianMask, type LucideIcon } from "lucide-react";
import { useState, type ReactNode, type Ref, useEffect } from "react";
import { srdItem } from "../catalogue/srd-2014-items";
import { MolduraAtributo, SeloNivel } from "../dnd/elementos";
import "../dnd/dnd.css";
import { entregarNasAtivas, type ChaveMoeda } from "../moedas/moedas";
import { ABILITY_ORDER, POINT_BUY_BUDGET, POINT_BUY_COSTS, pointBuySpent } from "../rules/ability-generation-2014";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import { publicIdentityCard, type PublicIdentity, type SheetPublicSource } from "../rules/public-identity";
import { CartoesDeEscolha, GradeDeEscolha, Etapas, type EtapaInfo } from "../ui/Etapas";
import { Modal } from "../ui/Modal";
import { RetratoQuadrado } from "../RetratoCombate";
import { retratoValido } from "../fichas";
import type { MetodoAtributos } from "./atributos-2014";
import { FormularioIdentidade } from "../ficha/FormularioIdentidade";
import { ListaDeEscolhas } from "./Opcoes2014";
import { PreviaDaClasse } from "./Beneficios";
import { ComecarEquipado, ConsultaDeItem, EscolhasDeEquipamento, LinhaItemInicial } from "./EscolhasEquipamento";
import { simboloDaOrigem, sincronizarEquipamentoDaClasse, sincronizarOrigem, temEquipamentoDeOutraFonte } from "./equipamentoInicial";
import { CLASSE_VISUAL, iconeDaClasse, iconeDaRaca, RACA_VISUAL } from "./opcoesVisuais";
import { ferramentasDaCategoria, origem2014, ORIGENS_2014, ROTULO_VEICULO } from "./origens-2014";
import { equipamentoDaClasseAceito, etapaDaEscolha, pendencias2014, type EtapaId, type Pendencia } from "./pendencias";
import {
  magiasSemprePreparadas2014, automaticSpells2014, canonicalItem2014, change2014, choices2014, class2014, classes2014, decide2014, featureDescription2014, hpMode2014, hpRoll2014,
  detalhesDaRaca2014, grupoDaRaca, label2014, origemEntregue2014, pacoteDaOrigem2014, proficiencyLabel2014, racasBase2014, raceTraits2014, selected2014, shortId, statistics2014,
} from "./regras-2014";
import { rotuloAtributo, rotuloPericia } from "./rotulos";
import { textoEditorial } from "../catalogue/editorial";
import { SecaoRecolhivel } from "../ui/SecaoRecolhivel";
import { TALENTOS_2014 } from "./talentos-2014";

export type Etapa = EtapaId;
const ETAPAS_DE_CRIACAO: [Etapa, string][] = [["identidade", "Identidade"], ["raca", "Raça"], ["classe", "Classe"], ["origem", "Origem"], ["atributos", "Atributos"], ["equipamento", "Equipamentos iniciais"], ["revisao", "Revisão"]];
const CATEGORIAS_DE_EDICAO: [Etapa, string][] = [["identidade", "Identidade"], ["raca", "Raça"], ["classe", "Classe e nível"], ["origem", "Origem"], ["atributos", "Atributos"], ["equipamento", "Equipamento inicial"]];

const ICONE_ORIGEM: Record<string, LucideIcon> = { acolyte: HeartHandshake, entertainer: Music, "guild-artisan": Hammer, charlatan: Theater, criminal: VenetianMask, hermit: Mountain, outlander: Compass, "folk-hero": Shield, sailor: Anchor, noble: Crown, urchin: Home, sage: BookOpen, soldier: Swords, custom: Feather };

export type PropsAssistente = {
  modo: "criar" | "editar"; etapa: Etapa; onEtapa: (e: Etapa) => void;
  draft: CharacterDraft; sheet: CharacterSheet; onChange: (d: CharacterDraft) => void;
  campaignId: string; moedas: readonly ChaveMoeda[]; nomeRef?: Ref<HTMLInputElement>;
  metodo: MetodoAtributos; onMetodo: (m: MetodoAtributos) => void; onAtributo: (a: typeof ABILITY_ORDER[number], valor: number) => void; erroAtributo: string;
  onNivel: (n: number) => void;
  identity: PublicIdentity; onIdentity: (i: PublicIdentity) => void; origemPublica: SheetPublicSource; somenteFicha: boolean;
  /** Botão final da criação (salvar). */ concluir?: ReactNode; /** Ficha de NPC. */ deNpc?: boolean;
};

export function AssistentePersonagem(p: PropsAssistente) {
  const { draft, sheet, modo } = p;
  const pendencias = pendencias2014(draft, sheet);
  const lista = modo === "criar" ? ETAPAS_DE_CRIACAO : CATEGORIAS_DE_EDICAO.filter(([id]) => id !== "equipamento" || !equipamentoDaClasseAceito(draft) || !origemEntregue2014(draft) || p.etapa === "equipamento");
  // "pendencia": pedido da ficha para abrir direto onde falta escolher
  const pedida = (p.etapa as string) === "pendencia" ? pendencias[0]?.etapa as Etapa | undefined : p.etapa;
  const atual = lista.some(([id]) => id === pedida) ? pedida! : lista[0][0];
  useEffect(() => { if ((p.etapa as string) === "pendencia") p.onEtapa(atual); }, [p.etapa, atual]);   // eslint-disable-line react-hooks/exhaustive-deps
  // a identidade pública que acompanha a ficha já está pronta; só fica pendente se a personalização não apresentar nome nem alcunha
  const cartao = publicIdentityCard(p.identity, p.origemPublica);
  const publicaSemNome = !p.somenteFicha && p.identity.name.mode !== "sheet" && !cartao.name && !cartao.alias;
  const etapas: EtapaInfo<Etapa>[] = lista.map(([id, nome]) => {
    const n = pendencias.filter(x => x.etapa === id).length + (id === "identidade" || id === "revisao" ? Number(publicaSemNome) : 0);
    return { id, nome, pendencias: n, concluida: !n };
  });
  const irParaPendencia = (e: Etapa) => p.onEtapa(lista.some(([id]) => id === e) ? e : lista[0][0]);

  return <Etapas rotulo="Etapas do personagem" semNumeros etapas={etapas} atual={atual} onIr={p.onEtapa} sequencial={modo === "criar"} passos rodape={p.concluir}
    resumo={modo === "criar" ? <Resumo draft={draft} sheet={sheet} pendencias={pendencias} onIr={irParaPendencia}/> : undefined}>
    {atual === "identidade" && <EtapaIdentidade {...p}/>}
    {atual === "raca" && <EtapaRaca {...p}/>}
    {atual === "classe" && <EtapaClasse {...p}/>}
    {atual === "origem" && <EtapaOrigem {...p}/>}
    {atual === "atributos" && <EtapaAtributos {...p}/>}
    {atual === "equipamento" && <EtapaEquipamento {...p}/>}
    {atual === "revisao" && <>
      <ListaDePendencias pendencias={pendencias} onIr={irParaPendencia} nomes={new Map(lista)}/>
      <ResolverNaRevisao draft={draft} pendencias={pendencias} onChange={p.onChange}/>
      <Resumo draft={draft} sheet={sheet} pendencias={[]} onIr={irParaPendencia} completo/>
    </>}
  </Etapas>;
}

function Titulo({ children, ajuda }: { children: ReactNode; ajuda?: ReactNode }) {
  return <div className="etapa-cabecalho"><h2 className="dnd-titulo">{children}</h2>{ajuda && <p className="muted">{ajuda}</p>}</div>;
}
/** Marca raça, classe ou origem como escolhida pelo jogador. */
const escolhido = (d: CharacterDraft, o: "raca" | "classe" | "origem"): CharacterDraft => {
  if (!d.aEscolher?.includes(o)) return d;
  const resto = d.aEscolher.filter(x => x !== o);
  return { ...d, aEscolher: resto.length ? resto : undefined };
};
const falta = (d: CharacterDraft, o: "raca" | "classe" | "origem") => !!d.aEscolher?.includes(o);
/** Escolhas do motor que pertencem a uma etapa. */
function Escolhas({ draft, onChange, etapa }: { draft: CharacterDraft; onChange: (d: CharacterDraft) => void; etapa: "raca" | "classe" | "origem" }) {
  const lista = choices2014(draft).filter(c => etapaDaEscolha(c.id) === etapa);
  // trocar de raça, classe ou origem recomeça as seções de magia na primeira incompleta
  const dono = etapa === "raca" ? draft.raceId : etapa === "origem" ? draft.backgroundId : draft.classId;
  return lista.length ? <ListaDeEscolhas key={dono} draft={draft} escolhas={lista} onChange={onChange}/> : null;
}

function EtapaIdentidade(p: PropsAssistente) {
  return <>
    <Titulo ajuda="O nome é a única informação obrigatória para salvar.">Identidade</Titulo>
    <FormularioIdentidade draft={p.draft} onDraft={p.onChange} identity={p.identity} onIdentity={p.onIdentity} origem={p.origemPublica} somenteFicha={p.somenteFicha} campaignId={p.campaignId} nomeRef={p.nomeRef} semExibicao={p.deNpc}/>
  </>;
}

function EtapaRaca({ draft, onChange }: PropsAssistente) {
  const [erro, setErro] = useState("");
  const trocar = (raceId: string) => {
    if (raceId === draft.raceId) { onChange(escolhido(draft, "raca")); return; }
    try { onChange(change2014(escolhido(draft, "raca"), { raceId, decisions: draft.decisions.filter(c => etapaDaEscolha(c.id) !== "raca" && !/^background-replacement-/.test(c.id)) })); setErro(""); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível trocar a raça."); }
  };
  const escolheu = !falta(draft, "raca");
  const grupo = grupoDaRaca(draft.raceId), numeros = escolheu ? detalhesDaRaca2014(draft) : null;
  const talento = TALENTOS_2014[selected2014(draft, "racial-feat")[0]];
  return <>
    <Titulo>Raça</Titulo>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    <div className="escolha-lado">
      <div>
        <GradeDeEscolha rotulo="Raça" valor={escolheu ? grupo.id : ""} onEscolher={id => { const g = racasBase2014.find(r => r.id === id)!; trocar(g.id === grupo.id ? draft.raceId : g.opcoes[0].id); }}
          opcoes={racasBase2014.map(r => { const Icone = iconeDaRaca(r.id); return { id: r.id, nome: r.name, icone: <Icone size={20}/> }; })}/>
        {escolheu && grupo.opcoes.length > 1 && <>
          <p className="escolha-divisor">{grupo.id === "human" ? "Variante" : "Sub-raça"}</p>
          <GradeDeEscolha variantes rotulo={grupo.id === "human" ? "Variante" : "Sub-raça"} valor={draft.raceId} onEscolher={trocar} opcoes={grupo.opcoes.map(o => ({ id: o.id, nome: o.name }))}/>
        </>}
      </div>
      {numeros && <section className="etapa-detalhes" aria-label={`Detalhes: ${label2014(draft.raceId)}`}>
        <h3>{label2014(draft.raceId)}</h3>
        <p className="muted">{numeros.descricao || RACA_VISUAL[draft.raceId]?.resumo}</p>
        <dl className="classe-resumo">
          <dt>Atributos</dt><dd>{numeros.bonus}</dd>
          <dt>Tamanho</dt><dd>{numeros.tamanho}</dd>
          <dt>Deslocamento</dt><dd>{numeros.deslocamento}</dd>
          {numeros.visao && <><dt>Visão no escuro</dt><dd>{numeros.visao}</dd></>}
          <dt>Idiomas</dt><dd>{numeros.idiomas}</dd>
        </dl>
        <Escolhas draft={draft} onChange={onChange} etapa="raca"/>
        {talento && <p className="muted">{talento[1]} Aumentos de atributo e outras escolhas do talento são anotados por você.</p>}
        <div className="etapa-tracos">{raceTraits2014(draft).map(t => <SecaoRecolhivel key={draft.raceId + t.index} titulo={t.name}><p className="ficha-texto">{t.desc.join("\n\n")}</p></SecaoRecolhivel>)}</div>
      </section>}
    </div>
  </>;
}

function EtapaClasse(p: PropsAssistente) {
  const { draft, onChange, sheet } = p;
  const [pedido, setPedido] = useState<string | null>(null), [erro, setErro] = useState("");
  const aplicar = (classId: string) => {
    try {
      // as decisões de equipamento ficam: o conjunto inicial já entregue não é concedido de novo
      onChange(change2014(escolhido(draft, "classe"), { classId, decisions: draft.decisions.filter(c => etapaDaEscolha(c.id) !== "classe" || /^equipment-/.test(c.id)), spentResources: {}, hpRolls: undefined }));
      setErro("");
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível trocar a classe."); }
    setPedido(null);
  };
  // trocar de classe só pede confirmação quando há o que perder
  const temEscolhas = draft.decisions.some(c => etapaDaEscolha(c.id) === "classe" && !/^equipment-/.test(c.id) && c.optionIds.length > 0) || !!draft.hpRolls || Object.values(draft.spentResources).some(n => n > 0);
  const trocar = (id: string) => { if (id === draft.classId) { onChange(escolhido(draft, "classe")); return; } if (temEscolhas && !falta(draft, "classe")) setPedido(id); else aplicar(id); };
  const dado = class2014(draft).data.hitDie;
  return <>
    <Titulo>{p.modo === "editar" ? "Classe e nível" : "Classe"}</Titulo>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    {pedido && <Modal titulo={`Trocar para ${label2014(pedido)}?`} onFechar={() => setPedido(null)} sistema="sistema-dnd"
      acoes={<><button type="button" className="btn-secondary" data-foco onClick={() => setPedido(null)}>Cancelar troca de classe</button><button type="button" className="btn-primary" onClick={() => aplicar(pedido)}>Confirmar troca de classe</button></>}>
      <p>As escolhas de {label2014(draft.classId)}, os recursos e as rolagens de PV são reiniciados. Nome, atributos, raça, origem e inventário continuam.</p>
    </Modal>}
    <div className="escolha-lado">
      <div>
        <GradeDeEscolha rotulo="Classe" valor={falta(draft, "classe") ? "" : draft.classId} onEscolher={trocar} opcoes={classes2014.map(c => { const id = shortId(c.id), Icone = iconeDaClasse(id); return { id, nome: label2014(c.id), icone: <Icone size={20}/> }; })}/>
      </div>
      {!falta(draft, "classe") && <section className="etapa-detalhes" aria-label={`Detalhes: ${label2014(draft.classId)}`}>
        <h3>{label2014(draft.classId)}</h3>
        <p className="muted">{textoEditorial("classes", class2014(draft).id) || CLASSE_VISUAL[draft.classId]?.resumo}</p>
        <div className="etapa-nivel">
          <label>Nível<select aria-label="Nível" value={draft.level} onChange={e => p.onNivel(Number(e.target.value))}>{Array.from({ length: 20 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          <label>PV a cada nível<select aria-label="Ganho de PV por nível" value={draft.hpRolls ? "rolled" : "fixed"} onChange={e => onChange(hpMode2014(draft, e.target.value === "rolled"))}><option value="fixed">Valor fixo (média do d{dado})</option><option value="rolled">Rolagens informadas</option></select></label>
          <p className="muted">PV máximo: <strong>{sheet.maxHp}</strong></p>
        </div>
        {draft.hpRolls && <RolagensDePV draft={draft} onChange={onChange}/>}
        <dl className="classe-resumo">
          <dt>Dado de vida</dt><dd>d{dado}</dd>
          <dt>Salvaguardas</dt><dd>{proficienciasDaClasse(draft, true)}</dd>
          <dt>Proficiências</dt><dd>{proficienciasDaClasse(draft, false)}</dd>
          <dt>Conjuração</dt><dd>{conjuracaoDaClasse(draft)}</dd>
          <dt>Equipamento</dt><dd>escolhido na etapa Equipamentos iniciais</dd>
        </dl>
        <Escolhas draft={draft} onChange={onChange} etapa="classe"/>
        {caracteristicasDoPasso(sheet.features).length > 0 && <>
          <p className="escolha-divisor">Características até o nível {draft.level}</p>
          <div className="etapa-tracos">{caracteristicasDoPasso(sheet.features).map(id => <SecaoRecolhivel key={draft.classId + id} titulo={label2014(id)}><p className="ficha-texto">{featureDescription2014(id)}</p></SecaoRecolhivel>)}</div>
        </>}
<PreviaDaClasse key={draft.classId} classId={draft.classId} nivelAtual={draft.level} somenteFuturos/>
        {outrasConcedidas(draft).length > 0 && <p className="muted">Magias concedidas pela raça ou subclasse (não contam no preparo): {outrasConcedidas(draft).map(m => m.name).join(", ")}.</p>}
      </section>}
    </div>
  </>;
}
/** Sem os marcadores repetidos da tabela da classe: as magias de domínio têm bloco próprio logo acima. */
const caracteristicasDoPasso = (ids: readonly string[]) => ids.filter(id => featureDescription2014(id) && !ehMarcadorDeDominio(id));
const ehMarcadorDeDominio = (id: string) => ["domain-spells-", "divine-domain-improvement-"].some(p => (id.split("/").pop() ?? "").startsWith(p));
const outrasConcedidas = (d: CharacterDraft) => { const jaListadas = new Set(magiasSemprePreparadas2014(d).map(m => m.id)); return automaticSpells2014(d).filter(m => !jaListadas.has(m.id)); };
const conjuracaoDaClasse = (d: CharacterDraft) => { const s = class2014(d).data.spellcasting; return s ? `${rotuloAtributo(s.ability)}, a partir do nível ${s.startsAtLevel}` : "não conjura"; };
const proficienciasDaClasse = (d: CharacterDraft, salvaguardas: boolean) => class2014(d).effects.flatMap(e => e.type === "proficiency" && (e.category === "save") === salvaguardas ? [proficiencyLabel2014(`${e.category}: ${e.target}`).replace(/^Resistência: /, "")] : []).join(", ") || "nenhuma";

export function RolagensDePV({ draft, onChange, niveis }: { draft: CharacterDraft; onChange: (d: CharacterDraft) => void; niveis?: number[] }) {
  const dado = class2014(draft).data.hitDie;
  return <div className="etapa-rolagens">
    <p className="muted">No 1º nível vale o máximo do dado. Informe o resultado de cada rolagem.</p>
    {(draft.hpRolls ?? []).map((v, i) => ({ v, nivel: i + 2 })).filter(r => !niveis || niveis.includes(r.nivel)).map(({ v, nivel }) => <div key={nivel} className="etapa-rolagem">
      <label>PV rolados no nível {nivel} (d{dado})<input type="number" min={1} max={dado} value={selected2014(draft, "hp-roll-confirmed-" + nivel)[0] === String(v) ? v : ""} onChange={e => {
        const n = Number(e.target.value);
        if (!e.target.value) onChange({ ...draft, decisions: draft.decisions.filter(c => c.id !== "hp-roll-confirmed-" + nivel) });
        else if (Number.isSafeInteger(n) && n >= 1 && n <= dado) onChange(decide2014(hpRoll2014(draft, nivel, n), "hp-roll-confirmed-" + nivel, [String(n)]));
      }}/></label>
    </div>)}
  </div>;
}

function EtapaOrigem({ draft, onChange }: PropsAssistente) {
  const origem = origem2014(draft.backgroundId), [erro, setErro] = useState("");
  const trocar = (backgroundId: string) => {
    if (backgroundId === draft.backgroundId) { onChange(escolhido(draft, "origem")); return; }
    try { onChange(change2014(escolhido(draft, "origem"), { backgroundId, decisions: draft.decisions.filter(c => !/^background-(languages|tool|skills|training|replacement-skill|replacement-tool|feature|package)$/.test(c.id)) })); setErro(""); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível trocar a origem."); }
  };
  const pericias = origem?.pericias.map(rotuloPericia).join(", ");
  const ferramentas = [...(origem?.ferramentas ?? []).map(f => ROTULO_VEICULO[f] ?? srdItem(f)?.nome ?? f)];
  return <>
    <Titulo ajuda="A origem conta o passado do personagem: perícias, idiomas, ferramentas, equipamento e uma característica. Não muda atributos.">Origem</Titulo>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    <CartoesDeEscolha rotulo="Origem" valor={falta(draft, "origem") ? "" : draft.backgroundId} onEscolher={trocar} opcoes={ORIGENS_2014.map(o => { const Icone = ICONE_ORIGEM[o.id] ?? Scroll; return { id: o.id, nome: o.nome, resumo: o.pericias.length ? o.pericias.map(rotuloPericia).join(" e ") : "Duas perícias à escolha", selo: o.fonte === "personalizada" ? "Monte a sua" : undefined, icone: <Icone size={20}/> }; })}/>
    {origem && !falta(draft, "origem") && <section className="etapa-detalhes" aria-label={`Detalhes: ${origem.nome}`}>
      <h3>{origem.nome}</h3>
      <p>{origem.resumo}</p>
      <dl className="ficha-dados">
        {pericias && <><dt>Perícias</dt><dd>{pericias}</dd></>}
        {origem.idiomas > 0 && <><dt>Idiomas</dt><dd>{origem.idiomas} à escolha</dd></>}
        {(ferramentas.length > 0 || origem.escolhaFerramenta) && <><dt>Ferramentas</dt><dd>{[...ferramentas, origem.escolhaFerramenta ? `1 à escolha (${ferramentasDaCategoria(origem.escolhaFerramenta).length} opções)` : ""].filter(Boolean).join(", ")}</dd></>}
        {draft.backgroundId !== "custom" && <><dt>Característica</dt><dd>{origem.caracteristica}</dd><dt>Dinheiro</dt><dd>{origem.ouro} PO</dd></>}
      </dl>
      {draft.backgroundId === "custom" && <label className="etapa-largo">Característica da origem combinada com o mestre<textarea maxLength={500} value={selected2014(draft, "background-feature")[0] ?? ""} onChange={e => onChange(decide2014(draft, "background-feature", [e.target.value]))}/></label>}
      <Escolhas draft={draft} onChange={onChange} etapa="origem"/>
    </section>}
  </>;
}

function EtapaAtributos({ draft, sheet, metodo, onMetodo, onAtributo, erroAtributo }: PropsAssistente) {
  // a conta de pontos só existe na compra de pontos (valores rolados passam de 15 e não entram nela)
  const gastos = metodo === "point-buy" ? pointBuySpent(draft.baseAbilities) : 0;
  return <>
    <Titulo ajuda="Valores antes dos bônus raciais; a moldura mostra o total com os bônus.">Atributos</Titulo>
    <div className="etapa-nivel">
      <label>Método<select aria-label="Método de atributos" value={metodo} onChange={e => onMetodo(e.target.value as MetodoAtributos)}><option value="point-buy">Compra de pontos (27)</option><option value="standard-array">Matriz padrão</option><option value="manual">Rolagens manuais (3–18)</option>{metodo === "preserved" && <option value="preserved">Valores preservados da ficha</option>}</select></label>
      {metodo === "point-buy" && <p className="muted" role="status">Pontos disponíveis: <strong>{POINT_BUY_BUDGET - gastos}</strong> de {POINT_BUY_BUDGET}</p>}
      {metodo === "point-buy" && <><progress className="pontos-barra" aria-hidden="true" max={POINT_BUY_BUDGET} value={POINT_BUY_BUDGET - gastos}/><button type="button" className="link" disabled={!gastos} onClick={() => onMetodo("point-buy")}>Redefinir</button></>}
      {metodo === "manual" && <p className="muted">Role 4d6, descarte o menor e informe a soma dos três.</p>}
      {metodo === "preserved" && <p role="note" className="muted">Os atributos desta ficha foram preservados. Escolha outro método só para redistribuí-los.</p>}
    </div>
    <div className="etapa-atributos">{ABILITY_ORDER.map(a => {
      const base = draft.baseAbilities[a], total = sheet.abilities[a];
      return <MolduraAtributo key={a} nome={rotuloAtributo(a)} valor={total} modificador={Math.floor((total - 10) / 2)} nota={total !== base ? `${base} + ${total - base} de bônus` : undefined}
        controles={<span className="etapa-atributo-controle">
          {metodo === "point-buy" && <small className="etapa-atributo-custo">Custo {POINT_BUY_COSTS[base] ?? 0} pt</small>}
          {metodo === "point-buy" && <button type="button" className="btn-secondary" aria-label={"− Diminuir " + rotuloAtributo(a)} disabled={base <= 8} onClick={() => onAtributo(a, base - 1)}>−</button>}
          {metodo === "manual" ? <input type="number" aria-label={"Atributo " + a} min={3} max={18} value={base} onChange={e => onAtributo(a, Number(e.target.value))}/>
            : <select aria-label={"Atributo " + a} disabled={metodo === "preserved"} value={base} onChange={e => onAtributo(a, Number(e.target.value))}>{(metodo === "preserved" ? [base] : metodo === "standard-array" ? [15, 14, 13, 12, 10, 8] : [8, 9, 10, 11, 12, 13, 14, 15]).map(v => <option key={v} value={v}>{v}</option>)}</select>}
          {metodo === "point-buy" && <button type="button" className="btn-secondary" aria-label={"+ Aumentar " + rotuloAtributo(a)} disabled={base >= 15 || pointBuySpent({ ...draft.baseAbilities, [a]: base + 1 }) > POINT_BUY_BUDGET} onClick={() => onAtributo(a, base + 1)}>+</button>}
        </span>}/>;
    })}</div>
    {erroAtributo && <p role="alert" className="notice err">{erroAtributo}</p>}
  </>;
}

export function EtapaEquipamento({ draft, onChange, moedas, modo }: PropsAssistente) {
  const [consulta, setConsulta] = useState<string | null>(null);
  /** O dinheiro entregue chega nas moedas que a campanha usa. */
  const entregar = (proximo: CharacterDraft) => onChange(proximo.currency === draft.currency ? proximo : { ...proximo, currency: { cp: 0, sp: 0, gp: 0, ...entregarNasAtivas(draft.currency, proximo.currency, moedas) } });
  // Só durante a criação o inventário segue as escolhas. Numa ficha já salva (personagem em campanha) nada entra sozinho:
  // itens e moedas só são adicionados por um pedido explícito.
  const automatico = modo === "criar";
  const semEscolhas = falta(draft, "classe") || falta(draft, "origem");
  const aberto = !semEscolhas && (modo === "criar" || !equipamentoDaClasseAceito(draft) || !origemEntregue2014(draft));
  const sincronizar = (d: CharacterDraft, simbolo?: string) => sincronizarOrigem(modo === "criar" || !equipamentoDaClasseAceito(d) ? sincronizarEquipamentoDaClasse(d) : d, simbolo);
  useEffect(() => { if (!aberto || !automatico) return; const proximo = sincronizar(draft); if (proximo !== draft) entregar(proximo); });
  const mudar = (d: CharacterDraft) => (automatico ? entregar(sincronizar(d)) : onChange(d));
  const pacote = pacoteDaOrigem2014(draft), origem = origem2014(pacote)!, simbolo = simboloDaOrigem(draft);
  const daOrigem = draft.inventory.filter(i => i.id.startsWith("background-"));
  return <>
    <Titulo>Equipamentos iniciais</Titulo>
    {semEscolhas ? <p className="notice" role="note">Escolha a classe e a origem para ver o equipamento.</p> : !aberto ? <p className="notice" role="note">Esta ficha já está em jogo: o equipamento é cuidado no Inventário.</p> : <>
      {temEquipamentoDeOutraFonte(draft)
        ? <p className="notice" role="note">Esta ficha já tem equipamento inicial. Revise-o no Inventário.</p>
        : <EscolhasDeEquipamento draft={draft} onChange={mudar}/>}
      <section className="equipamento-inicial" aria-label="Equipamento da origem">
        <h3>{origem2014(draft.backgroundId)?.nome}</h3>
        {draft.backgroundId === "custom" && <label>Pacote de equipamento<select aria-label="Pacote de equipamento da origem" value={pacote} onChange={e => mudar(decide2014(draft, "background-package", [e.target.value]))}>{ORIGENS_2014.filter(o => o.id !== "custom").map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>}
        {pacote === "acolyte" && <fieldset className="alternativas-iniciais"><legend>Símbolo sagrado</legend>{["amulet", "emblem", "reliquary"].map(s => <label key={s} className="alternativa-inicial"><input type="radio" name={"simbolo-" + draft.id} checked={simbolo === s} onChange={() => entregar(sincronizarOrigem(draft, s))}/><span>{srdItem(canonicalItem2014("srd51:item/" + s))?.nome ?? s}</span></label>)}</fieldset>}
        <ul className="itens-iniciais" aria-label="Itens concedidos pela origem">{daOrigem.map(i => <LinhaItemInicial key={i.id} itemId={i.itemId} nome={i.customName} quantidade={i.quantity} onConsultar={setConsulta}/>)}</ul>
        <p className="equipamento-dinheiro"><span>Dinheiro inicial</span><strong>{origem.ouro} PO</strong></p>
      </section>
      {!automatico && <div className="equipamento-adicionar"><p className="muted">Nada é adicionado sozinho a uma ficha já salva. O que está no Inventário é mantido.</p><button type="button" className="btn-secondary" onClick={() => entregar(sincronizar(draft))}>Adicionar equipamento inicial ao inventário</button></div>}
      <ComecarEquipado draft={draft} onChange={onChange}/>
    </>}
    {consulta && <ConsultaDeItem itemId={consulta} onFechar={() => setConsulta(null)}/>}
  </>;
}

/** As escolhas que faltam, com o mesmo componente das etapas; continuam na tela enquanto se marca (a lista é a de quando a Revisão abriu). */
function ResolverNaRevisao({ draft, pendencias, onChange }: { draft: CharacterDraft; pendencias: Pendencia[]; onChange: (d: CharacterDraft) => void }) {
  const [ids] = useState(() => new Set(pendencias.map(x => x.chave)));
  const escolhas = choices2014(draft).filter(c => ids.has(c.id));
  return escolhas.length ? <section className="etapa-detalhes" aria-label="Resolver aqui"><h3>Resolver aqui</h3><ListaDeEscolhas draft={draft} escolhas={escolhas} onChange={onChange}/></section> : null;
}
function ListaDePendencias({ pendencias, onIr, nomes }: { pendencias: Pendencia[]; onIr: (e: Etapa) => void; nomes: Map<Etapa, string> }) {
  if (!pendencias.length) return <p className="notice ok" role="status">Todas as escolhas estão concluídas.</p>;
  return <section className="etapa-detalhes" aria-label="Escolhas pendentes">
    <h3>Falta resolver ({pendencias.length})</h3>
    <ul className="etapa-pendencias">{pendencias.map(x => <li key={x.chave}><span>{x.texto}</span><button type="button" className="btn-secondary" onClick={() => onIr(x.etapa)}>Ir para {nomes.get(x.etapa) ?? "a etapa"}</button></li>)}</ul>
    <p className="muted">Você pode salvar agora e concluir depois.</p>
  </section>;
}

function Resumo({ draft, sheet, pendencias, onIr, completo }: { draft: CharacterDraft; sheet: CharacterSheet; pendencias: Pendencia[]; onIr: (e: Etapa) => void; completo?: boolean }) {
  const stats = statistics2014({ ...draft, name: draft.name.trim() || "Sem nome" });
  const doRegistro = useRetratoDoRegistro()?.imagem;
  return <div className={"resumo-personagem" + (completo ? " completo" : "")} role="region" aria-label="Resumo do personagem em criação">
    <div className="resumo-topo"><RetratoQuadrado tipo="personagem" tamanho={44} src={doRegistro ?? (retratoValido(draft.portrait) ? draft.portrait : null)}/>
      <div><strong>{draft.name.trim() || "Sem nome"}</strong><small>{[label2014(draft.raceId), label2014(draft.classId), origem2014(draft.backgroundId)?.nome].filter(Boolean).join(" · ")}</small></div>
      <SeloNivel nivel={draft.level}/></div>
    <p className="resumo-numeros"><span>PV {sheet.maxHp}</span><span>CA {stats.ac}</span><span>Prof. +{stats.prof}</span></p>
    <p className="resumo-atributos">{ABILITY_ORDER.map(a => <span key={a}><abbr title={rotuloAtributo(a)}>{rotuloAtributo(a).slice(0, 3)}</abbr> {sheet.abilities[a]}</span>)}</p>
    {completo && <p className="muted">Perícias: {sheet.skills.map(rotuloPericia).join(", ") || "nenhuma"}</p>}
    {pendencias.length > 0 && <><p className="resumo-pendencias">{pendencias.length} escolha(s) pendente(s)</p>
      <ul className="etapa-pendencias compacta">{pendencias.slice(0, 4).map(x => <li key={x.chave}><button type="button" className="ficha-link" onClick={() => onIr(x.etapa)}>{x.texto}</button></li>)}</ul></>}
  </div>;
}
