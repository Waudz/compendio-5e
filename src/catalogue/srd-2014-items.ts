/** Catálogo canônico de itens SRD 5.1 (2014): carrega o arquivo de dados versionado, valida (Zod) e o expõe como
 * `RulesCatalogue`, o MESMO formato lido por Compêndio, criador, ficha e inventário. Sem rede e sem efeito colateral
 * além da validação única no primeiro uso.
 */
import dados from './data/srd-2014-items.json';
import textos from './data/srd-2014-item-descriptions.json';
import { itemDaCampanha } from './campanha';
import { textoEditorial } from './editorial';
import { itensDoCompendio, textosDoCompendio } from './itensDoCompendio';
import { parseItemCatalogueFile, type ItemCatalogueFile, type SrdItem } from './item-schema';
import type { ContentRef } from '../rules/content-registry';
import { validateRulesCatalogue, type RulesCatalogue } from '../rules/rules-catalogue';

import { categoriaDeExibicao, definirBuscaDeBase, nomeDaCategoria } from './categorias-de-item';
export const SRD_2014_SOURCE_ID = 'srd-2014';

const rotuloRaridade: Record<SrdItem['raridade'], string> = {
  mundano: 'Mundano', common: 'Comum', uncommon: 'Incomum', rare: 'Raro', 'very-rare': 'Muito raro', legendary: 'Lendário', artifact: 'Artefato',
};
export const rotuloPropriedade: Record<string, string> = {
  light: 'leve', monk: 'arma de monge', finesse: 'acuidade', thrown: 'arremesso', 'two-handed': 'duas mãos', versatile: 'versátil', ammunition: 'munição', loading: 'recarga', heavy: 'pesada', reach: 'alcance', special: 'especial',
};
export const rotuloRecarga = { amanhecer: 'ao amanhecer', curto: 'no descanso curto ou longo', longo: 'no descanso longo', nunca: 'não recupera' } as const;
export const rotuloAlvoDeModificador = { ac: 'CA', attacks: 'Jogadas de ataque', damage: 'Dano com armas', saves: 'Salvaguardas', initiative: 'Iniciativa', speed: 'Deslocamento (m)', passivePerception: 'Percepção passiva' } as const;
/** 2014: espada curta, ou arma simples corpo a corpo sem as propriedades pesada e duas mãos. A marca 'monk' vale para cópias da espada curta. */
export function ehArmaDeMonge(id: string, arma: NonNullable<SrdItem['arma']>): boolean {
  if (arma.alcance !== 'melee' || arma.propriedades.includes('two-handed') || arma.propriedades.includes('heavy')) return false;
  return arma.categoria === 'simple' || id === 'shortsword' || arma.propriedades.includes('monk');
}
const propriedadesVisiveis = (arma: NonNullable<SrdItem['arma']>) => arma.propriedades.filter(p => p !== 'monk').map(p => rotuloPropriedade[p]);
const sinalizado = (n: number) => (n > 0 ? `+${n}` : String(n));
const textoDosModificadores = (m: NonNullable<SrdItem['modificadores']>) => m.map(x => `${rotuloAlvoDeModificador[x.alvo]} ${sinalizado(x.valor)}`).join(', ');
const textoDasCargas = (c: NonNullable<SrdItem['cargas']>) => `${c.maximo}, ${rotuloRecarga[c.recarga]}${c.recupera && c.recarga !== 'nunca' ? ` (${c.recupera})` : ''}`;
const rotuloDano: Record<string, string> = { bludgeoning: 'contundente', piercing: 'perfurante', slashing: 'cortante' };
const rotuloArmadura: Record<string, string> = { light: 'leve', medium: 'média', heavy: 'pesada', shield: 'escudo' };
const moeda = { cp: 'PC', sp: 'PP', gp: 'PO' } as const;
const numero = (n: number) => String(n).replace('.', ',');
const inicialMaiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);
/** Valor de referência nas denominações da campanha ("50 PO"). Sem valor cadastrado, texto vazio (zero é um valor). */
export const formatarValor = (custo: SrdItem['custo']) => (custo ? `${numero(custo.v)} ${moeda[custo.u]}` : '');
const EM_COBRE = { cp: 1, sp: 10, gp: 100 } as const;
export const valorEmCobre = (custo: SrdItem['custo']) => (custo ? custo.v * EM_COBRE[custo.u] : null);

/** A descrição do item, de uma fonte só: o texto do SRD 5.1 adaptado em português; sem texto próprio no SRD, o resumo estruturado. */
export const descricaoDoItem = (item: SrdItem): string => textoEditorial('itens', item.id) ?? (textos.descricoes as Record<string, string>)[item.id] ?? textosDoCompendio[item.id] ?? describeItem(item);

/** Resumo em pt-BR derivado SOMENTE dos campos estruturados. */
export function describeItem(item: SrdItem): string {
  const partes: string[] = [(item.subtipo && item.categoria === 'arma' && item.arma ? 'Arma' : nomeDaCategoria(categoriaDeExibicao(item))) + (item.subtipo && item.categoria === 'arma' && item.arma ? ` ${item.arma.categoria === 'simple' ? 'simples' : 'marcial'} ${item.arma.alcance === 'melee' ? 'corpo a corpo' : 'à distância'}` : '')];
  if (item.arma?.dano) {
    const d = item.arma.dano; partes.push(`Dano ${d.dado}${d.tipo ? ' ' + rotuloDano[d.tipo] : ''}`);
    if (item.arma.danoDuasMaos) partes.push(`${item.arma.danoDuasMaos.dado} com duas mãos`);
  }
  if (item.arma && propriedadesVisiveis(item.arma).length) partes.push('Propriedades: ' + propriedadesVisiveis(item.arma).join(', '));
  if (item.arma && ehArmaDeMonge(item.id, item.arma)) partes.push('Arma de monge');
  if (item.arma?.bonus) partes.push(`Bônus mágico ${sinalizado(item.arma.bonus)} no ataque e no dano`);
  if (item.armadura) {
    const a = item.armadura;
    partes.push(a.categoria === 'shield' ? `+${a.ca} de CA` : `Armadura ${rotuloArmadura[a.categoria]}, CA ${a.ca}${a.somaDes ? ' + Des' + (a.maxDes != null ? ` (máx. ${a.maxDes})` : '') : ''}`);
    if (a.forMin) partes.push(`Força mínima ${a.forMin}`);
    if (a.furtividade) partes.push('Desvantagem em Furtividade');
    if (a.bonus) partes.push(`Bônus mágico ${sinalizado(a.bonus)} na CA`);
  }
  if (item.modificadores?.length) partes.push(`Modificadores: ${textoDosModificadores(item.modificadores)}`);
  if (item.cargas) partes.push(`Cargas: ${textoDasCargas(item.cargas)}`);
  if (item.consumivel) partes.push('Consumível');
  if (item.cura) partes.push(`Cura ${item.cura}`);
  if (item.pacote) partes.push(`${item.pacote.length} tipos de item`);
  if (item.raridade !== 'mundano') partes.push(`Raridade ${rotuloRaridade[item.raridade]}${item.sintonia ? ', requer sintonização' : ''}`);
  else if (item.sintonia) partes.push('Requer sintonização');
  if (item.custo) partes.push(`Custo ${numero(item.custo.v)} ${moeda[item.custo.u]}`);
  if (item.peso != null) partes.push(`Peso ${numero(item.peso)} kg`);
  if (item.lote) partes.push(`Vendido em lotes de ${item.lote}`);
  return partes.join('. ') + '.';
}

export const categoriaDoItemRotulo = (categoria: SrdItem['categoria']) => nomeDaCategoria(categoria);
export const raridadeRotulo = (raridade: SrdItem['raridade']) => rotuloRaridade[raridade];

/** Fatos estruturados do item como pares [rótulo, valor] em pt-BR, para a página de detalhes (mesma fonte do resumo). */
export function itemFacts(item: SrdItem): [string, string][] {
  const f: [string, string][] = [['Categoria', nomeDaCategoria(categoriaDeExibicao(item))], ['Raridade', rotuloRaridade[item.raridade] + (item.sintonia ? ' (requer sintonização)' : '')]];
  if (item.custo) f.push(['Custo', `${numero(item.custo.v)} ${moeda[item.custo.u]}`]);
  if (item.peso != null) f.push(['Peso', `${numero(item.peso)} kg`]);
  if (item.lote) f.push(['Lote', `${item.lote} unidades`]);
  if (item.arma) {
    f.push(['Tipo de arma', `${item.arma.categoria === 'simple' ? 'Simples' : 'Marcial'}, ${item.arma.alcance === 'melee' ? 'corpo a corpo' : 'à distância'}`]);
    if (item.arma.dano) f.push(['Dano', `${item.arma.dano.dado}${item.arma.dano.tipo ? ' ' + rotuloDano[item.arma.dano.tipo] : ''}${item.arma.danoDuasMaos ? ` (${item.arma.danoDuasMaos.dado} com duas mãos)` : ''}`]);
    if (propriedadesVisiveis(item.arma).length) f.push(['Propriedades', inicialMaiuscula(propriedadesVisiveis(item.arma).join(', '))]);
    if (ehArmaDeMonge(item.id, item.arma)) f.push(['Arma de monge', 'Sim']);
    if (item.arma.alcanceCorpoM) f.push(['Alcance corpo a corpo', `${numero(item.arma.alcanceCorpoM)} m`]);
    if (item.arma.bonus) f.push(['Bônus mágico', `${sinalizado(item.arma.bonus)} no ataque e no dano`]);
    if (item.arma.alcanceM) f.push(['Alcance', item.arma.alcanceM.longo ? `${numero(item.arma.alcanceM.normal)} m / ${numero(item.arma.alcanceM.longo)} m` : `${numero(item.arma.alcanceM.normal)} m`]);
    if (item.arma.arremessoM) f.push(['Arremesso', `${numero(item.arma.arremessoM.normal)} m / ${numero(item.arma.arremessoM.longo ?? item.arma.arremessoM.normal)} m`]);
  }
  if (item.armadura) {
    const a = item.armadura;
    f.push(['Classe de Armadura', a.categoria === 'shield' ? `+${a.ca}` : `${a.ca}${a.somaDes ? ' + Des' + (a.maxDes != null ? ` (máx. ${a.maxDes})` : '') : ''}`]);
    if (a.forMin) f.push(['Força mínima', String(a.forMin)]);
    if (a.furtividade) f.push(['Furtividade', 'Desvantagem']);
    if (a.bonus) f.push(['Bônus mágico', `${sinalizado(a.bonus)} na CA`]);
  }
  if (item.sintonia && item.sintoniaRequisito) f.push(['Requisito de sintonização', item.sintoniaRequisito]);
  if (item.modificadores?.length) f.push(['Modificadores', textoDosModificadores(item.modificadores)]);
  if (item.cargas) f.push(['Cargas', textoDasCargas(item.cargas)]);
  if (item.consumivel != null) f.push(['Consumível', item.consumivel ? 'Sim' : 'Não']);
  if (item.propriedadesEspeciais) f.push(['Propriedades especiais', item.propriedadesEspeciais]);
  if (item.cura) f.push(['Cura', item.cura]);
  if (item.velocidade) f.push(['Velocidade', `${numero(item.velocidade.v)} ${item.velocidade.u}`]);
  return f;
}

let arquivo: ItemCatalogueFile | undefined;
let catalogo: RulesCatalogue | undefined;
let porId: ReadonlyMap<string, SrdItem> | undefined;
let aliases: ReadonlyMap<string, string> | undefined;

/** Arquivo validado (Zod + referências entre itens). Erro de dados interrompe o carregamento. */
export function srdItemFile(): ItemCatalogueFile {
  return arquivo ??= parseItemCatalogueFile(dados);
}

let completo: readonly SrdItem[] | undefined;
/** Todos os itens do catálogo público: os do arquivo SRD e os acrescentados pelo Compêndio. */
export const itensDoCatalogo = (): readonly SrdItem[] => (completo ??= [...srdItemFile().items, ...itensDoCompendio]);

/** O catálogo canônico de itens: uma entrada e uma definição por item, na mesma revisão do arquivo. */
export function srdItemsCatalogue(): RulesCatalogue {
  if (catalogo) return catalogo;
  const file = srdItemFile();
  const todos = itensDoCatalogo();
  const entries = todos.map(item => ({ ref: srdItemRef(item.id), name: item.nome, ruleset: '5e-2014' as const }));
  const definitions = todos.map(item => ({ ref: srdItemRef(item.id), description: descricaoDoItem(item), data: Object.freeze({ ...item }) as Readonly<Record<string, unknown>> }));
  const built: RulesCatalogue = {
    registry: { sources: [{ id: file.source.id, origin: 'srd-2014', title: file.source.title, ruleset: '5e-2014', license: file.source.license }], entries },
    definitions,
  };
  validateRulesCatalogue(built);
  porId = new Map(todos.map(i => [i.id, i]));
  aliases = new Map(file.items.flatMap(i => (i.alias ?? []).map(a => [a, i.id] as const)));
  return catalogo = built;
}

export const srdItemRef = (id: string): ContentRef => ({ sourceId: SRD_2014_SOURCE_ID, kind: 'item', id, revision: srdItemFile().revision });

/** Dados estruturados de um item pelo ID (aceita o alias legado, ex.: `potion-of-healing`). `undefined` se não existir. */
export function srdItem(id: string): SrdItem | undefined {
  return itemDaCampanha(id)?.item ?? srdItemPadrao(id);
}
/** Qual definição dá os números do exemplar: a própria, quando tem arma ou armadura; senão a base mundana dele. */
export function idDasRegras(e: { itemId: string; baseItemId?: string }): string {
  const d = srdItem(e.itemId);
  if (d?.arma || d?.armadura) return e.itemId;
  // item de base fixa vale mesmo em exemplares antigos, sem a base gravada
  const base = e.baseItemId ?? d?.naoIdentificado?.baseId, b = base ? srdItem(base) : undefined;
  return b && (e.baseItemId || b.arma || b.armadura) ? base! : e.itemId;
}
/** O exemplar manda sobre a definição do catálogo (0054). */
export const exigeSintonia = (e: { itemId: string; sintonia?: boolean }): boolean => e.sintonia ?? !!srdItem(e.itemId)?.sintonia;

/** O item como as regras o enxergam: com base mundana, usa os números dela e o nome do próprio exemplar. `bonusMagico`: +1 a +3. */
export function itemParaRegras(e: { itemId: string; baseItemId?: string; sintonia?: boolean; attuned?: boolean }): (SrdItem & { bonusMagico?: number }) | undefined {
  const id = idDasRegras(e), d = srdItem(id), proprio = id === e.itemId ? undefined : srdItem(e.itemId);
  if (!d) return d;
  const doItem = exigeSintonia(e) && !e.attuned ? 0 : d.arma?.bonus ?? d.armadura?.bonus ?? 0;
  if (!proprio) return doItem ? { ...d, bonusMagico: doItem } : d;
  // exige sintonização e não está sintonizado: a arma ou armadura funciona, sem o bônus mágico
  const doExemplar = e.sintonia && !e.attuned ? 0 : Number(/^(?:weapon|armor|shield|ammunition)-([123])$/.exec(proprio.id)?.[1] ?? 0);
  const bonus = Math.max(doExemplar, doItem);
  return { ...d, nome: doExemplar ? `${d.nome} +${doExemplar}` : proprio.nome, ...(bonus ? { bonusMagico: bonus } : {}) };
}
definirBuscaDeBase(id => srdItemPadrao(id)?.categoria);
/** Somente o catálogo global, sem as definições da campanha. */
export function srdItemPadrao(id: string): SrdItem | undefined {
  srdItemsCatalogue();
  return porId!.get(aliases!.get(id) ?? id);
}
/** ID canônico de um ID ou alias; `undefined` se desconhecido. */
export function canonicalItemId(id: string): string | undefined { return srdItem(id)?.id; }
export const srdItemIds = (): ReadonlySet<string> => { srdItemsCatalogue(); return new Set(porId!.keys()); };
