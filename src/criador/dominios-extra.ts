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
}, {
  id: "knowledge", nome: "Conhecimento",
  descricao: "Um clérigo de deuses do saber: aprende idiomas, domina perícias de estudo e usa Canalizar Divindade para ler o passado e as mentes.",
  habilidades: [
    { id: "blessings-of-knowledge", nivel: 1, nome: "Bênçãos do Conhecimento", en: "Blessings of Knowledge", descricao: "Você aprende dois idiomas e ganha proficiência em duas perícias entre Arcanismo, História, Natureza e Religião; nelas o bônus de proficiência é dobrado.", effects: [{ type: "choice", id: "idiomas", grants: "language", choose: 2, from: [] }, { type: "choice", id: "pericias", grants: "proficiency", choose: 2, from: ["skill:arcana", "skill:history", "skill:nature", "skill:religion"] }] },
    { id: "channel-divinity-knowledge-of-the-ages", nivel: 2, nome: "Canalizar Divindade: Saber das Eras", en: "Channel Divinity: Knowledge of the Ages", descricao: "Com uma ação, ganhe proficiência em uma perícia ou ferramenta à sua escolha por 10 minutos.", effects: [canaliza] },
    { id: "channel-divinity-read-thoughts", nivel: 6, nome: "Canalizar Divindade: Ler Pensamentos", en: "Channel Divinity: Read Thoughts", descricao: "Com uma ação, uma criatura a até 18 metros faz uma salvaguarda de Sabedoria. Se falhar, você lê os pensamentos superficiais dela por 1 minuto e pode encerrar o efeito para conjurar Sugestão nela sem gastar espaço.", effects: [canaliza] },
    { id: "potent-spellcasting-knowledge", nivel: 8, nome: "Conjuração Potente", en: "Potent Spellcasting", descricao: "Some o seu modificador de Sabedoria ao dano dos truques de clérigo." },
    { id: "visions-of-the-past", nivel: 17, nome: "Visões do Passado", en: "Visions of the Past", descricao: "Meditando sobre um objeto ou um lugar, você enxerga acontecimentos recentes ligados a ele. Recupera após um descanso curto ou longo." },
  ],
  magias: { 1: ["command", "identify"], 3: ["augury", "suggestion"], 5: ["nondetection", "speak-with-dead"], 7: ["arcane-eye", "confusion"], 9: ["legend-lore", "scrying"] },
}, {
  id: "light", nome: "Luz",
  descricao: "Um clérigo de deuses do sol, do fogo e da verdade: ofusca os inimigos e queima a escuridão.",
  habilidades: [
    { id: "light-domain-cantrip", nivel: 1, nome: "Truque do Domínio da Luz", en: "Bonus Cantrip", descricao: "Você aprende o truque Luz, que não conta no limite de truques." },
    { id: "warding-flare", nivel: 1, nome: "Clarão Protetor", en: "Warding Flare", descricao: "Quando uma criatura que você vê, a até 9 metros, ataca você, use sua reação para impor desvantagem no ataque. Usos iguais ao seu modificador de Sabedoria (mínimo 1), recuperados no descanso longo." },
    { id: "channel-divinity-radiance-of-the-dawn", nivel: 2, nome: "Canalizar Divindade: Radiância do Amanhecer", en: "Channel Divinity: Radiance of the Dawn", descricao: "Com uma ação, dissipe escuridão mágica a até 9 metros; criaturas hostis ali fazem uma salvaguarda de Constituição e sofrem 2d10 + seu nível de clérigo de dano radiante, ou metade se passarem.", effects: [canaliza] },
    { id: "improved-flare", nivel: 6, nome: "Clarão Aprimorado", en: "Improved Flare", descricao: "O Clarão Protetor também pode proteger um aliado a até 9 metros de você." },
    { id: "potent-spellcasting-light", nivel: 8, nome: "Conjuração Potente", en: "Potent Spellcasting", descricao: "Some o seu modificador de Sabedoria ao dano dos truques de clérigo." },
    { id: "corona-of-light", nivel: 17, nome: "Coroa de Luz", en: "Corona of Light", descricao: "Com uma ação, emita luz solar por 1 minuto: inimigos na luz têm desvantagem em salvaguardas contra dano de fogo ou radiante das suas magias." },
  ],
  magias: { 1: ["light", "burning-hands", "faerie-fire"], 3: ["flaming-sphere", "scorching-ray"], 5: ["daylight", "fireball"], 7: ["guardian-of-faith", "wall-of-fire"], 9: ["flame-strike", "scrying"] },
}, {
  id: "nature", nome: "Natureza",
  descricao: "Um clérigo de deuses das matas e das feras: veste armadura pesada e fala pela natureza.",
  habilidades: [
    { id: "acolyte-of-nature", nivel: 1, nome: "Acólito da Natureza", en: "Acolyte of Nature", descricao: "Você aprende um truque de druida e ganha proficiência em Adestrar Animais, Natureza ou Sobrevivência.", effects: [{ type: "choice", id: "truque", grants: "spell", choose: 1, spellLevel: 0, spellClass: "srd51:class/druid" }, { type: "choice", id: "pericia", grants: "proficiency", choose: 1, from: ["skill:animal-handling", "skill:nature", "skill:survival"] }] },
    { id: "nature-proficiency", nivel: 1, nome: "Proficiências do Domínio da Natureza", en: "Bonus Proficiency", descricao: "Você tem proficiência com armaduras pesadas.", effects: [proficiencia("armor", "heavy-armor")] },
    { id: "channel-divinity-charm-animals-and-plants", nivel: 2, nome: "Canalizar Divindade: Encantar Animais e Plantas", en: "Channel Divinity: Charm Animals and Plants", descricao: "Com uma ação, feras e plantas a até 9 metros que falharem em uma salvaguarda de Sabedoria ficam enfeitiçadas por 1 minuto ou até sofrerem dano.", effects: [canaliza] },
    { id: "dampen-elements", nivel: 6, nome: "Amortecer Elementos", en: "Dampen Elements", descricao: "Quando você ou uma criatura a até 9 metros sofre dano de ácido, frio, fogo, elétrico ou trovejante, use sua reação para conceder resistência a esse dano." },
    { id: "divine-strike-nature", nivel: 8, nome: "Golpe Divino", en: "Divine Strike", descricao: "Uma vez por turno, ao acertar com uma arma, cause 1d8 extra de dano de frio, fogo ou elétrico (2d8 no 14º nível)." },
    { id: "master-of-nature", nivel: 17, nome: "Mestre da Natureza", en: "Master of Nature", descricao: "Com uma ação bônus, comande as feras e plantas que você enfeitiçou." },
  ],
  magias: { 1: ["animal-friendship", "speak-with-animals"], 3: ["barkskin", "spike-growth"], 5: ["plant-growth", "wind-wall"], 7: ["dominate-beast", "grasping-vine"], 9: ["insect-plague", "tree-stride"] },
}, {
  id: "trickery", nome: "Enganação",
  descricao: "Um clérigo de deuses da astúcia e do disfarce: abençoa a furtividade e cria ilusões de si.",
  habilidades: [
    { id: "blessing-of-the-trickster", nivel: 1, nome: "Bênção do Trapaceiro", en: "Blessing of the Trickster", descricao: "Com uma ação, toque uma criatura disposta (não você): ela tem vantagem em testes de Destreza (Furtividade) por 1 hora." },
    { id: "channel-divinity-invoke-duplicity", nivel: 2, nome: "Canalizar Divindade: Invocar Duplicidade", en: "Channel Divinity: Invoke Duplicity", descricao: "Com uma ação, crie uma ilusão perfeita de você por 1 minuto (concentração). Você pode conjurar a partir dela e tem vantagem ao atacar quem estiver a 1,5 metro de ambos.", effects: [canaliza] },
    { id: "channel-divinity-cloak-of-shadows", nivel: 6, nome: "Canalizar Divindade: Manto de Sombras", en: "Channel Divinity: Cloak of Shadows", descricao: "Com uma ação, fique invisível até o fim do seu próximo turno; atacar ou conjurar encerra o efeito.", effects: [canaliza] },
    { id: "divine-strike-trickery", nivel: 8, nome: "Golpe Divino", en: "Divine Strike", descricao: "Uma vez por turno, ao acertar com uma arma, cause 1d8 extra de dano de veneno (2d8 no 14º nível).", effects: [golpe("poison")] },
    { id: "improved-duplicity", nivel: 17, nome: "Duplicidade Aprimorada", en: "Improved Duplicity", descricao: "Invocar Duplicidade cria até quatro ilusões em vez de uma." },
  ],
  magias: { 1: ["charm-person", "disguise-self"], 3: ["mirror-image", "pass-without-trace"], 5: ["blink", "dispel-magic"], 7: ["dimension-door", "polymorph"], 9: ["dominate-person", "modify-memory"] },
}, {
  id: "war", nome: "Guerra",
  descricao: "Um clérigo de deuses da batalha: veste armadura pesada, empunha armas marciais e luta na linha de frente.",
  habilidades: [
    { id: "war-proficiency", nivel: 1, nome: "Proficiências do Domínio da Guerra", en: "Bonus Proficiencies", descricao: "Você tem proficiência com armas marciais e armaduras pesadas.", effects: [proficiencia("weapon", "martial-weapons"), proficiencia("armor", "heavy-armor")] },
    { id: "war-priest", nivel: 1, nome: "Sacerdote da Guerra", en: "War Priest", descricao: "Depois de usar a ação Atacar, faça um ataque com arma como ação bônus. Usos iguais ao seu modificador de Sabedoria (mínimo 1), recuperados no descanso longo." },
    { id: "channel-divinity-guided-strike", nivel: 2, nome: "Canalizar Divindade: Golpe Guiado", en: "Channel Divinity: Guided Strike", descricao: "Ao fazer uma jogada de ataque, some +10 depois de ver o dado e antes de saber o resultado.", effects: [canaliza] },
    { id: "channel-divinity-war-gods-blessing", nivel: 6, nome: "Canalizar Divindade: Bênção do Deus da Guerra", en: "Channel Divinity: War God’s Blessing", descricao: "Com sua reação, dê +10 na jogada de ataque de uma criatura a até 9 metros.", effects: [canaliza] },
    { id: "divine-strike-war", nivel: 8, nome: "Golpe Divino", en: "Divine Strike", descricao: "Uma vez por turno, ao acertar com uma arma, cause 1d8 extra de dano do mesmo tipo da arma (2d8 no 14º nível)." },
    { id: "avatar-of-battle", nivel: 17, nome: "Avatar da Batalha", en: "Avatar of Battle", descricao: "Você tem resistência a dano contundente, cortante e perfurante de ataques não mágicos." },
  ],
  magias: { 1: ["divine-favor", "shield-of-faith"], 3: ["magic-weapon", "spiritual-weapon"], 5: ["crusaders-mantle", "spirit-guardians"], 7: ["freedom-of-movement", "stoneskin"], 9: ["flame-strike", "hold-monster"] },
}];

export const MAGIAS_EXTRA = [
  { id: "grasping-vine", name: "Vinha Agarradora", en: "Grasping Vine", level: 4, classes: ["druid", "ranger"], details: "Conjuração · 1 ação bônus · Alcance: 9 m · Componentes: V, S · Duração: Concentração, até 1 minuto", ritual: false,
    description: "Uma vinha brota do chão em um ponto que você vê e chicoteia uma criatura a até 9 metros dela. O alvo faz uma salvaguarda de Destreza ou é puxado 6 metros na direção da vinha. Enquanto a magia durar, você pode repetir o puxão com uma ação bônus." },
  { id: "crusaders-mantle", name: "Manto do Cruzado", en: "Crusader's Mantle", level: 3, classes: ["paladin"], details: "Evocação · 1 ação · Alcance: Pessoal (raio de 9 m) · Componentes: V · Duração: Concentração, até 1 minuto", ritual: false,
    description: "Uma aura sagrada de 9 metros inspira você e seus aliados: cada ataque com arma que acertarem dentro dela causa 1d4 extra de dano radiante." },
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
