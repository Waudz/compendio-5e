/** Campos narrativos opcionais (só o nome é obrigatório). Vínculos entre registros usam IDs na tabela de relações. */
import { Anchor, BookOpen, Castle, Earth, Globe, House, Landmark, Map as MapIcon, MapPinned, Mountain, Trees, Building2, Store, Waves } from 'lucide-react';
import type { CodexCategoria } from './conhecimento';

export type Campo = { /** Autoria: apresentada e editada à parte. */ autoria?: boolean; id: string; label: string; long?: boolean; opcoes?: readonly string[]; ajuda?: string; /** Só é gravado com a 0026. */ banco0026?: boolean; /** No formulário só quando já está preenchido. */ sePreenchido?: boolean; /** Fora do formulário; o valor antigo é preservado e continua visível a quem já o via. */ legado?: boolean };
import { TIPOS_DESCOBERTA } from './tiposDescoberta';
const historia: Campo = { id: 'history', label: 'História', long: true };
const descoberta: Campo[] = [
  { id: 'nickname', label: 'Nome provisório', ajuda: 'Como os jogadores a chamam enquanto o nome continua oculto.' },
  { id: 'type', label: 'Tipo de descoberta', opcoes: TIPOS_DESCOBERTA },
  // texto livre de autoria: o formulário tem um campo próprio, que aceita também um registro existente
  { autoria: true, sePreenchido: true, id: 'author', label: 'Escrito por' },
  { autoria: true, sePreenchido: true, id: 'recipient', label: 'Endereçado a' },
  { autoria: true, sePreenchido: true, id: 'creator', label: 'Criado por' },
  { sePreenchido: true, id: 'provisional', label: 'Descrição provisória', long: true },
  { sePreenchido: true, id: 'origin', label: 'Origem' },
  { sePreenchido: true, id: 'context', label: 'Contexto', long: true },
  { sePreenchido: true, id: 'purpose', label: 'Finalidade', long: true },
  { ...historia, sePreenchido: true },
];
export const TIPOS_LOCAL = ['Plano', 'Mundo', 'Continente', 'Região', 'Sub-região', 'Reino', 'Ilha', 'Floresta', 'Montanha', 'Rio', 'Lago', 'Deserto', 'Caverna', 'Cidade', 'Vila', 'Aldeia', 'Povoado', 'Bairro', 'Distrito', 'Rua', 'Praça', 'Taverna', 'Bar', 'Hospedaria', 'Loja', 'Oficina', 'Castelo', 'Fortaleza', 'Torre', 'Templo', 'Residência', 'Ruína', 'Masmorra', 'Acampamento', 'Esconderijo', 'Localidade', 'Estrada', 'Pântano', 'Cemitério', 'Ponte', 'Biblioteca', 'Porto', 'Fazenda', 'Prisão', 'Mina', 'Estabelecimento', 'Construção', 'Outro'] as const;
const TIPOS_SEM_INVENTARIO = new Set(['Mundo', 'Plano', 'Continente', 'Região', 'Sub-região', 'Reino', 'Cidade', 'Vila', 'Povoado', 'Localidade', 'Ilha', 'Aldeia', 'Bairro', 'Distrito']);
const TIPOS_SEM_COMERCIO = new Set(['Estrada', 'Floresta', 'Pântano', 'Montanha', 'Rio', 'Lago', 'Ponte', 'Cemitério', 'Ruína', 'Masmorra', 'Prisão', 'Deserto', 'Caverna', 'Rua', 'Praça', 'Acampamento', 'Esconderijo']);
export function capacidadesDoLocal(tipo?: string) {
  const canonico = tipo === 'Planeta' ? 'Mundo' : tipo === 'Plano de existência' ? 'Plano' : tipo;
  const inventario = !!canonico && (TIPOS_LOCAL as readonly string[]).includes(canonico) && !TIPOS_SEM_INVENTARIO.has(canonico);
  return { inventario, comercio: inventario && !TIPOS_SEM_COMERCIO.has(canonico!) };
}
const ICONES_LOCAL = new Map([
  ['Mundo', Globe], ['Planeta', Globe], ['Plano', Globe], ['Plano de existência', Globe],
  ['Continente', Earth], ['Região', MapIcon], ['Sub-região', MapPinned], ['Reino', Landmark], ['Ilha', MapIcon], ['Rio', Waves], ['Lago', Waves],
  ['Cidade', Building2], ['Vila', House], ['Povoado', House], ['Residência', House],
  ['Floresta', Trees], ['Montanha', Mountain], ['Fortaleza', Castle], ['Castelo', Castle],
  ['Biblioteca', BookOpen], ['Porto', Anchor], ['Estabelecimento', Store], ['Loja', Store],
]);
export const iconeDoLocal = (tipo?: string) => ICONES_LOCAL.get(tipo ?? '') ?? MapIcon;
const CAMPOS_DA_CATEGORIA: Record<CodexCategoria, Campo[]> = {
  npc: [
    { id: 'nickname', label: 'Alcunha' }, { id: 'race', label: 'Raça' }, 
    { id: 'occupation', label: 'Ocupação' }, { id: 'birthplace', label: 'Naturalidade' }, { id: 'residence', label: 'Residência' }, historia,
  ],
  // `map` (referência em texto) saiu da interface; valores antigos continuam guardados no registro.
  location: [
    { id: 'nickname', label: 'Nome alternativo' }, { id: 'type', label: 'Tipo de local', opcoes: TIPOS_LOCAL }, { id: 'region', label: 'Local superior' },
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
const nomeConhecido: Campo = { id: 'knownName', label: 'Nome conhecido', banco0026: true, ajuda: 'Como os jogadores o chamam enquanto o nome verdadeiro está oculto.' };
const rumor: Campo = { id: 'rumor', label: 'Rumores', long: true, banco0026: true, ajuda: 'O que se comenta. É independente da descrição: nada é copiado dela.' };
export const CAMPOS = Object.fromEntries(Object.entries(CAMPOS_DA_CATEGORIA).map(([categoria, campos]) => [categoria, categoria === 'discovery' || categoria === 'item' ? campos : [nomeConhecido, categoria === 'npc' || categoria === 'location' ? { ...rumor, label: 'Rumores' } : rumor, ...campos]])) as Record<CodexCategoria, Campo[]>;
