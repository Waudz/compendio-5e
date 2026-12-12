// O que a ficha mostra para jogar sem calcular à mão: ataques das armas, dados das magias, CD por fonte e valores das características.
// Funções puras sobre o motor `regras-2014` e o catálogo de itens. Valores numéricos são só os do SRD 5.1 (2014); textos vêm das
// descrições cadastradas (nada é inventado: o que a descrição não diz não aparece).
import { ehProgressao, RESUMOS, semNivel, tipoDeUso, semFaixasAntigas } from "./classificacaoDeHabilidades";
import { nivelNaClasse, semPrefixo, visoes } from "../criador/classes-do-personagem";
import { srdItem, ehArmaDeMonge } from "../catalogue/srd-2014-items";
import { magiasDoGrimorio2014, automaticSpells2014, choices2014, class2014, featureDescription2014, label2014, raceTraits2014, selected2014, shortId, spells2014, magiasSemprePreparadas2014, subclassFeatureIds2014, type Spell2014, magiasRaciais2014 } from "../criador/regras-2014";
import { TALENTOS_2014, TALENTOS_AUTOMATIZADOS } from "../criador/talentos-2014";
import { rotuloAtributo, rotuloOpcao } from "../criador/rotulos";
import { origem2014 } from "../criador/origens-2014";
import type { Ability } from "../rules/character-build-pilot";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import { lerEstadoJogo, type Concedido } from "./estadoJogo";
import { metros, sinal } from "./tipos";

export const modificador = (valor: number) => Math.floor((valor - 10) / 2);
export const bonusProficiencia = (nivel: number) => 2 + Math.floor((nivel - 1) / 4);

// ---------------------------------------------------------------- armas e itens
const DANO: Record<string, string> = { bludgeoning: "contundente", piercing: "perfurante", slashing: "cortante" };
const PROPRIEDADE: Record<string, string> = { light: "leve", monk: "arma de monge", finesse: "acuidade", thrown: "arremesso", "two-handed": "duas mãos", versatile: "versátil", ammunition: "munição", loading: "recarga", heavy: "pesada", reach: "alcance estendido", special: "especial" };
export type DadosDaArma = { dado: string; tipo: string; duasMaos: string | null; propriedades: string[]; alcance: string };
/** Dados BÁSICOS da arma (valem mesmo sem estar equipada); `null` se o item não é arma. */
export function dadosDaArma(itemId: string): DadosDaArma | null {
  const w = srdItem(itemId)?.arma; if (!w) return null;
  const faixa = (a?: { normal: number; longo?: number }) => (a ? (a.longo ? `${metros(a.normal)} / ${metros(a.longo)}` : metros(a.normal)) : "");
  const alcance = w.alcance === "ranged" ? faixa(w.alcanceM) || "À distância"
    : [w.alcanceCorpoM ? metros(w.alcanceCorpoM) : w.propriedades.includes("reach") ? "3 m" : "1,5 m", w.arremessoM ? `arremesso ${faixa(w.arremessoM)}` : ""].filter(Boolean).join(" · ");
  return { dado: w.dano?.dado ?? "—", tipo: w.dano?.tipo ? DANO[w.dano.tipo] : "", duasMaos: w.danoDuasMaos?.dado ?? null, propriedades: [...w.propriedades.filter(p => p !== "monk").map(p => PROPRIEDADE[p] ?? p), ...(ehArmaDeMonge(itemId, w) ? ["arma de monge"] : [])], alcance };
}
export const formulaDano = (dado: string, bonus: number) => (dado === "—" ? (bonus > 0 ? String(bonus) : "—") : bonus ? `${dado}${sinal(bonus)}` : dado);

// ---------------------------------------------------------------- conjuração
export type FonteConjuracao = { chave: string; rotulo: string; atributo: Ability; cd: number; ataque: number };
const fonte = (chave: string, rotulo: string, atributo: Ability, sheet: CharacterSheet, nivel: number): FonteConjuracao => {
  const m = modificador(sheet.abilities[atributo]), p = bonusProficiencia(nivel);
  return { chave, rotulo, atributo, cd: 8 + p + m, ataque: p + m };
};
/** Atributo de conjuração de cada classe que conjura neste nível (a CD usa a proficiência do nível total). */
function fontesDasClasses(draft: CharacterDraft, sheet: CharacterSheet) {
  return visoes(draft).flatMap(v => {
    const c = class2014(v).data.spellcasting;
    return c && v.level >= c.startsAtLevel ? [{ visao: v, fonte: fonte(v.classId === draft.classId ? "classe" : `classe:${v.classId}`, label2014(v.classId), c.ability, sheet, draft.level) }] : [];
  });
}
/** Truques e magias raciais têm atributo próprio: Tiefling usa Carisma; o truque do Alto Elfo usa Inteligência. */
function fonteRacial(draft: CharacterDraft, sheet: CharacterSheet): FonteConjuracao | null {
  if (draft.raceId === "tiefling") return fonte("raca", `${label2014(draft.raceId)} (racial)`, "cha", sheet, draft.level);
  if (draft.raceId === "drow") return fonte("raca", `${label2014(draft.raceId)} (racial)`, "cha", sheet, draft.level);
  if (draft.raceId === "fairy") { const a = selected2014(draft, "racial-spell-ability")[0]; return fonte("raca", `${label2014(draft.raceId)} (racial)`, a === "wis" || a === "cha" ? a : "int", sheet, draft.level); }
  if (draft.raceId === "high-elf" || draft.raceId === "forest-gnome") return fonte("raca", `${label2014(draft.raceId)} (racial)`, "int", sheet, draft.level);
  return null;
}

export type MagiaDaFicha = { chave: string; magia: Spell2014; origem: string; fonte: FonteConjuracao | null; cdFixa?: number; ataqueFixo?: number; concedida?: Concedido };
/** Magias escolhidas, automáticas e concedidas, cada uma com a sua origem e o atributo que vale para ela. */
export function magiasDaFicha(draft: CharacterDraft, sheet: CharacterSheet, concedidos: readonly Concedido[] = []): MagiaDaFicha[] {
  const fontes = fontesDasClasses(draft, sheet), classe = fontes[0]?.fonte ?? null, raca = fonteRacial(draft, sheet);
  const mapa = new Map<string, { origens: Set<string>; racial: boolean }>();
  const add = (id: string, origem: string, racial = false) => { const x = mapa.get(id) ?? { origens: new Set<string>(), racial }; x.origens.add(origem); x.racial = x.racial && racial; mapa.set(id, x); };
  for (const c of choices2014(draft).filter(c => c.kind === "spell")) {
    const origem = semPrefixo(c.id) === "spells-prepared" ? "preparada" : semPrefixo(c.id).startsWith("spellbook-level-") ? "grimório" : semPrefixo(c.id) === "spells-known" ? (semPrefixo(c.id) === "spells-known" && (c.id.startsWith("mc:wizard:") || (!c.id.startsWith("mc:") && draft.classId === "wizard")) ? "grimório" : "conhecida") : semPrefixo(c.id) === "cantrips" ? "truque da classe" : c.id === "racial-cantrip" ? "raça" : "característica";
    for (const id of selected2014(draft, c.id)) add(id, origem, c.id === "racial-cantrip");
  }
  for (const id of magiasDoGrimorio2014(draft)) add(id, "grimório");
  const daClasse = new Set(automaticSpells2014(draft, false).map(m => m.id));
  const sempre = new Set(magiasSemprePreparadas2014(draft).map(m => m.id));
  for (const m of automaticSpells2014(draft)) {
    const racial = !daClasse.has(m.id) && magiasRaciais2014(draft).includes(m.id);
    add(m.id, racial ? "raça" : sempre.has(m.id) ? "sempre preparada" : "concedida pela classe", racial);
  }
  // cada magia usa o atributo da classe que a escolheu ou concedeu
  const daClasseDe = (id: string) => fontes.length < 2 ? null : fontes.find(f => f.visao.decisions.some(x => x.optionIds.includes(id)) || automaticSpells2014(f.visao, false).some(m => m.id === id))?.fonte ?? null;
  const escolhidas = [...mapa].flatMap(([id, x]) => { const magia = spells2014.find(s => s.id === id); return magia ? [{ chave: id, magia, origem: [...x.origens].join(", "), fonte: x.racial ? raca : daClasseDe(id) ?? classe ?? raca }] : []; });
  const extras = concedidos.filter(c => c.tipo === "magia").flatMap<MagiaDaFicha>(c => {
    const magia = spells2014.find(s => s.id === c.ref); if (!magia) return [];
    return [{ chave: c.id, magia, origem: c.origem, fonte: c.atributo ? fonte(`concedida:${c.atributo}`, c.origem, c.atributo, sheet, draft.level) : classe ?? raca, cdFixa: c.cd, ataqueFixo: c.ataque, concedida: c }];
  });
  return [...escolhidas, ...extras].sort((a, b) => a.magia.level - b.magia.level || a.magia.name.localeCompare(b.magia.name, "pt-BR"));
}

export type DadosDaMagia = { salvaguarda: string | null; ataque: boolean; dano: string | null; cura: string | null; alcance: string | null; duracao: string | null; tempo: string | null; consumo: string };
const TIPOS_DANO = "ácido|contundente|cortante|perfurante|fogo|ígneo|frio|gélido|elétrico|trovejante|necrótico|radiante|psíquico|energético|venenoso|veneno|força|trovão";
/** Lê da descrição cadastrada o que importa na mesa. O que o texto não informa fica de fora. */
export function dadosDaMagia(m: Spell2014): DadosDaMagia {
  const texto = m.description.replace(/(\d)O\b/g, "$10");   // "1d1O" (letra O no lugar do zero) na origem
  const antesDeCirculos = texto.split(/Em C[íi]rculos Superiores/i)[0];
  const salva = /salvaguarda de (Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma)/i.exec(antesDeCirculos);
  const dano = new RegExp(`(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?)(?: pontos)?(?: de)? dano(?:s)?(?: de)?(?: (${TIPOS_DANO}))?`, "i").exec(antesDeCirculos);
  const cura = /(?:recupera|recuperam|cura)[^.]*?(\d+d\d+(?:\s*\+\s*o modificador[^.,]*)?)/i.exec(antesDeCirculos);
  const parte = (rotulo: string) => m.details.split("·").map(x => x.trim()).find(x => x.startsWith(rotulo + ":"))?.slice(rotulo.length + 1).trim() ?? null;
  const partes = m.details.split("·").map(x => x.trim());
  return {
    salvaguarda: salva ? salva[1][0].toLocaleUpperCase("pt-BR") + salva[1].slice(1) : null,
    ataque: /ataque mágico/i.test(antesDeCirculos),
    dano: dano ? `${dano[1]} de dano${dano[2] ? ` (${dano[2].toLocaleLowerCase("pt-BR")})` : ""}` : null,
    cura: cura ? `cura ${cura[1].replace(/o modificador do seu atributo de conjuração/i, "o modificador de conjuração")}` : null,
    alcance: parte("Alcance"), duracao: parte("Duração"), tempo: partes.length > 1 ? tempoDeConjuracao(partes[1]) : null,
    consumo: m.level === 0 ? "Truque: não gasta espaço" : `Gasta um espaço de ${m.level}º círculo ou superior${m.ritual ? " (ou ritual)" : ""}`,
  };
}

// ---------------------------------------------------------------- características
export type OrigemCaracteristica = "Classe" | "Subclasse" | "Raça" | "Origem" | "Talento" | "Concedida";
export type Caracteristica = { chave: string; /** Chave do recurso que passou a vir junto deste cartão (mantém o favorito antigo). */ antes?: string; nome: string; origem: OrigemCaracteristica; detalheOrigem?: string; resumo: string; descricao: string; recursos: string[]; valores: string[]; acao: TipoAcao | null };

// ---------------------------------------------------------------- tipo de ação
export type TipoAcao = "acao" | "bonus" | "reacao" | "passiva" | "especial";
export const ROTULO_ACAO: Record<TipoAcao, string> = { acao: "Ação", bonus: "Ação bônus", reacao: "Reação", passiva: "Passiva", especial: "Especial" };
export const acaoDaCaracteristica = (id: string): TipoAcao => tipoDeUso(id);
/** Tempo de conjuração em português (a origem tem 14 magias com o valor técnico `bonus-action`). */
export const tempoDeConjuracao = (t: string) => (t === "bonus-action" ? "1 ação bônus" : t);
export const acaoDaMagia = (tempo: string | null): TipoAcao | null => (tempo === "1 ação" ? "acao" : tempo === "1 ação bônus" ? "bonus" : tempo === "1 reação" ? "reacao" : tempo ? "especial" : null);

/** Primeira frase da descrição cadastrada (sem inventar resumo). */
export function resumoDe(descricao: string): string {
  const limpo = descricao.replace(/\s+/g, " ").trim();
  if (!limpo) return "";
  const frase = /^.{20,200}?[.!?](?=\s|$)/.exec(limpo)?.[0] ?? limpo;
  return frase.length > 180 ? frase.slice(0, 177).replace(/\s+\S*$/, "") + "…" : frase;
}

const RECURSO_DE: [recurso: string, caracteristica: RegExp][] = [
  ["superiority-dice", /^(combat-superiority|maneuver-)/], ["tides-of-chaos", /^tides-of-chaos$/], ["fey-presence", /^fey-presence$/], ["misty-escape", /^misty-escape$/], ["dark-delirium", /^dark-delirium$/],
  ["entropic-ward", /^entropic-ward$/], ["illusory-self", /^illusory-self$/], ["portent", /^portent$/],
  ["arcane-ward", /^arcane-ward$/], ["benign-transposition", /^benign-transposition$/], ["third-eye", /^third-eye$/], ["shapechanger", /^shapechanger$/], ["master-transmuter", /^master-transmuter$/],
  ["rageCount", /^rage$/], ["kiPoints", /^ki$/], ["actionSurges", /^action-surge/], ["indomitableUses", /^indomitable-\d/], ["sorceryPoints", /^font-of-magic$/],
  ["second-wind", /^second-wind$/], ["lay-on-hands", /^lay-on-hands$/], ["divine-sense", /^divine-sense$/], ["channel-divinity", /^channel-divinity/], ["channelDivinityCharges", /^channel-divinity/],
  ["bardic-inspiration", /^bardic-inspiration/], ["wild-shape", /^wild-shape/], ["arcane-recovery", /^arcane-recovery$/], ["divine-intervention", /^divine-intervention$/], ["wrath-of-the-storm", /^wrath-of-the-storm$/], ["warding-flare", /^warding-flare$/], ["war-priest", /^war-priest$/], ["cleansing-touch", /^cleansing-touch$/], ["stroke-of-luck", /^stroke-of-luck$/], ["breath-weapon", /^breath-weapon$/], ["infernal-rebuke", /^infernal-legacy$/], ["infernal-darkness", /^infernal-legacy$/], ["drow-faerie-fire", /^drow-magic$/], ["drow-darkness", /^drow-magic$/], ["fairy-faerie-fire", /^fairy-magic$/], ["fairy-enlarge", /^fairy-magic$/], ["relentless-endurance", /^relentless-endurance$/],
];
const SOPRO: Record<string, [tipo: string, salvaguarda: Ability, area: string]> = {
  black: ["ácido", "dex", "linha de 1,5 m por 9 m"], blue: ["elétrico", "dex", "linha de 1,5 m por 9 m"], brass: ["fogo", "dex", "linha de 1,5 m por 9 m"], bronze: ["elétrico", "dex", "linha de 1,5 m por 9 m"], copper: ["ácido", "dex", "linha de 1,5 m por 9 m"],
  gold: ["fogo", "dex", "cone de 4,5 m"], green: ["veneno", "con", "cone de 4,5 m"], red: ["fogo", "dex", "cone de 4,5 m"], silver: ["frio", "con", "cone de 4,5 m"], white: ["frio", "con", "cone de 4,5 m"],
};
const porNivel = <T,>(nivel: number, faixas: [number, T][]) => [...faixas].reverse().find(([n]) => nivel >= n)![1];
/** Valores de jogo das características que têm número no SRD 2014. */
export function valoresDe(id: string, draft: CharacterDraft, sheet: CharacterSheet): string[] {
  const n = draft.level, p = bonusProficiencia(n), mod = (a: Ability) => modificador(sheet.abilities[a]);
  if (id === "second-wind") return [`Cura 1d10+${n}`, "Ação bônus"];
  if (id.startsWith("sneak-attack")) return [`Dano extra ${Math.ceil(n / 2)}d6`];
  if (id === "rage") return [`Dano corpo a corpo com Força +${porNivel(n, [[1, 2], [9, 3], [16, 4]])}`];
  if (id === "ki" || id === "stunning-strike") return [`CD ${8 + p + mod("wis")}${id === "stunning-strike" ? " · teste de resistência de Constituição" : " (efeitos de Chi)"}`];
  if (id === "martial-arts") return [`Dado marcial 1d${porNivel(n, [[1, 4], [5, 6], [11, 8], [17, 10]])}`];
  if (id === "lay-on-hands") return [`Reserva de cura: ${5 * nivelNaClasse(draft, "paladin")} PV`];
  if (id.startsWith("bardic-inspiration")) return [`Dado de inspiração 1d${porNivel(nivelNaClasse(draft, "bard"), [[1, 6], [5, 8], [10, 10], [15, 12]])}`];
  if (id === "divine-smite") return ["Dano radiante extra 2d8 (+1d8 por círculo acima do 1º, até 5d8)"];
  if (id === "channel-divinity-sacred-weapon") return [`+${Math.max(1, mod("cha"))} nas jogadas de ataque da arma escolhida`, "Duração: 1 minuto"];
  if (id === "channel-divinity-turn-the-unholy") return [`Salvaguarda de Sabedoria · CD ${8 + p + mod("cha")}`];
  if (id === "channel-divinity-turn-undead") return [`Salvaguarda de Sabedoria · CD ${8 + p + mod("wis")}`];
  if (id === "wrath-of-the-storm") return [`2d8 elétrico ou trovejante · Destreza CD ${8 + p + mod("wis")}`, "Reação"];
  if (id === "channel-divinity-destructive-wrath") return ["Dano elétrico ou trovejante máximo"];
  const mago = nivelNaClasse(draft, "wizard"), cdMago = 8 + p + mod("int");
  if (id === "arcane-ward") return [lerEstadoJogo(draft).protecao ? "Barreira criada" : "Barreira ainda não criada (crie ao conjurar uma abjuração de 1º círculo ou maior)", `Barreira: até ${Math.max(1, 2 * mago + mod("int"))} PV`, "Recupera 2 PV por círculo do espaço gasto em abjuração"];
  if (id === "sculpt-spells") return ["Protege 1 + círculo da magia criaturas (sem dano e sucesso automático)"];
  if (id === "empowered-evocation") return [`+${mod("int")} no dano de uma rolagem de magia de mago de evocação (uma vez por conjuração)`];
  if (id === "overchannel") { const n = lerEstadoJogo(draft).sobrecarga; return [n === 0 ? "Próximo uso: sem dano" : `Usada ${n}x: próximo uso causa ${n + 1}d12 necrótico por círculo`]; }
  if (id === "portent") { const v = lerEstadoJogo(draft).presagio; return [v.length ? `Dados guardados: ${v.join(", ")}` : "Sem dados guardados (role ou registre ao terminar o descanso longo)"]; }
  if (["hypnotic-gaze", "instinctive-charm", "command-undead", "alter-memories"].includes(id)) return [`CD das magias ${cdMago}`, ...(id === "alter-memories" ? [`Esquece ${Math.max(1, 1 + mod("cha"))} hora(s)`] : [])];
  if (id === "undead-thralls") return [`+${mago} PV máximos e +${p} no dano dos mortos-vivos criados`];
  if (id === "durable-summons") return ["30 PV temporários em cada invocado"];
  if (id === "divine-strike-tempest") return [`+${n >= 14 ? 2 : 1}d8 trovejante, uma vez por turno`];
  if (id === "breath-weapon") {
    const s = SOPRO[selected2014(draft, "dragon-ancestry")[0] ?? ""]; if (!s) return [];
    return [`${porNivel(n, [[1, 2], [6, 3], [11, 4], [16, 5]])}d6 de dano de ${s[0]}`, `Teste de resistência de ${rotuloAtributo(s[1])} · CD ${8 + p + mod("con")}`, s[2]];
  }
  return [];
}

/** Nome do recurso quando vem acompanhado de uma das escolhas. */
const NOME_NO_SINGULAR: Record<string, string> = {
  "fighter-fighting-style": "Estilo de Luta", "paladin-fighting-style": "Estilo de Luta", "ranger-fighting-style": "Estilo de Luta", "additional-fighting-style": "Estilo de Luta",
  "eldritch-invocations": "Invocação Mística", "metamagic-1": "Metamágica", "metamagic-2": "Metamágica", "metamagic-3": "Metamágica",
};
const nomeDaCaracteristica = (id: string) => (label2014(id) === id ? rotuloOpcao(id) : label2014(id));
/** Características de classe, subclasse, raça, origem, talentos e concedidas, sem repetições e ligadas aos recursos. */
export function caracteristicasDaFicha(draft: CharacterDraft, sheet: CharacterSheet, concedidos: readonly Concedido[] = []): Caracteristica[] {
  const daSubclasse = new Set(subclassFeatureIds2014(draft));
  const recursosDe = (id: string) => RECURSO_DE.filter(([r, re]) => r in sheet.resources && re.test(id)).map(([r]) => r);
  const usados = new Set<string>(), nomes = new Set<string>(), out: Caracteristica[] = [];
  // a própria escolha de subclasse (já no cabeçalho) não vira um cartão vazio
  const subclasse = selected2014(draft, "subclass")[0];
  // Escolhas de um recurso aparecem junto dele ("Estilo de Luta: Arquearia"). Proficiências, idiomas, inimigos, terrenos e a cor do
  // dragão não são habilidades próprias: as primeiras ficam em "Proficiências e idiomas"; as demais completam o nome do recurso.
  const escolhaDe = new Map<string, string>(), comEscolha = new Set<string>(), naoSaoCartao = new Set<string>();
  const complemento = (id: string) => selected2014(draft, id).map(label2014).join(", ");
  for (const c of choices2014(draft)) {
    const id = c.id.replace(/^mc:[^:]+:(?=srd51)/, ""), semClasse = c.id.replace(/^mc:[^:]+:/, "");
    if (c.kind === "proficiency" || c.kind === "language" || ["dragon-ancestry", "favored-enemy", "favored-terrain", "humanoid-types", "racial-ability-mode", "racial-spell-ability"].includes(semClasse))
      for (const o of selected2014(draft, c.id)) naoSaoCartao.add(o);
    else if (c.kind === "feature" && id.startsWith("srd51:feature/")) {
      const pai = id.slice(0, id.lastIndexOf(":"));
      for (const o of selected2014(draft, c.id)) if (o.startsWith("srd51:feature/")) { escolhaDe.set(o, pai); comEscolha.add(pai); }
    }
  }
  const comEscolhido = (id: string, nome: string) => {
    const pai = escolhaDe.get(id);
    if (pai) return `${NOME_NO_SINGULAR[shortId(pai)] ?? nomeDaCaracteristica(pai)}: ${nome.replace(/ \(tabela\)$/, "")}`;
    const curto = shortId(id);
    if (curto === "favored-enemy-1-type" && complemento("favored-enemy")) return `${nome}: ${complemento("favored-enemy")}`;
    if (curto === "natural-explorer-1-terrain-type" && complemento("favored-terrain")) return `${nome}: ${complemento("favored-terrain")}`;
    return nome;
  };
  const add = (c: Omit<Caracteristica, "resumo" | "recursos" | "acao"> & { id: string }) => {
    const { id, ...resto } = c, chaveNome = resto.nome.toLocaleLowerCase("pt-BR") + "|" + resto.descricao;
    if (nomes.has(chaveNome)) return;
    nomes.add(chaveNome);
    if (subclasse && !resto.descricao && !resto.valores.length && !recursosDe(id).length && resto.nome === label2014(subclasse)) return;
    if (ehProgressao(id) && !recursosDe(id).length) return;
    const recursos = recursosDe(id).filter(r => !usados.has(r)); recursos.forEach(r => usados.add(r));
    out.push({ ...resto, recursos, resumo: RESUMOS[id] ?? semNivel(resumoDe(resto.descricao)), acao: acaoDaCaracteristica(id) });
  };
  for (const f of sheet.features.filter(f => TALENTOS_2014[f])) add({ id: f, chave: f, nome: TALENTOS_2014[f][0], origem: "Talento", detalheOrigem: label2014(draft.raceId), descricao: TALENTOS_2014[f][1] + (TALENTOS_AUTOMATIZADOS.has(f) ? "" : "\n\nEfeitos não aplicados automaticamente: o mestre confere."), valores: [] });
  const dominio = magiasSemprePreparadas2014(draft);
  /** "Magias de Domínio" descreve o domínio escolhido, não o texto geral da classe. */
  const descricaoDe = (f: string) => /^(domain|oath)-spells-/.test(shortId(f)) && dominio.length
    ? `${label2014(selected2014(draft, "subclass")[0] ?? "")}: sempre preparadas, fora do limite de preparo.\n\n${dominio.map(m => `${m.level}º círculo — ${m.name}`).join("\n")}`
    : featureDescription2014(f);
  for (const f of semFaixasAntigas(sheet.features).filter(f => !TALENTOS_2014[f] && !naoSaoCartao.has(f) && !comEscolha.has(f))) add({ id: shortId(f), chave: f, antes: escolhaDe.get(f), nome: comEscolhido(f, nomeDaCaracteristica(f)), origem: daSubclasse.has(escolhaDe.get(f) ?? f) ? "Subclasse" : "Classe", detalheOrigem: label2014(draft.classId), descricao: descricaoDe(f), valores: valoresDe(shortId(f), draft, sheet) });
  for (const t of raceTraits2014(draft)) add({ id: t.index, chave: "raca:" + t.index, nome: t.index === "draconic-ancestry" && complemento("dragon-ancestry") ? `${t.name}: ${complemento("dragon-ancestry")}` : t.name, origem: "Raça", detalheOrigem: label2014(draft.raceId), descricao: t.desc.join("\n\n"), valores: valoresDe(t.index, draft, sheet) });
  const origem = origem2014(draft.backgroundId);
  const combinada = draft.backgroundId === "custom" ? selected2014(draft, "background-feature")[0]?.trim() : "";
  if (origem) add({ id: "origem", chave: "origem", nome: origem.caracteristica, origem: "Origem", detalheOrigem: origem.nome, descricao: combinada || origem.resumo, valores: [] });
  for (const c of concedidos.filter(c => c.tipo !== "magia"))
    add({ id: c.id, chave: c.id, nome: c.nome, origem: c.tipo === "talento" ? "Talento" : "Concedida", detalheOrigem: c.origem, descricao: c.descricao ?? "", valores: [c.cd != null ? `CD ${c.cd}${c.salvaguarda ? ` · teste de resistência de ${c.salvaguarda}` : ""}` : "", c.ataque != null ? `Ataque ${sinal(c.ataque)}` : "", c.efeito ?? ""].filter(Boolean) });
  return out;
}

export const rotuloPropriedadeDaArma = (p: string) => PROPRIEDADE[p] ?? p;
