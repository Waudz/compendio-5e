/** Pacote editorial: o que vai para a produção de textos e como o que volta é conferido. Só lógica; arquivos ficam no script. */
import dados from '../../criador/data/character-2014.json';
import '../../criador/dominios-extra';
import monstros from '../sistemas/dnd5e-2014/data/monstros.json';
import magias from '../sistemas/dnd5e-2014/data/magias.json';
import { carregarNarrativas } from '../sistemas/dnd5e-2014/narrativas';
import { origemDaHabilidade } from '../sistemas/dnd5e-2014/origens-habilidades';
import { itemFacts, srdItemFile, describeItem } from '../srd-2014-items';
import descricoesDeItens from '../data/srd-2014-item-descriptions.json';
import { ORIGENS_2014 } from '../../criador/origens-2014';
import { label2014, nomeDoTraco2014, textoDoTraco2014 } from '../../criador/regras-2014';
import { CONDICOES_5E, CONDICOES_TEXTO } from '../../rules/condicoes-5e';
import { textoEditorial, type Sobreposicao } from './index';

export const CATEGORIAS = ['criaturas', 'itens', 'magias', 'racas', 'classes', 'origens', 'habilidades', 'regras'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export type Estado = 'concluido' | 'incompleto' | 'sem-conteudo' | 'revisar';
export type Campos = Record<string, string | Record<string, string>>;
export type Registro = {
  id: string; nome: string; nomeOriginal?: string; classificacao: string; fonte: string;
  estado: Estado; camposPendentes: string[];
  /** Somente leitura. */ referencia: unknown;
  /** Único trecho que pode ser alterado. */ campos: Campos;
  /** Marca do texto no momento da exportação, para detectar alteração posterior. Somente leitura. */ base: string;
};
export type Arquivo = { categoria: Categoria; commit: string; lote: number; registros: Registro[] };

const ordenado = (v: unknown): unknown => Array.isArray(v) ? v.map(ordenado)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenado(x)])) : v;
const igual = (a: unknown, b: unknown) => JSON.stringify(ordenado(a)) === JSON.stringify(ordenado(b));
export const marca = (campos: Campos) => {
  let a = 0x811c9dc5, b = 0x01000193;
  for (const c of JSON.stringify(ordenado(campos))) { a = Math.imul(a ^ c.codePointAt(0)!, 0x01000193); b = Math.imul(b ^ c.codePointAt(0)!, 0x5bd1e995); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
};
const SRD = 'SRD 5.1 (CC BY 4.0)';
const AUTORAL = 'Texto autoral do Compêndio sobre dados do SRD 5.1';
const INGLES = /(?<!\p{L})(the|you|your|with|and|of)(?!\p{L})/iu;
const avaliar = (texto: string): Estado => !texto.trim() ? 'sem-conteudo' : INGLES.test(texto) ? 'revisar' : 'concluido';
const registro = (r: Omit<Registro, 'base' | 'camposPendentes' | 'estado'> & { estado?: Estado; camposPendentes?: string[] }): Registro => {
  const vazios = Object.entries(r.campos).filter(([, v]) => typeof v === 'string' ? !v.trim() : Object.values(v).some(x => !x.trim())).map(([k]) => k);
  const textos = Object.values(r.campos).flatMap(v => typeof v === 'string' ? [v] : Object.values(v));
  const estado = r.estado ?? (textos.every(t => !t.trim()) ? 'sem-conteudo' : vazios.length ? 'incompleto' : 'concluido');
  return { ...r, estado, camposPendentes: r.camposPendentes ?? (estado === 'concluido' ? [] : vazios.length ? vazios : Object.keys(r.campos)), base: marca(r.campos) };
};

type Habilidade = { n: string; en?: string; t?: string; orig?: string };
type Monstro = { id: string; en: string; nome: string; tipo: string; tamanho: string; nd: number; tendencia: string; idiomas: string; ambientes: string[]; tracos: Habilidade[]; acoes: Habilidade[] };

async function criaturas(): Promise<Registro[]> {
  const narrativas = await carregarNarrativas();
  return (monstros as unknown as { itens: Monstro[] }).itens.map(m => {
    const n = narrativas[m.id], capacidades = [...m.tracos, ...m.acoes];
    const campos: Campos = {
      descricao: n?.descricao ?? '', habitat: n?.habitat ?? '', comportamento: n?.comportamento ?? '', alimentacao: n?.alimentacao ?? '', sociedade: n?.sociedade ?? '', origem: n?.origem ?? '',
      habilidades: Object.fromEntries(capacidades.map(h => [h.n, n?.habilidades?.[h.n] ?? ''])),
    };
    // alimentação, sociedade e origem são opcionais: não fazem um registro pronto voltar à fila
    const faltam = ['descricao', 'habitat', 'comportamento'].filter(k => !campos[k]);
    if (Object.values(campos.habilidades as Record<string, string>).some(x => !x)) faltam.push('habilidades');
    return registro({ id: m.id, nome: m.nome, nomeOriginal: m.en, classificacao: `${m.tipo} · ${m.tamanho}`, fonte: AUTORAL, campos,
      estado: !n ? 'sem-conteudo' : faltam.length ? 'incompleto' : 'concluido', camposPendentes: !n ? ['descricao', 'habitat', 'comportamento', 'habilidades'] : faltam,
      referencia: { nd: m.nd, tendencia: m.tendencia, idiomas: m.idiomas, ambientes: m.ambientes, capacidades: capacidades.map(h => ({ nome: h.n, nomeOriginal: h.en, regra: h.t, original: h.orig })) } });
  });
}
function itens(): Registro[] {
  const textos = (descricoesDeItens as { descricoes: Record<string, string> }).descricoes;
  return srdItemFile().items.map(i => {
    const descricao = textoEditorial('itens', i.id) ?? textos[i.id] ?? '';
    return registro({ id: i.id, nome: i.nome, nomeOriginal: i.en, classificacao: [i.categoria, i.subtipo, i.raridade].filter(Boolean).join(' · '), fonte: SRD, campos: { descricao },
      estado: descricao ? (INGLES.test(descricao) ? 'revisar' : 'concluido') : 'sem-conteudo', referencia: { resumo: describeItem(i), fatos: itemFacts(i), sintonia: !!i.sintonia } });
  });
}
type Magia = { id: string; en: string; nome: string; nivel: number; escola: string; classes: string[]; descricao: string[]; superiores?: string; material?: string; ritual: boolean; concentracao: boolean; tempo: unknown; alcance: unknown; duracao: unknown; componentes: unknown };
function listaDeMagias(): Registro[] {
  return (magias as unknown as { itens: Magia[] }).itens.map(m => {
    const campos: Campos = { descricao: textoEditorial('magias', m.id) ?? m.descricao.join('\n\n') };
    const superiores = textoEditorial('magias', m.id, 'superiores') ?? m.superiores, material = textoEditorial('magias', m.id, 'material') ?? m.material;
    if (superiores) campos.superiores = superiores;
    if (material) campos.material = material;
    return registro({ id: m.id, nome: m.nome, nomeOriginal: m.en, classificacao: `círculo ${m.nivel} · ${m.escola}`, fonte: SRD, campos, estado: INGLES.test(campos.descricao as string) ? 'revisar' : 'concluido',
      referencia: { classes: m.classes, ritual: m.ritual, concentracao: m.concentracao, tempo: m.tempo, alcance: m.alcance, duracao: m.duracao, componentes: m.componentes } });
  });
}
function racas(): Registro[] {
  const lista = (id: string, nome: string, classificacao: string, referencia: unknown) => registro({ id, nome, classificacao, fonte: AUTORAL, campos: { descricao: textoEditorial('racas', id) ?? '' }, referencia });
  return [
    ...dados.races.map(r => lista(r.index, label2014(r.index), 'raça', { nomeOriginal: r.name, deslocamentoEmPes: r.speed, tamanho: r.size, caracteristicas: r.traits.map(t => nomeDoTraco2014(t.index)) })),
    ...dados.subraces.map(s => lista(s.index, label2014(s.index), 'sub-raça', { raca: label2014(s.race.index), original: s.desc, caracteristicas: s.racial_traits.map(t => nomeDoTraco2014(t.index)) })),
    ...dados.traits.map(t => {
      const descricao = textoDoTraco2014(t.index) ?? '';
      return registro({ id: 'traco:' + t.index, nome: nomeDoTraco2014(t.index), nomeOriginal: t.name, classificacao: 'característica racial', fonte: SRD, campos: { descricao }, estado: avaliar(descricao), referencia: { original: t.desc } });
    }),
  ];
}
function classes(): Registro[] {
  const feitas = (ids: string[]) => ids.map(id => dados.features.find(f => f.id === id)?.nome ?? id);
  return [
    ...dados.classes.map(c => registro({ id: c.id, nome: label2014(c.id), classificacao: 'classe', fonte: AUTORAL, campos: { descricao: textoEditorial('classes', c.id) ?? '' },
      referencia: { dadoDeVida: c.data.hitDie, niveis: c.data.levels.map(n => ({ nivel: n.level, habilidades: feitas(n.features) })) } })),
    ...dados.subclasses.map(s => {
      const descricao = textoEditorial('classes', s.id) ?? s.descricao ?? '';
      return registro({ id: s.id, nome: label2014(s.id), classificacao: 'subclasse', fonte: AUTORAL, campos: { descricao }, estado: descricao.length < 200 ? 'incompleto' : 'concluido',
        referencia: { classe: label2014(s.parent), niveis: s.data.levels.map(n => ({ nivel: n.level, habilidades: feitas(n.features) })) } });
    }),
  ];
}
function origens(): Registro[] {
  return ORIGENS_2014.map(o => registro({ id: o.id, nome: o.nome, classificacao: o.fonte, fonte: o.fonte === 'srd' ? SRD : 'Resumo próprio do Compêndio (não é o texto do livro)',
    campos: { descricao: textoEditorial('origens', o.id) ?? '' }, referencia: { resumo: o.resumo, caracteristica: o.caracteristica, pericias: o.pericias, idiomas: o.idiomas, ouro: o.ouro } }));
}
function habilidades(): Registro[] {
  return dados.features.map(f => {
    const descricao = textoEditorial('habilidades', f.id) ?? f.descricao ?? '';
    return registro({ id: f.id, nome: f.nome, nomeOriginal: f.en, classificacao: origemDaHabilidade(f.id)?.texto ?? 'habilidade', fonte: SRD, campos: { descricao }, estado: avaliar(descricao), referencia: { efeitos: f.effects } });
  });
}
function regras(): Registro[] {
  return CONDICOES_5E.map(nome => registro({ id: nome, nome, classificacao: 'condição', fonte: SRD, campos: { descricao: CONDICOES_TEXTO[nome] }, estado: 'concluido', referencia: {} }));
}
export async function montarPacote(): Promise<Record<Categoria, Registro[]>> {
  return { criaturas: await criaturas(), itens: itens(), magias: listaDeMagias(), racas: racas(), classes: classes(), origens: origens(), habilidades: habilidades(), regras: regras() };
}

export type Resultado = {
  atualizados: string[]; ignorados: number; erros: string[]; conflitos: string[];
  /** Sobreposição final por categoria alterada (a anterior mais o que foi aceito). */ gravar: Partial<Record<Categoria, Record<string, unknown>>>;
};
const FIXOS = ['nome', 'nomeOriginal', 'classificacao', 'fonte', 'referencia'] as const;
const vazio = (v: unknown) => typeof v !== 'string' || !v.trim();

/** Confere os arquivos devolvidos contra o catálogo atual. Nada é gravado aqui. */
export async function planejarImportacao(arquivos: { arquivo: string; conteudo: unknown }[], anterior: Partial<Record<Categoria, Sobreposicao | Record<string, unknown>>>): Promise<Resultado> {
  const atual = await montarPacote();
  const r: Resultado = { atualizados: [], ignorados: 0, erros: [], conflitos: [], gravar: {} };
  const vistos = new Set<string>();
  for (const { arquivo, conteudo } of arquivos) {
    const a = conteudo as Partial<Arquivo>;
    if (!a || !CATEGORIAS.includes(a.categoria as Categoria) || !Array.isArray(a.registros)) { r.erros.push(`${arquivo}: formato inválido (esperado "categoria" e "registros")`); continue; }
    const categoria = a.categoria as Categoria, porId = new Map(atual[categoria].map(x => [x.id, x]));
    for (const novo of a.registros) {
      const chave = `${categoria}/${novo?.id}`, erro = (m: string) => r.erros.push(`${arquivo} · ${chave}: ${m}`);
      const hoje = porId.get(novo?.id);
      if (!hoje) { erro('identificador desconhecido'); continue; }
      if (vistos.has(chave)) { erro('registro repetido nos arquivos'); continue; }
      vistos.add(chave);
      if (!novo.campos || typeof novo.campos !== 'object') { erro('sem "campos"'); continue; }
      const mudados: Record<string, unknown> = {};
      let invalido = '';
      for (const [campo, valor] of Object.entries(novo.campos)) {
        const antes = hoje.campos[campo];
        if (antes === undefined) { invalido = `campo "${campo}" não existe`; break; }
        if (typeof antes === 'string') {
          if (typeof valor !== 'string') { invalido = `campo "${campo}" deve ser texto`; break; }
          if (!vazio(valor) && valor.trim() !== antes.trim()) mudados[campo] = valor.trim();
        } else {
          if (!valor || typeof valor !== 'object' || Array.isArray(valor)) { invalido = `campo "${campo}" deve ser um objeto`; break; }
          const sub: Record<string, string> = {};
          for (const [k, v] of Object.entries(valor)) {
            if (!(k in antes)) { invalido = `habilidade "${k}" não existe nesta criatura`; break; }
            if (typeof v !== 'string') { invalido = `"${k}" deve ser texto`; break; }
            if (v.trim() && v.trim() !== antes[k].trim()) sub[k] = v.trim();
          }
          if (Object.keys(sub).length) mudados[campo] = sub;
        }
      }
      if (invalido) { erro(invalido); continue; }
      // reexecução ou nada novo: sem erro e sem gravar de novo
      if (!Object.keys(mudados).length) { r.ignorados++; continue; }
      const alterado = FIXOS.find(k => !igual(novo[k], hoje[k]));
      if (alterado) { erro(`campo protegido alterado: ${alterado}`); continue; }
      if (categoria === 'criaturas' && /* só os textos: as chaves são os nomes originais das habilidades ("Recarga 5–6") */
        Object.values(mudados).flatMap(v => typeof v === 'string' ? [v] : Object.values(v as Record<string, string>)).some(t => /\d/.test(t))) { erro('texto narrativo de criatura não pode ter números'); continue; }
      if (novo.base !== hoje.base) { r.conflitos.push(`${chave}: o texto mudou no aplicativo depois da exportação`); continue; }
      const destino = (r.gravar[categoria] ??= structuredClone(anterior[categoria] ?? {}) as Record<string, unknown>) as Record<string, Record<string, unknown>>;
      destino[novo.id] = { ...destino[novo.id], ...mudados, ...(mudados.habilidades ? { habilidades: { ...(destino[novo.id]?.habilidades as object), ...(mudados.habilidades as object) } } : {}) };
      r.atualizados.push(chave);
    }
  }
  return r;
}
