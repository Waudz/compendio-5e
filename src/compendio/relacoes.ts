/** Relações tipadas. Cada par é gravado uma única vez; `a` é lido na página de origem e `b` na página de destino. */
export const RELACOES = [
  { kind: 'member', a: 'Integra', b: 'Membro' },
  { kind: 'leader', a: 'Líder de', b: 'Liderado por' },
  { kind: 'founder', a: 'Fundador de', b: 'Fundado por' },
  { kind: 'owner', a: 'Proprietário de', b: 'Proprietário' },
  { kind: 'former-owner', a: 'Antigo proprietário de', b: 'Antigo proprietário' },
  { kind: 'headquarters', a: 'Sede de', b: 'Sede' },
  { kind: 'located', a: 'Local superior', b: 'Contém' },
  { kind: 'resident', a: 'Reside em', b: 'Habitante' },
  { kind: 'represents', a: 'Representa', b: 'Descoberto como' },
  { kind: 'opens', a: 'Abre passagem para', b: 'Passagem aberta por' },
  { kind: 'originates', a: 'Nasceu em', b: 'Natural do local' },
  { kind: 'works', a: 'Trabalha em', b: 'Funcionário' },
  { kind: 'frequents', a: 'Frequenta', b: 'Frequentador' },
  { kind: 'governs', a: 'Governa', b: 'Governante' },
  { kind: 'ally', a: 'Aliado', b: 'Aliado' },
  { kind: 'enemy', a: 'Inimigo', b: 'Inimigo' },
  // entre pessoas: profissionais, de hierarquia, de família e sociais. "kind" nunca repete os de autoria (author, recipient, creator)
  { kind: 'employs', a: 'Empregador', b: 'Funcionário' },
  { kind: 'master', a: 'Mestre', b: 'Aprendiz' },
  { kind: 'mentor', a: 'Mentor', b: 'Discípulo' },
  { kind: 'bodyguard', a: 'Guarda-costas', b: 'Protegido' },
  { kind: 'creditor', a: 'Credor', b: 'Devedor' },
  { kind: 'trade', a: 'Parceiro comercial', b: 'Parceiro comercial' },
  { kind: 'superior', a: 'Superior', b: 'Subordinado' },
  { kind: 'leads', a: 'Líder', b: 'Seguidor' },
  { kind: 'captor', a: 'Captor', b: 'Prisioneiro' },
  { kind: 'parent', a: 'Pai/Mãe', b: 'Filho(a)' },
  { kind: 'sibling', a: 'Irmão(ã)', b: 'Irmão(ã)' },
  { kind: 'spouse', a: 'Cônjuge', b: 'Cônjuge' },
  { kind: 'uncle', a: 'Tio(a)', b: 'Sobrinho(a)' },
  { kind: 'grandparent', a: 'Avô/Avó', b: 'Neto(a)' },
  { kind: 'cousin', a: 'Primo(a)', b: 'Primo(a)' },
  { kind: 'friend', a: 'Amigo', b: 'Amigo' },
  { kind: 'rival', a: 'Rival', b: 'Rival' },
  { kind: 'acquaintance', a: 'Conhecido', b: 'Conhecido' },
  { kind: 'maker', a: 'Criador', b: 'Criação' },
  { kind: 'related', a: 'Relacionado', b: 'Relacionado' },
] as const;
export const GRUPOS_DE_RELACAO = ['Profissionais', 'Hierárquicas', 'Familiares', 'Sociais', 'Outras'] as const;
export type GrupoDeRelacao = (typeof GRUPOS_DE_RELACAO)[number];
const DO_GRUPO: Record<Exclude<GrupoDeRelacao, 'Outras'>, readonly string[]> = {
  Profissionais: ['works', 'employs', 'master', 'mentor', 'bodyguard', 'creditor', 'trade'],
  Hierárquicas: ['superior', 'leads', 'leader', 'governs', 'captor'],
  Familiares: ['parent', 'sibling', 'spouse', 'uncle', 'grandparent', 'cousin'],
  Sociais: ['friend', 'ally', 'rival', 'enemy', 'acquaintance'],
};
export const grupoDaRelacao = (kind: string): GrupoDeRelacao => GRUPOS_DE_RELACAO.find(g => g !== 'Outras' && DO_GRUPO[g].includes(kind)) ?? 'Outras';
export const PERSONALIZADA = 'custom';
/** Vínculos antigos gravaram nomes diferentes para a mesma relação: a leitura usa um só, sem regravar nada. */
const LEITURA: Record<string, Record<string, string>> = {
  originates: { Naturalidade: 'Nasceu em', 'Natural de': 'Natural do local' },
  resident: { Residência: 'Reside em' },
};
export const nomeDaRelacao = (kind: string, relation: string) => LEITURA[kind]?.[relation] ?? relation;

export const OPCOES_RELACAO: { valor: string; rotulo: string }[] = RELACOES.flatMap(r => [
  { valor: r.kind + ':a', rotulo: r.a },
  ...(r.a === r.b ? [] : [{ valor: r.kind + ':b', rotulo: r.b }]),
]);

const PESSOAS = ['npc', 'character', 'monster'], COISAS = ['item', 'discovery', 'catalog-item'];
/** Que categorias podem ser origem e destino de cada relação. Fora daqui, a relação não é oferecida. */
const COMPATIVEIS: Record<string, [string[] | null, string[] | null]> = {
  // liderança é um cargo de membro: "leader" continua só para ler vínculos antigos
  member: [PESSOAS, ['organization']], leader: [[], []], founder: [PESSOAS, ['organization', 'location']],
  works: [PESSOAS, ['location', 'organization']], frequents: [PESSOAS, ['location']], governs: [PESSOAS, ['location', 'organization']],
  ally: [[...PESSOAS, 'organization'], [...PESSOAS, 'organization']], enemy: [[...PESSOAS, 'organization'], [...PESSOAS, 'organization']],
  owner: [[...PESSOAS, 'organization'], [...COISAS, 'location']], 'former-owner': [[...PESSOAS, 'organization'], [...COISAS, 'location']],
  headquarters: [['location'], ['organization']], located: [['location', ...COISAS], ['location']], resident: [PESSOAS, ['location']],
  originates: [[...PESSOAS, ...COISAS], ['location']], represents: [COISAS, null], opens: [COISAS, ['location']], related: [null, null],
  employs: [PESSOAS, PESSOAS], master: [PESSOAS, PESSOAS], mentor: [PESSOAS, PESSOAS], bodyguard: [PESSOAS, PESSOAS],
  creditor: [[...PESSOAS, 'organization'], [...PESSOAS, 'organization']], trade: [[...PESSOAS, 'organization'], [...PESSOAS, 'organization']],
  superior: [PESSOAS, PESSOAS], leads: [PESSOAS, PESSOAS], captor: [[...PESSOAS, 'organization'], PESSOAS],
  parent: [PESSOAS, PESSOAS], sibling: [PESSOAS, PESSOAS], spouse: [PESSOAS, PESSOAS], uncle: [PESSOAS, PESSOAS], grandparent: [PESSOAS, PESSOAS], cousin: [PESSOAS, PESSOAS],
  friend: [PESSOAS, PESSOAS], rival: [[...PESSOAS, 'organization'], [...PESSOAS, 'organization']], acquaintance: [PESSOAS, PESSOAS],
  maker: [PESSOAS, [...PESSOAS, ...COISAS]],
};
/** Leitura própria quando a origem é um item ou uma descoberta. */
function rotulos(kind: string, a: string, b: string, origem?: string) {
  if (origem && COISAS.includes(origem)) {
    if (kind === 'originates') return { a: 'Originado em', b: 'Origem de' };
    if (kind === 'located') return { a: kind === 'located' && origem === 'discovery' ? 'Descoberta em' : 'Localizado em', b: kind === 'located' && origem === 'discovery' ? 'Local da descoberta' : 'Contém' };
  }
  return { a, b };
}
const cabe = (lista: string[] | null, categoria?: string) => !lista || !categoria || lista.includes(categoria);
/** Relações em que um cargo ou função em texto livre faz sentido. */
export const COM_CARGO: readonly string[] = ['member', 'founder', 'owner', ...DO_GRUPO.Profissionais, ...DO_GRUPO.Hierárquicas, PERSONALIZADA];
export const ESTABELECIMENTOS: readonly string[] = ['Taverna', 'Bar', 'Hospedaria', 'Loja', 'Oficina'];
/** O tipo do local limita as relações que ele aceita. Sem tipo, nada é limitado. */
export function relacaoCabeNoTipo(kind: string, tipo?: string): boolean {
  if (!tipo) return true;
  if (ESTABELECIMENTOS.includes(tipo)) return kind !== 'originates' && kind !== 'governs';
  if (tipo === 'Residência') return !['originates', 'governs', 'works', 'frequents'].includes(kind);
  return true;
}
const NIVEL: Record<string, number> = Object.fromEntries(([['Plano'], ['Mundo'], ['Continente'], ['Região', 'Reino', 'Ilha'], ['Floresta', 'Montanha', 'Rio', 'Lago', 'Deserto', 'Caverna'],
  ['Cidade', 'Vila', 'Aldeia', 'Povoado'], ['Bairro', 'Distrito'], ['Rua', 'Praça'], ['Taverna', 'Bar', 'Hospedaria', 'Loja', 'Oficina', 'Castelo', 'Fortaleza', 'Torre', 'Templo', 'Residência', 'Ruína', 'Masmorra', 'Acampamento', 'Esconderijo']] as const)
  .flatMap((tipos, nivel) => tipos.map(t => [t, nivel])));
// Sub-região fica entre a região e os locais naturais: cabe em região e em outra sub-região, e uma região nunca fica dentro dela.
NIVEL['Sub-região'] = 3.5;
/** Mesma regra do servidor (0024): locais naturais e construções cabem em qualquer lugar; o resto não pode ficar dentro de algo menor. */
export function podeConterLocal(superior?: string, contido?: string): boolean {
  const pai = superior ? NIVEL[superior] : undefined, filho = contido ? NIVEL[contido] : undefined;
  return pai === undefined || filho === undefined || filho === 4 || filho === 8 || pai <= filho;
}
/** Só as relações que fazem sentido entre a página atual e a escolhida (sem destino ainda, todas as da categoria atual). */
export function opcoesDeRelacao(atual?: string, alvo?: string, tipos: { atual?: string; alvo?: string } = {}): { valor: string; rotulo: string; grupo: GrupoDeRelacao }[] {
  const doLocal = atual === 'location' ? tipos.atual : alvo === 'location' ? tipos.alvo : undefined;
  return RELACOES.filter(r => relacaoCabeNoTipo(r.kind, doLocal)).flatMap(r => {
    const [origem, destino] = COMPATIVEIS[r.kind];
    // entre dois locais, a escala decide quem pode conter quem
    const escala = r.kind === 'located' && atual === 'location' && alvo === 'location';
    const ida = cabe(origem, atual) && cabe(destino, alvo) && (!escala || podeConterLocal(tipos.alvo, tipos.atual)), volta = cabe(destino, atual) && cabe(origem, alvo) && (!escala || podeConterLocal(tipos.atual, tipos.alvo));
    const grupo = grupoDaRelacao(r.kind);
    return [
      ...(ida ? [{ valor: r.kind + ':a', rotulo: rotulos(r.kind, r.a, r.b, atual).a, grupo }] : []),
      // relação igual dos dois lados tem uma opção só; se só a volta couber, ela representa as duas
      ...(volta && ((r.a as string) !== r.b || !ida) ? [{ valor: r.kind + ':b', rotulo: rotulos(r.kind, r.a, r.b, alvo).b, grupo }] : []),
    ];
  });
}

/** `valor` descreve a página atual em relação à escolhida. A leitura inversa troca origem e destino para não duplicar. */
export function montarRelacao(valor: string, atual: string, alvo: string, personalizada: { ida: string; volta: string }, categorias: { atual?: string; alvo?: string } = {}) {
  if (valor === PERSONALIZADA) {
    const ida = personalizada.ida.trim(), volta = personalizada.volta.trim() || ida;
    return ida ? { source: atual, target: alvo, kind: PERSONALIZADA, label: ida, inverse: volta } : null;
  }
  const [kind, lado] = valor.split(':');
  const r = RELACOES.find(x => x.kind === kind);
  if (!r) return null;
  const { a, b } = rotulos(r.kind, r.a, r.b, lado === 'b' ? categorias.alvo : categorias.atual);
  return lado === 'b' ? { source: alvo, target: atual, kind, label: a, inverse: b } : { source: atual, target: alvo, kind, label: a, inverse: b };
}

/** Agrupa pela leitura vista na página; "Habitante" abre a lista num local, pois tem seção própria. */
export function agruparVinculos<T extends { relation: string; title: string }>(links: readonly T[]): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const l of links) grupos.set(l.relation, [...(grupos.get(l.relation) ?? []), l]);
  return [...grupos].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([k, v]) => [k, [...v].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))]);
}

export type Vaga = { campo: string; rotulo: string; kind: string; outgoing: boolean };
/** Campos da carta que podem ser preenchidos por um vínculo tipado (`outgoing`: a página atual é a origem). */
export const VAGAS: Record<string, Vaga[]> = {
  npc: [
    { campo: 'birthplace', rotulo: 'Naturalidade', kind: 'originates', outgoing: true },
    { campo: 'residence', rotulo: 'Residência', kind: 'resident', outgoing: true },
  ],
  location: [{ campo: 'region', rotulo: 'Local superior', kind: 'located', outgoing: true }],
  organization: [{ campo: 'headquarters', rotulo: 'Sede', kind: 'headquarters', outgoing: false }],
};
export function separarVinculos<T extends { kind: string; outgoing: boolean }>(categoria: string, links: readonly T[]) {
  const vagas = (VAGAS[categoria] ?? []).map(v => ({ ...v, links: links.filter(l => l.kind === v.kind && l.outgoing === v.outgoing) })).filter(v => v.links.length);
  const usados = new Set(vagas.flatMap(v => v.links));
  return { vagas, demais: links.filter(l => !usados.has(l)) };
}

/** Vínculos de personagem com personagem (NPC, aventureiro, personagem-NPC): desligados por decisão de 15/12. Ligue para reativar a
 *  interface; as linhas arquivadas pela migração 0087 voltam com o rollback dela. Vínculo principal e locais não dependem disto. */
export const VINCULOS_ENTRE_PERSONAGENS = false;
export const ehCategoriaDePessoa = (c?: string) => c === 'npc' || c === 'character';
