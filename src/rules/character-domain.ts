/** Experimental domain contract for 5e 2014. No persistence or Supabase writes. */
import { buildCharacter, type Abilities, type ClassDefinition, type Grant, type Option } from './character-build-pilot';
import { evaluateAdvancements, type Advancement } from './character-advancement';

export type StableChoice = { id: string; optionIds: string[] };
export type ChoiceDefinition = { id: string; count: number; options: { id: string; grants: Grant[] }[] };
export type CatalogOption = Omit<Option, 'choices'> & { choices?: ChoiceDefinition[] };
export type InventoryEntry = { id: string; itemId: string; quantity: number; equipped: boolean; origin: 'starting' | 'acquired'; customName?: string;
  /** Base mundana de um item mágico: ataque, dano e CA continuam valendo (0027). */ baseItemId?: string;
  /** Aparência própria: imagem da galeria do item da campanha (0035); nunca altera o item do catálogo. */ imageId?: string;
  /** Marca do exemplar ligado a uma Descoberta; viaja com a instância (0027). */ objectId?: string;
  /** Este exemplar exige (ou deixa de exigir) sintonização, no lugar da definição do catálogo; só o mestre muda (0054). */ sintonia?: boolean;
  /** Raridade e efeitos mecânicos deste exemplar (0054). */ raridade?: import('../catalogue/item-schema').SrdItem['raridade']; efeitos?: string;
  /** Sintonizado com ESTE personagem; só muda pela operação própria (0027). */ attuned?: boolean;
  /** Item criado pelo jogador sobre o objeto de origem (ver `itens/proprio`). */ proprio?: import('../itens/proprio').DadosProprios; description?: string };
export type CharacterDraft = {
  id: string; name: string; ruleset: '5e-2014'; catalogueVersion: string;
  baseAbilities: Abilities; raceId: string; backgroundId: string; classId: string;
  level: number; decisions: StableChoice[]; hpRolls?: number[];
  /** Multiclasse: a classe de cada nível, do 1º ao atual (ausente = classe única). Ver `criador/classes-do-personagem`. */
  classesPorNivel?: string[];
  inventory: InventoryEntry[]; currentHp: number; temporaryHp: number;
  spentResources: Record<string, number>;
  currency?: { cp: number; sp: number; gp: number; ep?: number; pp?: number };
  /** Alcunha (independente do nome). */
  nickname?: string;
  /** Como o personagem aparece (ver `rules/nome-exibicao`). Ausente = só o nome. */ nameDisplay?: 'alias' | 'both';
  /** Criação em andamento: o que o jogador ainda não escolheu (o motor usa um valor provisório, a interface não mostra). */ aEscolher?: ('raca' | 'classe' | 'origem')[];
  /** Retrato único do personagem (https): ficha, Início, Compêndio, Iniciativa e Encontros usam a mesma imagem. */
  portrait?: string;
  /** Nomes em português de raça e classe no momento da gravação: o servidor os usa na apresentação pública. */
  publicLabels?: { race: string; characterClass: string };
  /** História e personalidade, escritas pelo jogador (ficha privada). */
  /** PV máximo calculado pelo aplicativo, para operações de outro personagem (cura). */ pvMaximo?: number;
 story?: { /** Descrição guardada enquanto não é publicada. */ descricao?: string; /** Local do Compêndio escolhido; o texto ao lado é a reserva se ele deixar de ser visível. */ naturalidadeLocal?:string; residenciaLocal?:string; idade?:string; ocupacao?:string; naturalidade?:string; residencia?:string; observacoes?:string; personalidade?: string; ideais?: string; vinculos?: string; defeitos?: string; historia?: string };
  /** Subclasses cadastradas pela mesa para este personagem (ver `criador/subclasses-proprias`). */
  subclassesProprias?: import('../criador/subclasses-proprias').SubclassePropria[];
  /** Estado de jogo (condições, inspiração, morte, modificadores temporários...), lido por `ficha/estadoJogo.ts`. */
  play?: unknown;
  abilityMethod?: 'point-buy' | 'standard-array' | 'manual';
  previousRulesDraft?: Omit<CharacterDraft, 'previousRulesDraft'>;
};
export type CharacterCatalog = {
  version: string; races: Record<string, CatalogOption>;
  backgrounds: Record<string, CatalogOption>; classes: Record<string, ClassDefinition>;
  advancements?: Record<string, Advancement[]>;
};
export type CharacterSheet = {
  draft: CharacterDraft;
  abilities: Abilities; maxHp: number; currentHp: number; temporaryHp: number;
  skills: string[]; languages: string[]; features: string[];
  resources: Record<string, { maximum: number | null; spent: number; remaining: number | null }>;
  inventory: InventoryEntry[]; pending: string[]; provenance: Grant[];
};
function validateInventory(entries: InventoryEntry[]): void {
  const ids = new Set<string>();
  for (const entry of entries) {
    if (!entry.id || !entry.itemId || ids.has(entry.id) || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0)
      throw new Error('Invalid inventory entry');
    ids.add(entry.id);
  }
}
export function createCharacterSheet(draft: CharacterDraft, catalog: CharacterCatalog): CharacterSheet {
  if (draft.ruleset !== '5e-2014') throw new Error('Unsupported ruleset');
  if (draft.catalogueVersion !== catalog.version) throw new Error('Catalogue version mismatch');
  if (!draft.id.trim() || !draft.name.trim()) throw new Error('Character identity required');
  const race = catalog.races[draft.raceId], background = catalog.backgrounds[draft.backgroundId], classDef = catalog.classes[draft.classId];
  if (!race || !background || !classDef) throw new Error('Unknown character option');
  // Reject corrupted or imported ability scores before arithmetic can propagate NaN/Infinity.
  const abilityKeys = ['str','dex','con','int','wis','cha'] as const;
  if (!draft.baseAbilities || abilityKeys.some(key =>
    !Number.isSafeInteger(draft.baseAbilities[key]) || draft.baseAbilities[key] < 1 || draft.baseAbilities[key] > 30))
    throw new Error('Invalid base ability scores');
  validateInventory(draft.inventory);
  if (draft.catalogueVersion === 'character-srd-2014-v2' && draft.currency && Object.values(draft.currency).some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error("Invalid character currency");
  if (!Number.isSafeInteger(draft.currentHp) || draft.currentHp < 0 || !Number.isSafeInteger(draft.temporaryHp) || draft.temporaryHp < 0)
    throw new Error('Invalid hit points');
  const pending: string[] = [];
  const decisionIds = new Set<string>();
  for (const decision of draft.decisions) {
    if (decisionIds.has(decision.id)) throw new Error('Duplicate decision ID');
    decisionIds.add(decision.id);
  }
  const seen = new Set<string>();
  for (const option of [race, background]) for (const choice of option.choices ?? []) {
    if (seen.has(choice.id)) throw new Error('Duplicate choice ID');
    seen.add(choice.id);
  }
  const classAdvancements = catalog.advancements?.[draft.classId] ?? [];
  const classChoices = new Set(classAdvancements.flatMap(a => (a.choices ?? []).map(choice => choice.id)));
  for (const decision of draft.decisions) if (!seen.has(decision.id) && !classChoices.has(decision.id)) pending.push('unknown-choice:' + decision.id);
  const grantedChoices: Grant[] = [];
  for (const option of [race, background]) for (const choice of option.choices ?? []) {
    const decision = draft.decisions.find(d => d.id === choice.id);
    if (!decision || decision.optionIds.length !== choice.count || new Set(decision.optionIds).size !== decision.optionIds.length ||
      decision.optionIds.some(id => !choice.options.some(o => o.id === id))) {
      pending.push(choice.id); continue;
    }
    for (const id of decision.optionIds) grantedChoices.push(...choice.options.find(o => o.id === id)!.grants);
  }
  // Class advancement is evaluated separately from level grants; never include the same grant in both catalogues.
  // Reject duplicate automatic grants before calculating the sheet. A class feature must
  // have exactly one catalogue owner: the level table OR the advancement table.
  // Selected options are intentionally excluded: distinct choices can legitimately
  // grant the same proficiency, which is deduplicated by the sheet's semantics.
  const automaticGrantKeys = new Set<string>();
  for (const classLevel of classDef.levels) for (const grant of classLevel.grants) {
    const key = JSON.stringify(grant);
    if (automaticGrantKeys.has(key)) {
      // Repeated level resources can represent a replacement of the maximum;
      // the legacy pilot currently relies on last-write-wins for those values.
      if (grant.type !== 'resource') throw new Error('Duplicate automatic class grant');
    }
    automaticGrantKeys.add(key);
  }
  for (const entry of classAdvancements) for (const grant of entry.grants) {
    const key = JSON.stringify(grant);
    if (automaticGrantKeys.has(key)) throw new Error('Duplicate automatic class grant');
    automaticGrantKeys.add(key);
  }
  const advancement = evaluateAdvancements(classAdvancements, draft.level,
    draft.decisions.filter(d => classChoices.has(d.id)).map(d => ({ choiceId: d.id, optionIds: d.optionIds })));
  pending.push(...advancement.pending);
  // Choices are evaluated as grant packages; never depend on array positions.
  const evaluated = buildCharacter({
    baseAbilities: draft.baseAbilities,
    race: { id: race.id, grants: [...race.grants, ...grantedChoices, ...advancement.grants] },
    background: { id: background.id, grants: background.grants },
    classDef, level: draft.level, selected: {}, hpRolls: draft.hpRolls
  });
  if (draft.currentHp > evaluated.maxHp) throw new Error('Current HP exceeds maximum');
  const resources: CharacterSheet['resources'] = {};
  for (const [name, maximum] of Object.entries(evaluated.resources)) {
    const spent = draft.spentResources[name] ?? 0;
    if (!Number.isSafeInteger(spent) || spent < 0 || (maximum !== null && spent > maximum))
      throw new Error('Invalid resource spending');
    resources[name] = { maximum, spent, remaining: maximum === null ? null : maximum - spent };
  }
  for (const [name, spent] of Object.entries(draft.spentResources))
    if (!(name in resources) || !Number.isSafeInteger(spent) || spent < 0) throw new Error('Unknown spent resource');
  const inventory = draft.inventory.map(entry => ({ ...entry }));
  // Starting equipment is only a proposal; once accepted, inventory is the source of truth.
  return {
    draft: { ...draft, baseAbilities: { ...draft.baseAbilities }, inventory, decisions: draft.decisions.map(d => ({ id: d.id, optionIds: [...d.optionIds] })),
      spentResources: { ...draft.spentResources }, hpRolls: draft.hpRolls ? [...draft.hpRolls] : undefined },
    abilities: evaluated.abilities, maxHp: evaluated.maxHp, currentHp: draft.currentHp, temporaryHp: draft.temporaryHp,
    skills: evaluated.skills, languages: evaluated.languages, features: evaluated.features,
    resources, inventory, pending, provenance: evaluated.provenance
  };
}
export function applyInventoryChange(draft: CharacterDraft, itemId: string, delta: number): CharacterDraft {
  if (!itemId.trim() || !Number.isSafeInteger(delta) || delta === 0) throw new Error('Invalid quantity change');
  const entries = draft.inventory.map(entry => ({ ...entry }));
  const existing = entries.find(entry => entry.itemId === itemId && entry.origin === 'acquired' && !entry.equipped);
  if (!existing && delta < 0) throw new Error('Not enough acquired items');
  if (existing) {
    const next = existing.quantity + delta;
    if (!Number.isSafeInteger(next) || next < 0) throw new Error('Not enough acquired items');
    if (next === 0) entries.splice(entries.indexOf(existing), 1);
    else existing.quantity = next;
  } else entries.push({ id: 'acquired:' + itemId, itemId, quantity: delta, equipped: false, origin: 'acquired' });
  validateInventory(entries);
  return { ...draft, inventory: entries };
}

/** Adds an independently tracked inventory instance. The caller supplies an opaque stable
 * instance ID generated by the persistence/application boundary (not from the item name).
 * Item definitions remain in the versioned Compendium catalogue.
 */
export function addInventoryInstance(draft: CharacterDraft, entry: InventoryEntry): CharacterDraft {
  if (!entry.id.trim() || !entry.itemId.trim()) throw new Error('Inventory instance and item IDs required');
  const inventory = [...draft.inventory.map(existing => ({...existing})), {...entry}];
  validateInventory(inventory);
  return {...draft, inventory};
}
/** Updates a specific instance, not all copies of the same catalogue item. */
export function changeInventoryInstanceQuantity(draft: CharacterDraft, instanceId: string, delta: number): CharacterDraft {
  if (!instanceId.trim() || !Number.isSafeInteger(delta) || delta === 0)
    throw new Error('Invalid inventory instance change');
  const inventory = draft.inventory.map(entry => ({...entry}));
  const index = inventory.findIndex(entry => entry.id === instanceId);
  if (index < 0) throw new Error('Unknown inventory instance');
  const quantity = inventory[index].quantity + delta;
  if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('Invalid inventory quantity');
  if (quantity === 0) inventory.splice(index,1);
  else inventory[index].quantity = quantity;
  validateInventory(inventory);
  return {...draft, inventory};
}
