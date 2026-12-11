/** Quando uma ficha 2014 ainda está em criação: a mesma regra do criador, usada também pela lista de personagens. */
import type { CharacterDraft } from "../rules/character-domain";

const modern2014 = (d: CharacterDraft) => d.catalogueVersion === "character-srd-2014-v2";
/** Equipamento inicial da classe e da origem já confirmados (fichas de versão anterior não têm essa etapa). */
export const gruposCompletos = (d: CharacterDraft) => !modern2014(d) || (d.decisions.some(x => x.id === "equipment-accepted" && x.optionIds.includes("yes")) && d.decisions.some(x => x.id === "background-equipment" && x.optionIds.includes("accepted")));
/** Nenhum ponto de atributo gasto: todos ainda no valor inicial. */
export const semAtributos = (d: CharacterDraft) => d.abilityMethod !== "manual" && Object.values(d.baseAbilities).every(v => v === 8);
export const criacaoIncompleta = (sheet: { pending: string[] }, d: CharacterDraft) => modern2014(d) && (sheet.pending.length > 0 || !gruposCompletos(d) || semAtributos(d));
