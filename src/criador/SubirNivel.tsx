// Subir de nível: fluxo próprio, separado da edição, mostrando só o que muda no novo nível, com a comparação antes/depois. Nada é
// aplicado até "Confirmar"; a gravação usa a revisão da ficha (alterações concorrentes geram aviso, nunca são sobrescritas) e o PV atual
// acompanha o ganho por operação, sem apagar dano recente do combate.
import { ChevronsUp } from "lucide-react";
import { useVoltarPorEtapas } from "./voltarPorEtapas";
import { useEffect, useMemo, useState } from "react";
import { SeloNivel } from "../dnd/elementos";
import "../dnd/dnd.css";
import "./etapas-criador.css";
import type { CharacterDraft } from "../rules/character-domain";
import { Etapas, type EtapaInfo } from "../ui/Etapas";
import { ListaDeEscolhas } from "./Opcoes2014";
import { PreviaDaClasse } from "./Beneficios";
import { nivelNaClasse, niveisPorClasse } from "./classes-do-personagem";
import { prerequisitosDeMulticlasse, proficienciasAoEntrar } from "./multiclasse-2014";
import { TALENTOS_2014 } from "./talentos-2014";
import { talentosDoPersonagem2014, automaticSpells2014, classes2014, effectiveAbilities2014, featureDescription2014, label2014, resourceLabel2014, rotuloDasClasses2014, selected2014, shortId, spells2014 } from "./regras-2014";
import { rotuloAtributo, rotuloOpcao } from "./rotulos";
import { comEscolhas, comparar, escolhasNovas, incompletas, prepararSubida, valorFixoDoDado } from "./subidaDeNivel";

type Passo = "nivel" | "pv" | "escolhas" | "magias" | "revisao";

/** Evolução em andamento, por personagem e nível de partida: sair não perde as escolhas; só "Confirmar" muda a ficha e apaga a cópia. */
const chaveDaSubida = (d: CharacterDraft) => `compendio5e:experimental:subida:v1:${d.id}:${d.level}`;
type Guardada = { proprias?: CharacterDraft["subclassesProprias"]; classe?: string; passo?: Passo; modo?: "fixo" | "rolado"; rolagem?: string; escolhas?: Record<string, string[]> };
function lerSubida(d: CharacterDraft): Guardada { try { return JSON.parse(localStorage.getItem(chaveDaSubida(d)) ?? "{}") as Guardada; } catch { return {}; } }

export function SubirNivel({ atual, ocupado, onCancelar, onConfirmar }: { atual: CharacterDraft; ocupado?: boolean; onCancelar: () => void; onConfirmar: (proximo: CharacterDraft) => void }) {
  const nivel = atual.level + 1;
  const [guardada] = useState(() => lerSubida(atual));
  const [classe, setClasse] = useState(guardada.classe ?? atual.classId);
  const minhas = niveisPorClasse(atual), atributos = useMemo(() => effectiveAbilities2014(atual), [atual]);
  const dado = classes2014.find(x => shortId(x.id) === classe)!.data.hitDie;
  const naClasse = nivelNaClasse(atual, classe) + 1, entrando = naClasse === 1;
  const opcoesDeClasse = classes2014.map(x => { const id = shortId(x.id), tem = minhas.some(m => m.classId === id);
    return { id, tem, faltam: tem ? [] : prerequisitosDeMulticlasse(atributos, minhas.map(m => m.classId), id).faltam.map(f => f.replace(/\((\w+)\)/, (_, c: string) => `(${label2014(c)})`)) }; });
  const ganhos = entrando ? proficienciasAoEntrar(classe, false) : null;
  const [passo, setPasso] = useState<Passo>(guardada.passo ?? "nivel");
  const sair = useVoltarPorEtapas(passo, setPasso, onCancelar);
  const [modo, setModo] = useState<"fixo" | "rolado">(guardada.modo ?? "fixo"), [rolagem, setRolagem] = useState(guardada.rolagem ?? "");
  const [escolhas, setEscolhas] = useState<Record<string, string[]>>(guardada.escolhas ?? {});
  // subclasses cadastradas durante a subida: entram na ficha junto com a confirmação
  const [proprias, setProprias] = useState(guardada.proprias ?? atual.subclassesProprias);
  useEffect(() => { try { localStorage.setItem(chaveDaSubida(atual), JSON.stringify({ classe, passo, modo, rolagem, escolhas, proprias })); } catch { /* sem armazenamento */ } }, [atual, classe, passo, modo, rolagem, escolhas, proprias]);
  const valor = Number(rolagem), rolagemValida = rolagem.trim() !== "" && Number.isInteger(valor) && valor >= 1 && valor <= dado;
  const base = useMemo(() => { const d = prepararSubida(atual, modo === "rolado" ? (rolagemValida ? valor : valorFixoDoDado(dado)) : null, classe); return proprias ? { ...d, subclassesProprias: proprias } : d; }, [atual, modo, rolagemValida, valor, dado, classe, proprias]);
  const proximo = useMemo(() => comEscolhas(base, escolhas), [base, escolhas]);
  const novas = escolhasNovas(atual, proximo);
  const deMagia = novas.filter(c => c.kind === "spell"), outras = novas.filter(c => c.kind !== "spell");
  const c = useMemo(() => comparar(atual, proximo), [atual, proximo]);
  const temMagia = deMagia.length > 0 || c.espacos[0] !== c.espacos[1] || c.recursos.length > 0;
  const faltam = incompletas(proximo, novas);
  const pvPendente = modo === "rolado" && !rolagemValida;

  const mudar = (d: CharacterDraft) => {
    const alteradas = Object.fromEntries(d.decisions.filter(x => JSON.stringify(selected2014(base, x.id)) !== JSON.stringify(x.optionIds)).map(x => [x.id, x.optionIds]));
    setEscolhas(alteradas);
    setProprias(d.subclassesProprias);
  };
  const etapas: EtapaInfo<Passo>[] = [
    { id: "nivel", nome: "Classe e novo nível", concluida: true },
    { id: "pv", nome: "Pontos de vida", pendencias: pvPendente ? 1 : 0, concluida: !pvPendente },
    { id: "escolhas", nome: "Características e escolhas", pendencias: incompletas(proximo, outras).length, concluida: !incompletas(proximo, outras).length },
    ...(temMagia ? [{ id: "magias" as const, nome: "Magias e recursos", pendencias: incompletas(proximo, deMagia).length, concluida: !incompletas(proximo, deMagia).length }] : []),
    { id: "revisao", nome: "Revisão e confirmação" },
  ];
  const nome = (id: string) => (label2014(id) === id ? rotuloOpcao(id) : label2014(id));
  const antesDepois = (rotulo: string, a: string | number, b: string | number) => <tr key={rotulo} className={a !== b ? "mudou" : ""}><th scope="row">{rotulo}</th><td>{a}</td><td aria-label={`novo: ${b}`}>{b}</td></tr>;
  const comparacao = <table className="subida-tabela"><thead><tr><th scope="col">O que muda</th><th scope="col">Nível {atual.level}</th><th scope="col">Nível {nivel}</th></tr></thead><tbody>
    {antesDepois("PV máximos", c.pv[0], c.pv[1])}
    {antesDepois(`Dados de vida (d${dado})`, c.dadosDeVida[0], c.dadosDeVida[1])}
    {antesDepois("Bônus de proficiência", `+${c.proficiencia[0]}`, `+${c.proficiencia[1]}`)}
    {c.atributos.map(a => antesDepois(rotuloAtributo(a.atributo), a.antes, a.depois))}
    {(c.espacos[0] !== "nenhum" || c.espacos[1] !== "nenhum") && antesDepois("Espaços de magia", c.espacos[0], c.espacos[1])}
    {c.cdMagia[1] != null && antesDepois("CD de magia", c.cdMagia[0] ?? "—", c.cdMagia[1])}
    {c.recursos.map(r => antesDepois(resourceLabel2014(r.id), r.antes ?? "ilimitado", r.depois ?? "ilimitado"))}
  </tbody></table>;
  const caracteristicas = c.novasCaracteristicas.length > 0
    ? <ul className="subida-caracteristicas">{c.novasCaracteristicas.map(id => <li key={id}><details><summary>{nome(id)}{c.daSubclasse.has(id) ? " (subclasse)" : ""}</summary><p className="ficha-texto">{featureDescription2014(id) || "Sem descrição cadastrada."}</p></details></li>)}</ul>
    : <p className="muted">Nenhuma característica nova neste nível.</p>;
  const magiasEscolhidas = deMagia.flatMap(ch => selected2014(proximo, ch.id).filter(id => !selected2014(atual, ch.id).includes(id)).map(id => spells2014.find(s => s.id === id)?.name ?? id));
  const talentosNovos = talentosDoPersonagem2014(proximo).filter(t => !talentosDoPersonagem2014(atual).some(a => a.talento === t.talento)).map(t => TALENTOS_2014[t.talento][0]);
  const concedidas = automaticSpells2014(proximo).filter(m => !automaticSpells2014(atual).some(x => x.id === m.id)).map(m => m.name);

  return <div className="content criador sistema-dnd subir-nivel">
    <div className="criador-topo"><h1><ChevronsUp size={22} aria-hidden="true"/> Subir de nível</h1><div className="criador-acoes"><button type="button" className="btn-secondary" onClick={() => { sair.largar(); onCancelar(); }} disabled={ocupado}>Cancelar</button></div></div>
    <p className="muted">{atual.name || "Personagem"} · {rotuloDasClasses2014(atual)} · nível {atual.level} para {nivel}</p>
    <Etapas rotulo="Etapas da subida de nível" etapas={etapas} atual={etapas.some(e => e.id === passo) ? passo : "revisao"} onIr={sair.irPara}
      rodape={<button type="button" className="btn-primary" disabled={ocupado || pvPendente || faltam.length > 0} onClick={() => { sair.largar(); try { localStorage.removeItem(chaveDaSubida(atual)); } catch { /* ignora */ } onConfirmar(proximo); }}>{ocupado ? "Aplicando…" : `Confirmar nível ${nivel}`}</button>}>
      {passo === "nivel" && <>
        <div className="subida-niveis"><SeloNivel nivel={atual.level}/><span aria-hidden="true">→</span><SeloNivel nivel={nivel}/></div>
        <label>Classe deste nível<select aria-label="Classe deste nível" value={classe} onChange={e => { setClasse(e.target.value); setEscolhas({}); setRolagem(""); }}>
          <optgroup label="Suas classes">{opcoesDeClasse.filter(o => o.tem).map(o => <option key={o.id} value={o.id}>{label2014(o.id)} (nível {nivelNaClasse(atual, o.id) + 1})</option>)}</optgroup>
          <optgroup label="Multiclasse: nova classe">{opcoesDeClasse.filter(o => !o.tem).map(o => <option key={o.id} value={o.id} disabled={o.faltam.length > 0}>{label2014(o.id)}{o.faltam.length ? ` — exige ${o.faltam.join(", ")}` : ""}</option>)}</optgroup>
        </select></label>
        <p>{label2014(classe)} {entrando ? "entra no nível 1" : `avança para o nível ${naClasse}`}; o personagem passa ao nível {nivel}. Inventário, moedas, recursos gastos, história e identidade continuam como estão.</p>
        {ganhos && <p className="muted" role="note">Proficiências ao entrar: {[...ganhos.armaduras, ...ganhos.armas, ...ganhos.ferramentas].join(", ") || "nenhuma"}{ganhos.pericias ? "; escolha uma perícia" : ""}. Salvaguardas continuam as da primeira classe.{classe === "bard" ? " O instrumento musical é anotado na ficha pela mesa." : ""}</p>}
        <section className="etapa-detalhes" aria-label={`O que ${label2014(classe)} traz`}><h3>O que {label2014(classe)} traz</h3><PreviaDaClasse key={classe} classId={classe} nivelAtual={naClasse}/></section>
      </>}
      {passo === "pv" && <section className="etapa-detalhes" aria-label="Aumento de pontos de vida">
        <h3>Pontos de vida do nível {nivel}</h3>
        <label>Como calcular<select aria-label="Aumento de PV" value={modo} onChange={e => setModo(e.target.value as "fixo" | "rolado")}><option value="fixo">Valor fixo: {valorFixoDoDado(dado)} (d{dado})</option><option value="rolado">Rolei o dado</option></select></label>
        {modo === "rolado" && <label>Resultado da rolagem (1 a {dado})<input aria-label="Resultado da rolagem de PV" type="number" inputMode="numeric" min={1} max={dado} value={rolagem} onChange={e => setRolagem(e.target.value)}/></label>}
        <p role="status">PV máximos: {c.pv[0]} para <strong>{pvPendente ? "informe a rolagem" : c.pv[1]}</strong> (já com Constituição e bônus de raça ou classe).</p>
      </section>}
      {passo === "escolhas" && <>
        <section className="etapa-detalhes" aria-label="Novas características"><h3>Características novas</h3>{caracteristicas}</section>
        {outras.length > 0 ? <ListaDeEscolhas draft={proximo} escolhas={outras} onChange={mudar}/> : <p className="muted">Nenhuma escolha nova neste nível.</p>}
      </>}
      {passo === "magias" && <>
        {comparacao}
        {deMagia.length > 0 && <ListaDeEscolhas draft={proximo} escolhas={deMagia} onChange={mudar}/>}
        {concedidas.length > 0 && <p>Magias recebidas automaticamente: {concedidas.join(", ")}.</p>}
      </>}
      {passo === "revisao" && <>
        {comparacao}
        <section className="etapa-detalhes" aria-label="Novidades do nível">
          <h3>Novidades</h3>{caracteristicas}
          {talentosNovos.length > 0 && <p>Talento escolhido (no lugar do aumento de atributos): {talentosNovos.join(", ")}.</p>}
          {magiasEscolhidas.length > 0 && <p>Magias novas: {magiasEscolhidas.join(", ")}.</p>}
          {concedidas.length > 0 && <p>Magias recebidas automaticamente: {concedidas.join(", ")}.</p>}
        </section>
        {(faltam.length > 0 || pvPendente) && <div className="notice" role="alert"><p>Antes de confirmar:</p><ul>
          {pvPendente && <li><button type="button" className="ficha-link" onClick={() => setPasso("pv")}>Informe a rolagem de PV</button></li>}
          {faltam.map(ch => <li key={ch.id}><button type="button" className="ficha-link" onClick={() => setPasso(ch.kind === "spell" ? "magias" : "escolhas")}>{ch.name}: {selected2014(proximo, ch.id).length} de {ch.count}</button></li>)}
        </ul></div>}
      </>}
    </Etapas>
  </div>;
}
