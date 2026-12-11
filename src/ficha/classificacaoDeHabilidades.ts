/** Classificação das habilidades da ficha (D&D 5e 2014), num lugar só: como cada uma é usada, quais são apenas passos de
 *  progressão (ficam fora da lista de jogo) e os resumos que a primeira frase do texto não explica. */
import type { TipoAcao } from "./regrasFicha";

const POR_TIPO: [TipoAcao, RegExp][] = [
  ["acao", /^(blessing-of-the-trickster|corona-of-light|channel-divinity-(knowledge-of-the-ages|read-thoughts|radiance-of-the-dawn|charm-animals-and-plants|invoke-duplicity|cloak-of-shadows))$|^(breath-weapon|lay-on-hands|divine-sense|cleansing-touch|wholeness-of-body|holy-nimbus|draconic-presence|empty-body|quivering-palm|stillness-of-mind|countercharm|divine-intervention|primeval-awareness)$|^wild-shape-cr|^channel-divinity(-1-rest)?$|^channel-divinity-(turn|preserve|sacred)/],
  ["bonus", /^(war-priest|master-of-nature|second-wind|rage|cunning-action|flurry-of-blows|patient-defense|step-of-the-wind|fast-hands|dragon-wings|vanish|flexible-casting-creating-spell-slots|flexible-casting-converting-spell-slot)$|^bardic-inspiration-d/],
  ["reacao", /^(uncanny-dodge|deflect-missiles|slow-fall|cutting-words|wrath-of-the-storm|warding-flare|dampen-elements|channel-divinity-war-gods-blessing)$/],
  ["especial", /^(channel-divinity-destructive-wrath|channel-divinity-guided-strike|arcane-recovery|sneak-attack|divine-smite|stunning-strike|reckless-attack|mask-of-the-wild|relentless-endurance|fairy-magic|infernal-legacy|tinker|open-hand-technique|stroke-of-luck|natural-recovery|peerless-skill|dark-ones-own-luck|hurl-through-hell|hide-in-plain-sight)$|^action-surge|^indomitable-\d|^metamagic/],
];
/** Tudo que não pede ativação é passivo. */
export const tipoDeUso = (id: string): TipoAcao => POR_TIPO.find(([, re]) => re.test(id))?.[0] ?? "passiva";

/** Escolhas de criação e evolução: o que elas concedem aparece com o próprio nome. */
const PROGRESSAO = /ability-score-improvement|-improvement-\d$|^(primal-path|bard-college|divine-domain|druid-circle|martial-archetype|monastic-tradition|sacred-oath|ranger-archetype|roguish-archetype|sorcerous-origin|otherworldly-patron|arcane-tradition|additional-fighting-style|bonus-proficienc(y|ies)|extra-language|skill-versatility|tool-proficiency)$/;
export const ehProgressao = (id: string) => PROGRESSAO.test(id);

/** Faixas da mesma característica (dado ou usos que crescem): na ficha vale só a de nível mais alto. */
const FAIXAS = [/^destroy-undead-cr-/, /^wild-shape-cr-/, /^bardic-inspiration-d/, /^song-of-rest-d/, /^brutal-critical-/, /^indomitable-\d/, /^action-surge-/, /^unarmored-movement-/];
export function semFaixasAntigas(ids: readonly string[]): string[] {
  const curto = (id: string) => id.split("/").pop() ?? id;
  return ids.filter((id, i) => {
    const f = FAIXAS.find(re => re.test(curto(id)));
    // usos extras de Canalizar Divindade são o mesmo recurso; magias de domínio e de juramento têm um cartão só
    if (/^channel-divinity-[23]-rest$/.test(curto(id)) || /^(domain|oath)-spells-([2-9])$/.test(curto(id))) return false;
    return !f || !ids.slice(i + 1).some(x => f.test(curto(x)));
  });
}

export const RESUMOS: Record<string, string> = {
  ki: "Pontos de Chi para Rajada de Golpes, Defesa Paciente, Passo do Vento e outras técnicas.",
  "flurry-of-blows": "Depois de atacar na ação Atacar, gaste 1 ponto de Chi para dois ataques desarmados como ação bônus.",
  "patient-defense": "Gaste 1 ponto de Chi para Esquivar como ação bônus.",
  "step-of-the-wind": "Gaste 1 ponto de Chi para Disparada ou Desengajar como ação bônus; o salto dobra neste turno.",
  "slow-fall": "Use a reação para reduzir o dano de queda em cinco vezes o seu nível de monge.",
  "unarmored-movement-1": "Deslocamento maior sem armadura e sem escudo; aumenta com o nível de monge.",
};
/** Tira o "A partir do 9º nível," do começo: o nível não explica o efeito. */
export function semNivel(resumo: string) {
  const t = resumo.replace(/^(a partir do|começando no|no|ao atingir o|ao alcançar o|quando (você )?(alcança(r)?|atinge|atingir|chega ao?) o?)\s*\d+º nível,?\s*/i, "");
  return t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
}
