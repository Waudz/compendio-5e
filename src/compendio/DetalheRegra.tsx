import type { ReactNode } from "react";
import type { CategoriaDef } from "../catalogue/nucleo/tipos";
import { textoEditorial } from "../catalogue/editorial";
import type { ConsultaRegra } from "../catalogue/sistemas/dnd5e-2014/categorias-consulta";
import { humanizar, rotuloAtributo, rotuloPericia, rotuloTamanho } from "../catalogue/sistemas/dnd5e-2014/rotulos";
import dados from "../criador/data/character-2014.json";
import "../criador/dominios-extra";
import { nomeDoItemInicial, origemIncluiFerramenta, rotuloDaAlternativa } from "../criador/equipamentoInicial";
import { origem2014, ROTULO_CATEGORIA, ROTULO_VEICULO } from "../criador/origens-2014";
import { bonusDeProficiencia } from "../criador/multiclasse-2014";
import { equipamentoAcolito2014, escolhaDeAtributosRaciais2014, label2014, nomeDoTraco2014, proficiencyLabel2014, resourceLabel2014, spells2014, textoDoTraco2014, type Class2014 } from "../criador/regras-2014";
import type { TabSpec } from "../workspace";
import { FatosCarta, type Fato } from "./Carta";
import { regraSpec } from "./navegacao";

type Raca = (typeof dados.races)[number];
type Subclasse = (typeof dados.subclasses)[number];
const habilidades = new Map(dados.features.map(f => [f.id, f]));

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section><h2>{titulo}</h2>{children}</section>;
}

const Texto = ({ texto }: { texto: string }) => <p className="cd-texto">{texto}</p>;

function Descricao({ texto }: { texto?: string }) {
  return texto?.trim() ? <Secao titulo="Descrição"><Texto texto={texto}/></Secao> : null;
}

function fatosDosCampos(campos: Array<[string, string | undefined]>): Fato[] {
  return campos.flatMap(([rotulo, valor]) => valor ? [{ k: rotulo, rotulo, valor }] : []);
}

const nomePericia = (id: string) => rotuloPericia(id.replaceAll("-", "_"));
const quantidade = (nome: string, numero = 1) => numero > 1 ? `${numero} × ${nome}` : nome;

function Lista({ textos }: { textos: string[] }) {
  return <ul>{textos.map((texto, i) => <li key={i}>{texto}</li>)}</ul>;
}

function Origem({ id, texto }: { id: string; texto: string }) {
  const origem = origem2014(id);
  if (!origem) return <Descricao texto={texto}/>;
  const escolha = origem.escolhaFerramenta && ROTULO_CATEGORIA[origem.escolhaFerramenta];
  const ferramentas = origem.ferramentas.map(f => ROTULO_VEICULO[f] ?? nomeDoItemInicial(f));
  if (escolha) ferramentas.push(`${escolha} à escolha`);
  const itens = id === "acolyte"
    ? equipamentoAcolito2014().map(e => quantidade(e.id === "background-acolyte:symbol" ? "Símbolo sagrado à escolha" : e.customName ?? nomeDoItemInicial(e.itemId), e.quantity))
    : origem.equipamento.map(e => quantidade(e.nome ?? nomeDoItemInicial(e.itemId), e.quantidade));
  if (escolha && origemIncluiFerramenta(id)) itens.push(escolha + " escolhida como proficiência");
  const personalizada = origem.fonte === "personalizada";
  return <>
    <Descricao texto={texto}/>
    <FatosCarta fatos={fatosDosCampos([
      ["Proficiências em perícias", personalizada ? "2 à escolha" : origem.pericias.map(nomePericia).join(", ")],
      [personalizada ? "Idiomas ou ferramentas" : "Proficiências em ferramentas", personalizada ? "2 escolhas, em qualquer combinação" : ferramentas.join(", ")],
      ["Idiomas adicionais", origem.idiomas ? `${origem.idiomas} à escolha` : undefined],
      ["Ouro inicial", origem.ouro ? `${origem.ouro} PO` : undefined],
    ])}/>
    {(itens.length > 0 || personalizada) && <Secao titulo="Equipamento inicial">
      {personalizada ? <Texto texto="Escolha um pacote de equipamento de origem."/> : <Lista textos={itens}/>}
    </Secao>}
    {origem.caracteristica && <Secao titulo="Característica">
      <h3>{origem.caracteristica}</h3>
      {!personalizada && origem.resumo && <Texto texto={origem.resumo}/>}
    </Secao>}
  </>;
}

function Tracos({ tracos }: { tracos: { index: string }[] }) {
  return <>{tracos.map(({ index }) => {
    const texto = textoDoTraco2014(index);
    return <section key={index}><h3>{nomeDoTraco2014(index)}</h3>{texto && <Texto texto={texto}/>}</section>;
  })}</>;
}

const atributos = (bonus: { ability_score: { index: string }; bonus: number }[]) =>
  bonus.map(a => `${rotuloAtributo(a.ability_score.index)} ${a.bonus > 0 ? "+" : ""}${a.bonus}`).join(", ");

function RacaDetalhe({ raca }: { raca: Raca }) {
  const subracas = dados.subraces.filter(s => s.race.index === raca.index);
  const idiomas = raca.languages.map(l => label2014(l.index));
  const escolha = escolhaDeAtributosRaciais2014(raca.index);
  const modificadores = [
    atributos(raca.ability_bonuses),
    escolha && `+1 em ${escolha.quantidade} atributos distintos à escolha (${escolha.atributos.map(rotuloAtributo).join(", ")})`,
  ].filter(Boolean).join("; ");
  if (raca.language_options?.choose) idiomas.push(`+${raca.language_options.choose} à escolha`);
  return <>
    <Descricao texto={textoEditorial("racas", raca.index)}/>
    <FatosCarta fatos={fatosDosCampos([
      ["Tamanho", rotuloTamanho(raca.size.toLowerCase())],
      ["Deslocamento", `${(raca.speed * 0.3).toLocaleString("pt-BR")} m`],
      ["Modificadores de atributos", modificadores],
      ["Idiomas", idiomas.join(", ")],
    ])}/>
    {raca.traits.length > 0 && <Secao titulo="Características"><Tracos tracos={raca.traits}/></Secao>}
    {subracas.length > 0 && <Secao titulo="Sub-raças">{subracas.map(s => {
      const descricao = textoEditorial("racas", s.index);
      return <section key={s.index}>
        <h3>{label2014(s.index)}</h3>
        {descricao && <Texto texto={descricao}/>}
        <FatosCarta fatos={fatosDosCampos([
          ["Modificadores de atributos", "substituiAtributos" in s ? "+1 em dois atributos distintos (no lugar dos da raça), uma perícia e um talento" : atributos(s.ability_bonuses)],
          ["Deslocamento", "speed" in s ? `${(Number(s.speed) * 0.3).toLocaleString("pt-BR")} m` : ""],
        ])}/>
        <Tracos tracos={s.racial_traits}/>
      </section>;
    })}</Secao>}
  </>;
}

const nomeProficiencia = (categoria: string, alvo: string) => categoria === "skill" ? nomePericia(alvo)
  : categoria === "save" ? rotuloAtributo(alvo)
  : proficiencyLabel2014(`${categoria}:${alvo}`).replace(/^Ferramenta: /, "");

function ClasseDetalhe({ classe, abrir }: { classe: Class2014; abrir: (s: TabSpec) => void }) {
  const proficiencias = new Map<string, string[]>();
  for (const e of classe.effects) {
    if (e.type === "proficiency" && e.category && e.target) {
      proficiencias.set(e.category, [...proficiencias.get(e.category) ?? [], nomeProficiencia(e.category, e.target)]);
    }
  }
  const categorias = { armor: "Armaduras", weapon: "Armas", save: "Salvaguardas", tool: "Ferramentas", skill: "Perícias" };
  const fatos = fatosDosCampos(Object.entries(categorias).map(([id, rotulo]) => [rotulo, proficiencias.get(id)?.join(", ")]));
  const escolhas = classe.effects.filter(e => e.type === "choice" && e.grants === "proficiency" && e.from?.length);
  const { startingEquipment, startingChoices, hitDie, levels } = classe.data;
  return <>
    <Descricao texto={textoEditorial("classes", classe.id)}/>
    <FatosCarta fatos={fatosDosCampos([["Dado de Vida", `d${hitDie}`]])}/>
    {(fatos.length > 0 || escolhas.length > 0) && <Secao titulo="Proficiências">
      <FatosCarta fatos={fatos}/>
      {escolhas.length > 0 && <Lista textos={escolhas.map(e => {
        const tipos = e.from!.map(v => v.split(":"));
        const categoria = categorias[tipos[0][0] as keyof typeof categorias];
        return `${categoria ? categoria + " à escolha" : "À escolha"} (${e.choose}): ${tipos.map(([tipo, alvo]) => nomeProficiencia(tipo, alvo)).join(", ")}`;
      })}/>}
    </Secao>}
    {(startingEquipment.length > 0 || startingChoices.length > 0) && <Secao titulo="Equipamento inicial">
      {startingEquipment.length > 0 && <Lista textos={startingEquipment.map(item => rotuloDaAlternativa([item]))}/>}
      {startingChoices.length > 0 && <><h3>Escolha uma alternativa de cada grupo</h3><Lista textos={startingChoices.map(grupo =>
        grupo.options.map(o => rotuloDaAlternativa(o.items) + (o.requires ? " (requer proficiência com o item)" : "")).join(" ou ")
      )}/></>}
    </Secao>}
    <Secao titulo="Progressão por nível"><dl className="cat-progressao">
      {levels.map(n => <div key={n.level}>
        <dt>Nível {n.level}</dt>
        <dd>
          <span>Bônus de proficiência +{bonusDeProficiencia(n.level)}</span>
          {n.features.length > 0 && <LinksHabilidades ids={n.features} abrir={abrir}/>}
          {!!n.cantripsKnown && <span>Truques conhecidos: {n.cantripsKnown}</span>}
          {!!n.spellsKnown && <span>Magias conhecidas: {n.spellsKnown}</span>}
          {n.spellSlots?.some(Boolean) && <span>Espaços de magia: {n.spellSlots.flatMap((q, i) => q ? [`${i + 1}º círculo × ${q}`] : []).join(", ")}</span>}
        </dd>
      </div>)}
    </dl></Secao>
  </>;
}

function LinksHabilidades({ ids, abrir }: { ids: string[]; abrir: (s: TabSpec) => void }) {
  return <ul>{[...new Set(ids)].map(id => {
    const h = habilidades.get(id);
    return <li key={id}>{h ? <button type="button" className="btn-link" onClick={() => abrir(regraSpec("talentos", id, h.nome))}>{h.nome}</button> : label2014(id)}</li>;
  })}</ul>;
}

function SubclasseDetalhe({ subclasse, abrir }: { subclasse: Subclasse; abrir: (s: TabSpec) => void }) {
  const { levels, spells, expanded } = subclasse.data;
  const niveis = [...new Set([...levels.map(n => n.level), ...spells.map(m => m.classLevel)])].sort((a, b) => a - b);
  return <>
    <Descricao texto={textoEditorial("classes", subclasse.id) ?? subclasse.descricao}/>
    <FatosCarta fatos={fatosDosCampos([["Classe", label2014(subclasse.parent)]])}/>
    {niveis.length > 0 && <Secao titulo="Características por nível">
      {niveis.map(nivel => {
        const ids = levels.find(n => n.level === nivel)?.features ?? [];
        const magias = spells.filter(m => m.classLevel === nivel).map(m => m.spell);
        return <section key={nivel}>
          <h3>Nível {nivel}</h3>
          {ids.length > 0 && <LinksHabilidades ids={ids} abrir={abrir}/>}
          {magias.length > 0 && <><h4>Magias concedidas</h4><Lista textos={magias.map(nomeMagia)}/></>}
        </section>;
      })}
    </Secao>}
    {expanded.length > 0 && <Secao titulo="Lista expandida de magias"><Lista textos={expanded.map(nomeMagia)}/></Secao>}
  </>;
}

function nomeMagia(id: string) {
  const curto = id.split("/").pop() ?? id;
  return spells2014.find(m => m.id === curto)?.name ?? humanizar(curto);
}

function Habilidade({ item }: { item: ConsultaRegra }) {
  const habilidade = habilidades.get(item.id);
  const requisitos = habilidade?.data.prerequisites?.flatMap(r => {
    if (r.type === "level" && "level" in r) return [`Nível ${r.level}`];
    if (r.type === "feature" && "feature" in r && r.feature) return [label2014(r.feature)];
    if (r.type === "spell" && "spell" in r && r.spell) return [nomeMagia(r.spell)];
    return [];
  }) ?? [];
  const utilizacao = habilidade?.effects.flatMap(e => {
    if (e.type === "grantSpell" && "atWill" in e && e.atWill) return ["À vontade"];
    if (e.type === "spends" && "pool" in e && e.pool) return [`${("cost" in e ? e.cost : undefined) ?? 1} × ${resourceLabel2014(e.pool)}`];
    if (e.type === "uses" && "term" in e && "recharge" in e && e.term != null) {
      const usos = typeof e.term === "number" ? String(e.term) : `Modificador de ${rotuloAtributo(e.term.mod)}`;
      const descanso = e.recharge === "long" ? "descanso longo" : "descanso curto ou longo";
      return [`${usos} por ${descanso}`];
    }
    return [];
  }) ?? [];
  return <>
    <FatosCarta fatos={fatosDosCampos([
      ["Origem", item.origem?.fontes.map(({ rotulo }) => rotulo).join(" / ")],
      ["Nível", item.origem?.niveis.join(", ")],
      ["Utilização", [...new Set(utilizacao)].join(" · ")],
    ])}/>
    {requisitos.length > 0 && <Secao titulo="Pré-requisitos"><Lista textos={requisitos}/></Secao>}
    {item.texto && <Secao titulo="Efeitos"><Texto texto={item.texto}/></Secao>}
  </>;
}

export function DetalheRegra({ cat, item, onOpenContent }: { cat: CategoriaDef<unknown>; item: unknown; onOpenContent: (s: TabSpec) => void }) {
  const abrir = onOpenContent;   // regra relacionada: a própria aba (numa janela de consulta, a própria janela)
  const consulta = item as ConsultaRegra;
  return <div className="cat-regras-detalhe">
    {cat.id === "origens" && <Origem id={consulta.id} texto={consulta.texto}/>}
    {cat.id === "racas" && <RacaDetalhe raca={item as Raca}/>}
    {cat.id === "classes" && <ClasseDetalhe classe={item as Class2014} abrir={abrir}/>}
    {cat.id === "subclasses" && <SubclasseDetalhe subclasse={item as Subclasse} abrir={abrir}/>}
    {cat.id === "talentos" && <Habilidade item={consulta}/>}
    {cat.id === "regras" && consulta.texto && <Secao titulo="Efeitos"><Texto texto={consulta.texto}/></Secao>}
  </div>;
}
