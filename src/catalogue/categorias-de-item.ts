/** Nome de cada categoria de item, num lugar só (o ícone está em `ui/iconesDeEntidade`). Os identificadores gravados não mudam;
 *  ser mágico e a raridade são propriedades à parte, não categorias. */
export const NOME_DA_CATEGORIA: Readonly<Record<string, string>> = {
  outro: 'Diversos', alimento: 'Alimentos e bebidas', tesouro: 'Objetos de valor', pocao: 'Poções', equipamento: 'Equipamentos',
  ferramenta: 'Ferramentas', mercadoria: 'Materiais', 'material-criatura': 'Materiais de criaturas', pergaminho: 'Pergaminhos', arma: 'Armas',
  armadura: 'Armaduras', missao: 'Itens de missão', escudo: 'Armaduras', municao: 'Equipamentos', foco: 'Equipamentos', kit: 'Equipamentos',
  pacote: 'Equipamentos', magico: 'Equipamentos', 'montaria-veiculo': 'Montarias e veículos',
};
export const nomeDaCategoria = (c: string): string => NOME_DA_CATEGORIA[c] ?? 'Diversos';
type Classificavel = { categoria: string; arma?: unknown; armadura?: unknown; id?: string; naoIdentificado?: { baseId?: string; bases?: readonly string[] } };
let categoriaDaBase: (id: string) => string | undefined = () => undefined;
/** O catálogo informa a categoria da base mundana (adaga, cota de malha...) sem criar dependência circular. */
export const definirBuscaDeBase = (f: (id: string) => string | undefined) => { categoriaDaBase = f; };
/** Itens maravilhosos que são arma ou armadura entram na categoria do que são. */
export const categoriaDeExibicao = (i: Classificavel): string => {
  if (i.categoria !== 'magico') return i.categoria;
  const base = i.naoIdentificado?.baseId ?? i.naoIdentificado?.bases?.[0], c = base ? categoriaDaBase(base) : undefined;
  if (i.arma || c === 'arma' || /^weapon-[123]$/.test(i.id ?? '')) return 'arma';
  return i.armadura || c === 'armadura' || c === 'escudo' || /^(armor|shield)-[123]$/.test(i.id ?? '') ? 'armadura' : 'equipamento';
};
/** As doze categorias que a mesa vê, na ordem dos filtros (montarias só vêm do catálogo). */
export const CATEGORIAS_DA_MESA = ['arma', 'armadura', 'equipamento', 'ferramenta', 'pocao', 'pergaminho', 'alimento', 'tesouro', 'mercadoria', 'material-criatura', 'missao', 'outro', 'montaria-veiculo'] as const;
/** Variações (escudo, munição, foco, kit, pacote e item maravilhoso) entram na categoria que a mesa vê. */
export const categoriaDaMesa = (i: Classificavel): string => {
  const c = categoriaDeExibicao(i);
  return c === 'escudo' ? 'armadura' : ['municao', 'foco', 'kit', 'pacote'].includes(c) ? 'equipamento' : c;
};
/** Nos formulários, as variações precisam de nome próprio para não repetir a mesma opção. */
export const opcaoDeCategoria = (c: string): string =>
  ({ escudo: 'Armaduras (escudo)', municao: 'Equipamentos (munição)', foco: 'Equipamentos (foco)', kit: 'Equipamentos (kit)', pacote: 'Equipamentos (pacote)', magico: 'Equipamentos (item maravilhoso)' } as Record<string, string>)[c] ?? nomeDaCategoria(c);

/** Venenos colhidos de criaturas: seguem venenos (mercadoria), mas contam como itens de criatura na separação do catálogo. */
const VENENOS_DE_CRIATURA = new Set(['veneno-veneno-de-serpente', 'veneno-veneno-de-wyvern', 'veneno-veneno-de-verme-purpura', 'veneno-muco-de-rastejador']);
/** Item de criatura: o material colhido (categoria própria) ou um veneno extraído de uma criatura. Os demais são itens comuns. */
export const ehItemDeCriatura = (i: { id?: string; categoria: string }): boolean => i.categoria === 'material-criatura' || VENENOS_DE_CRIATURA.has(i.id ?? '');
