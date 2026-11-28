/** Campos narrativos opcionais (só o nome é obrigatório). Vínculos entre registros usam IDs na tabela de relações. */
import type { CodexCategoria } from './conhecimento';

export type Campo = { id: string; label: string; long?: boolean; opcoes?: readonly string[]; ajuda?: string; /** Só é gravado com a 0026. */ banco0026?: boolean; /** Fora do formulário; o valor antigo é preservado e continua visível a quem já o via. */ legado?: boolean };
export const TIPOS_DESCOBERTA = ['Item', 'Mapa', 'Documento', 'Informação', 'Outra'] as const;
const historia: Campo = { id: 'history', label: 'História', long: true };
const descoberta: Campo[] = [
  { id: 'nickname', label: 'Nome provisório' },
  { id: 'provisional', label: 'Descrição provisória', long: true },
  { id: 'type', label: 'Tipo de descoberta', opcoes: TIPOS_DESCOBERTA },
  { id: 'origin', label: 'Origem' },
  { id: 'context', label: 'Contexto', long: true },
  { id: 'purpose', label: 'Finalidade', long: true },
  historia,
];
export const TIPOS_LOCAL = ['Plano', 'Mundo', 'Continente', 'Região', 'Reino', 'Ilha', 'Floresta', 'Montanha', 'Rio', 'Lago', 'Deserto', 'Caverna', 'Cidade', 'Vila', 'Aldeia', 'Povoado', 'Bairro', 'Distrito', 'Rua', 'Praça', 'Taverna', 'Bar', 'Hospedaria', 'Loja', 'Oficina', 'Castelo', 'Fortaleza', 'Torre', 'Templo', 'Residência', 'Ruína', 'Masmorra', 'Acampamento', 'Esconderijo', 'Outro'] as const;
const CAMPOS_DA_CATEGORIA: Record<CodexCategoria, Campo[]> = {
  npc: [
    { id: 'nickname', label: 'Alcunha' }, { id: 'race', label: 'Raça' }, 
    { id: 'occupation', label: 'Ocupação' }, { id: 'birthplace', label: 'Naturalidade' }, { id: 'residence', label: 'Residência' }, historia,
  ],
  // `map` (referência em texto) saiu da interface; valores antigos continuam guardados no registro.
  location: [
    { id: 'nickname', label: 'Nome alternativo' }, { id: 'type', label: 'Tipo de local', opcoes: TIPOS_LOCAL }, { id: 'region', label: 'Local superior / Região' },
    historia,
  ],
  organization: [
    { id: 'nickname', label: 'Nome alternativo' }, { id: 'type', label: 'Tipo' },
    { id: 'headquarters', label: 'Sede' },
    historia,
  ],
  discovery: descoberta,
  item: descoberta,
  // Bestiário é somente narrativo: estatísticas ficam na ficha técnica, que o jogador não recebe.
  monster: [
    { id: 'nickname', label: 'Alcunha' }, { legado: true, id: 'classification', label: 'Classificação narrativa' },
    { legado: true, id: 'appearance', label: 'Aparência', long: true }, { legado: true, id: 'habitat', label: 'Habitat', long: true },
    { legado: true, id: 'behavior', label: 'Comportamento', long: true }, { legado: true, id: 'diet', label: 'Alimentação', long: true },
    { legado: true, id: 'capabilities', label: 'Capacidades conhecidas', long: true }, { legado: true, id: 'weaknesses', label: 'Fraquezas', long: true },
    { legado: true, id: 'defenses', label: 'Resistências e imunidades', long: true }, { legado: true, id: 'strategies', label: 'Estratégias conhecidas', long: true },
    { legado: true, id: 'sightings', label: 'Onde foi avistada', long: true }, { ...historia, legado: true },
  ],
};
const nomeConhecido: Campo = { id: 'knownName', label: 'Nome conhecido', banco0026: true, ajuda: 'Como os jogadores chamam este registro enquanto o nome verdadeiro está oculto (ex.: só o primeiro nome).' };
const rumor: Campo = { id: 'rumor', label: 'Rumor', long: true, banco0026: true, ajuda: 'O que se comenta. É independente da descrição: nada é copiado dela.' };
export const CAMPOS = Object.fromEntries(Object.entries(CAMPOS_DA_CATEGORIA).map(([categoria, campos]) => [categoria, [nomeConhecido, rumor, ...campos]])) as Record<CodexCategoria, Campo[]>;
/** Filtro da categoria Descobertas, a partir apenas do que a projeção autorizada trouxe. */
export const FILTROS_DESCOBERTA = ['Todos', 'Itens', 'Mapas', 'Documentos', 'Informações', 'Outras'] as const;
export function filtroDaDescoberta(categoria: string, tipo?: string): string {
  const porTipo: Record<string, string> = { Item: 'Itens', Mapa: 'Mapas', Documento: 'Documentos', 'Informação': 'Informações', Outra: 'Outras' };
  return (tipo && porTipo[tipo]) || (categoria === 'item' ? 'Itens' : 'Outras');
}
