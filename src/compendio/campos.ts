/** Campos narrativos opcionais (só o nome é obrigatório). Vínculos entre registros usam IDs na tabela de relações. */
import { Anchor, BookOpen, Castle, Earth, Globe, House, Landmark, Map as MapIcon, MapPinned, Mountain, Trees, Building2, Store, Waves } from 'lucide-react';
import type { CodexCategoria } from './conhecimento';
import { ROTULO_PESSOA } from './camposDePessoa';

export type Campo = { /** Autoria: apresentada e editada à parte. */ autoria?: boolean; id: string; label: string; long?: boolean; opcoes?: readonly string[]; ajuda?: string; /** Só é gravado com a 0026. */ banco0026?: boolean; /** No formulário só quando já está preenchido. */ sePreenchido?: boolean; /** Só o mestre vê e edita: nunca entra nas chaves liberáveis nem chega ao jogador. */ soMestre?: boolean; /** Fora do formulário; o valor antigo é preservado e continua visível a quem já o via. */ legado?: boolean };
import { TIPOS_DESCOBERTA } from './tiposDescoberta';
const historia: Campo = { id: 'history', label: ROTULO_PESSOA.history, long: true };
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
  historia,
];
export const TIPOS_LOCAL = ['Plano', 'Mundo', 'Continente', 'Região', 'Sub-região', 'Reino', 'Ilha', 'Floresta', 'Montanha', 'Rio', 'Lago', 'Deserto', 'Caverna', 'Cidade', 'Vila', 'Aldeia', 'Povoado', 'Bairro', 'Distrito', 'Rua', 'Praça', 'Taverna', 'Bar', 'Hospedaria', 'Loja', 'Oficina', 'Castelo', 'Fortaleza', 'Torre', 'Templo', 'Residência', 'Ruína', 'Masmorra', 'Acampamento', 'Esconderijo', 'Localidade', 'Estrada', 'Pântano', 'Cemitério', 'Ponte', 'Biblioteca', 'Porto', 'Fazenda', 'Prisão', 'Mina', 'Estabelecimento', 'Construção', 'Outro'] as const;
/** Escala geográfica, do mais abrangente ao menor, para ordenar o catálogo de Locais. Só reordena os tipos existentes (TIPOS_LOCAL); locais sem tipo ficam sempre por último. */
export const ESCALA_DOS_LOCAIS: readonly (typeof TIPOS_LOCAL)[number][] = ['Plano', 'Mundo', 'Continente', 'Região', 'Reino', 'Sub-região', 'Ilha', 'Deserto', 'Floresta', 'Montanha', 'Pântano', 'Rio', 'Lago', 'Cidade', 'Vila', 'Aldeia', 'Povoado', 'Localidade', 'Distrito', 'Bairro', 'Fazenda', 'Porto', 'Estrada', 'Rua', 'Praça', 'Ponte', 'Castelo', 'Fortaleza', 'Torre', 'Templo', 'Cemitério', 'Mina', 'Caverna', 'Ruína', 'Masmorra', 'Prisão', 'Acampamento', 'Esconderijo', 'Biblioteca', 'Estabelecimento', 'Taverna', 'Hospedaria', 'Bar', 'Loja', 'Oficina', 'Construção', 'Residência', 'Outro'];
export const posicaoNaEscala = (tipo?: string): number => { const i = tipo ? ESCALA_DOS_LOCAIS.indexOf(tipo as never) : -1; return i < 0 ? ESCALA_DOS_LOCAIS.length : i; };
/** Compara dois locais pela escala (maior primeiro; `menorPrimeiro` inverte só a escala); dentro do mesmo tipo, sempre A–Z. */
export const compararPorEscala = (a: { tipo?: string; nome: string }, b: { tipo?: string; nome: string }, menorPrimeiro = false) =>
  (posicaoNaEscala(a.tipo) === ESCALA_DOS_LOCAIS.length || posicaoNaEscala(b.tipo) === ESCALA_DOS_LOCAIS.length ? posicaoNaEscala(a.tipo) - posicaoNaEscala(b.tipo) : (posicaoNaEscala(a.tipo) - posicaoNaEscala(b.tipo)) * (menorPrimeiro ? -1 : 1)) || a.nome.localeCompare(b.nome, 'pt-BR');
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
    { id: 'publicName', label: ROTULO_PESSOA.publicName, ajuda: 'Como os outros jogadores veem este NPC. Você sempre vê o nome real. Vazio: a alcunha, ou "Pessoa desconhecida".' },
    { id: 'nickname', label: 'Alcunha' }, { id: 'race', label: ROTULO_PESSOA.race }, 
    { id: 'occupation', label: ROTULO_PESSOA.occupation }, { id: 'birthplace', label: ROTULO_PESSOA.birthplace }, { id: 'residence', label: ROTULO_PESSOA.residence }, { ...historia, sePreenchido: true },
    { id: 'tier', label: 'Categoria', opcoes: ['Recorrentes', 'Secundários', 'Reserva'], soMestre: true, ajuda: 'Só o mestre vê. Organiza a lista de NPCs.' },
    { id: 'summary', label: 'Resumo do mestre', long: true, soMestre: true, ajuda: 'Lembrete curto para a sessão. Nunca aparece para os jogadores.' },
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
    { legado: true, id: 'behavior', label: 'Comportamento', long: true }, { legado: true, id: 'diet', label: 'Alimentação', long: true }, { legado: true, id: 'society', label: 'Sociedade', long: true },
    { legado: true, id: 'capabilities', label: 'Capacidades conhecidas', long: true }, { legado: true, id: 'weaknesses', label: 'Fraquezas', long: true },
    { legado: true, id: 'defenses', label: 'Resistências e imunidades', long: true }, { legado: true, id: 'strategies', label: 'Estratégias conhecidas', long: true },
    { legado: true, id: 'sightings', label: 'Onde foi avistada', long: true }, { ...historia, legado: true },
  ],
};
const nomeConhecido: Campo = { id: 'knownName', label: 'Nome conhecido', banco0026: true, ajuda: 'Como os jogadores o chamam enquanto o nome verdadeiro está oculto.' };
const rumor: Campo = { id: 'rumor', label: 'Rumores', long: true, banco0026: true, ajuda: 'O que se comenta. É independente da descrição: nada é copiado dela.' };
export const CAMPOS = Object.fromEntries(Object.entries(CAMPOS_DA_CATEGORIA).map(([categoria, campos]) => [categoria, categoria === 'discovery' || categoria === 'item' ? campos : [categoria === 'npc' ? { ...nomeConhecido, sePreenchido: true } : categoria === 'monster' ? { ...nomeConhecido, label: 'Nome público', ajuda: 'Como os jogadores chamam esta criatura enquanto o nome verdadeiro está oculto.' } : nomeConhecido, categoria === 'npc' || categoria === 'location' ? { ...rumor, label: 'Rumores' } : rumor, ...campos]])) as Record<CodexCategoria, Campo[]>;

/** Linha do tipo no cartão de um local: "Estabelecimento em Julkuon" (o local superior vem do vínculo principal). Sem superior, só o tipo. */
export const tipoEmLugar = (tipo: string | undefined, superior: string | undefined) => {
  const t = tipo?.trim(), s = superior?.trim();
  return t && s ? `${t} em ${s}` : t || (s ? `Em ${s}` : "");
};
