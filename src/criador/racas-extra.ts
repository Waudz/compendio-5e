// Raças fora do SRD, acrescentadas aos dados do motor. Nomes de regra do 5e (2014); todos os textos são próprios do Compêndio.
import dados from "./data/character-2014.json";

export const TRACOS_EXTRA: Record<string, [string, string]> = {
  "fairy-fey": ["Criatura feérica", "Seu tipo de criatura é feérico, e não humanoide. Efeitos que só atingem humanoides não funcionam em você."],
  "fairy-flight": ["Voo", "Você tem deslocamento de voo igual ao seu deslocamento caminhando. Não é possível voar usando armadura média ou pesada."],
  "fairy-magic": ["Magia das fadas", "Você conhece o truque Arte Druídica. A partir do 3º nível pode conjurar Fogo das Fadas e, a partir do 5º, Aumentar/Reduzir, cada uma uma vez por descanso longo sem gastar espaço; também pode usar seus espaços de magia. Escolha Inteligência, Sabedoria ou Carisma como atributo de conjuração."],
};

const FADA = {
  index: "fairy", name: "Fairy", speed: 30, size: "Small", ability_bonuses: [] as never[],
  languages: [{ index: "common", name: "Common", url: "" }], language_options: { choose: 1 },
  traits: Object.keys(TRACOS_EXTRA).map(index => ({ index, name: index, url: "" })),
};

const alvo = dados as unknown as { races: { index: string }[]; traits: { index: string; name: string; desc: string[] }[] };
if (!alvo.races.some(r => r.index === "fairy")) {
  alvo.races.push(FADA);
  alvo.traits.push(...Object.entries(TRACOS_EXTRA).map(([index, [name, texto]]) => ({ index, name, desc: [texto] })));
}
