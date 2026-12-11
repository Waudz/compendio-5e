// Domínios de clérigo do Livro do Jogador (2014) que não estão no SRD. Nomes de regra; todos os textos são próprios do Compêndio.
import dados from "./data/character-2014.json";

type Efeito = Record<string, unknown>;
type Habilidade = { id: string; nivel: number; nome: string; en: string; descricao: string; effects?: Efeito[] };
type Dominio = { id: string; nome: string; descricao: string; habilidades: Habilidade[]; magias: Record<number, string[]> };

const proficiencia = (category: string, target: string): Efeito => ({ type: "proficiency", category, target });
const canaliza: Efeito = { type: "spends", pool: "channelDivinity" };
const golpe = (damageType: string): Efeito => ({ type: "extraDamage", damageType, steps: [{ minLevel: 8, dice: "1d8" }, { minLevel: 14, dice: "2d8" }], note: "oncePerTurn" });

export const DOMINIOS_EXTRA: Dominio[] = [{
  id: "tempest", nome: "Tempestade",
  descricao: "Um clérigo de deuses do mar, do céu e das tormentas: veste armadura pesada, empunha armas marciais e responde com raio e trovão.",
  habilidades: [
    { id: "tempest-proficiency", nivel: 1, nome: "Proficiências do Domínio da Tempestade", en: "Bonus Proficiencies", descricao: "Você tem proficiência com armas marciais e armaduras pesadas.", effects: [proficiencia("weapon", "martial-weapons"), proficiencia("armor", "heavy-armor")] },
    { id: "wrath-of-the-storm", nivel: 1, nome: "Ira da Tempestade", en: "Wrath of the Storm", descricao: "Quando uma criatura que você vê, a até 1,5 metro, acerta um ataque em você, use sua reação: ela faz uma salvaguarda de Destreza contra a CD das suas magias e sofre 2d8 de dano elétrico ou trovejante (à sua escolha), ou metade se passar. Usos iguais ao seu modificador de Sabedoria (mínimo 1), recuperados num descanso longo." },
    { id: "channel-divinity-destructive-wrath", nivel: 2, nome: "Canalizar Divindade: Ira Destruidora", en: "Channel Divinity: Destructive Wrath", descricao: "Quando for rolar dano elétrico ou trovejante, use Canalizar Divindade para causar o dano máximo em vez de rolar. Gasta o mesmo uso das outras opções de Canalizar Divindade.", effects: [canaliza] },
    { id: "thunderbolt-strike", nivel: 6, nome: "Golpe Trovejante", en: "Thunderbolt Strike", descricao: "Quando você causa dano elétrico a uma criatura Grande ou menor, pode empurrá-la até 3 metros para longe de você." },
    { id: "divine-strike-tempest", nivel: 8, nome: "Golpe Divino", en: "Divine Strike", descricao: "Uma vez em cada um dos seus turnos, ao acertar um ataque com arma, você pode causar 1d8 de dano trovejante extra. No 14º nível o dano extra passa a 2d8.", effects: [golpe("thunder")] },
    { id: "stormborn", nivel: 17, nome: "Nascido da Tempestade", en: "Stormborn", descricao: "Quando não estiver no subterrâneo nem em um ambiente fechado, você tem deslocamento de voo igual ao seu deslocamento atual." },
  ],
  magias: { 1: ["fog-cloud", "thunderwave"], 3: ["gust-of-wind", "shatter"], 5: ["call-lightning", "sleet-storm"], 7: ["control-water", "ice-storm"], 9: ["destructive-wave", "insect-plague"] },
}];

export const MAGIAS_EXTRA = [
  { id: "destructive-wave", name: "Onda Destrutiva", en: "Destructive Wave", level: 5, classes: ["paladin"], details: "Evocação · 1 ação · Alcance: Pessoal (raio de 9 m) · Componentes: V · Duração: Instantânea", ritual: false,
    description: "A energia divina irrompe de você. Cada criatura que você escolher a até 9 metros faz uma salvaguarda de Constituição. Quem falhar sofre 5d6 de dano trovejante e 5d6 de dano radiante ou necrótico (à sua escolha) e fica caído; quem passar sofre metade e continua de pé." },
];

const alvo = dados as unknown as { subclasses: { id: string }[]; features: { id: string }[]; spells: { id: string }[] };
const caracteristica = (id: string) => "srd51:feature/" + id;
for (const m of MAGIAS_EXTRA) if (!alvo.spells.some(s => s.id === m.id)) alvo.spells.push(m);
for (const d of DOMINIOS_EXTRA) {
  if (alvo.subclasses.some(s => s.id === "srd51:subclass/" + d.id)) continue;
  alvo.features.push(...d.habilidades.map(h => ({ id: caracteristica(h.id), effects: h.effects ?? [], en: h.en, nome: h.nome, descricao: h.descricao, data: {} })));
  alvo.subclasses.push({
    id: "srd51:subclass/" + d.id, kind: "subclass", parent: "srd51:class/cleric", effects: [], descricao: d.descricao,
    data: {
      levels: [...new Set(d.habilidades.map(h => h.nivel))].map(level => ({ level, features: d.habilidades.filter(h => h.nivel === level).map(h => caracteristica(h.id)) })),
      spells: Object.entries(d.magias).flatMap(([nivel, ids]) => ids.map(id => ({ spell: "srd51:spell/" + id, classLevel: Number(nivel) }))),
      expanded: [],
    },
  } as { id: string });
}
