/** Nome de cada categoria de item, num lugar só (o ícone está em `ui/iconesDeEntidade`). Os identificadores gravados não mudam;
 *  ser mágico e a raridade são propriedades à parte, não categorias. */
export const NOME_DA_CATEGORIA: Readonly<Record<string, string>> = {
  outro: 'Diversos', alimento: 'Alimentos e bebidas', tesouro: 'Objetos de valor', pocao: 'Poções', equipamento: 'Equipamentos',
  ferramenta: 'Ferramentas', mercadoria: 'Materiais', 'material-criatura': 'Materiais de criaturas', pergaminho: 'Pergaminhos', arma: 'Armas',
  armadura: 'Armaduras', missao: 'Itens de missão', escudo: 'Armaduras', municao: 'Equipamentos', foco: 'Equipamentos', kit: 'Equipamentos',
  pacote: 'Equipamentos', magico: 'Equipamentos', 'montaria-veiculo': 'Montarias e veículos',
};
export const nomeDaCategoria = (c: string): string => NOME_DA_CATEGORIA[c] ?? 'Diversos';
/** Itens maravilhosos que são arma ou armadura entram na categoria do que são. */
export const categoriaDeExibicao = (i: { categoria: string; arma?: unknown; armadura?: unknown; id?: string }): string =>
  i.categoria !== 'magico' ? i.categoria : i.arma || /^weapon-[123]$/.test(i.id ?? '') ? 'arma' : i.armadura || /^(armor|shield)-[123]$/.test(i.id ?? '') ? 'armadura' : 'equipamento';
/** As doze categorias que a mesa vê, na ordem dos filtros (montarias só vêm do catálogo). */
export const CATEGORIAS_DA_MESA = ['arma', 'armadura', 'equipamento', 'ferramenta', 'pocao', 'pergaminho', 'alimento', 'tesouro', 'mercadoria', 'material-criatura', 'missao', 'outro', 'montaria-veiculo'] as const;
/** Variações (escudo, munição, foco, kit, pacote e item maravilhoso) entram na categoria que a mesa vê. */
export const categoriaDaMesa = (i: { categoria: string; arma?: unknown; armadura?: unknown; id?: string }): string => {
  const c = categoriaDeExibicao(i);
  return c === 'escudo' ? 'armadura' : ['municao', 'foco', 'kit', 'pacote'].includes(c) ? 'equipamento' : c;
};
/** Nos formulários, as variações precisam de nome próprio para não repetir a mesma opção. */
export const opcaoDeCategoria = (c: string): string =>
  ({ escudo: 'Armaduras (escudo)', municao: 'Equipamentos (munição)', foco: 'Equipamentos (foco)', kit: 'Equipamentos (kit)', pacote: 'Equipamentos (pacote)', magico: 'Equipamentos (item maravilhoso)' } as Record<string, string>)[c] ?? nomeDaCategoria(c);
