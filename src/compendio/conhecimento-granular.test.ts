import { beforeEach, describe, expect, it, vi } from 'vitest';
import { codexDemo } from '../dev/codexDemo';
import { memoryStorage } from '../testUtils';
import { alternarChaves, gruposDeChaves } from './chaves';
import { nivelDe, niveisDe, presetDe, tituloAutorizado } from './niveis';
import { CAMPOS } from './campos';
import { ehFisico, grupoDaDescoberta, tipoDaDescoberta } from './tiposDescoberta';
import { imagemDeObjetoDeDescoberta, imagemDoTipo } from './imagensDescoberta';
import { montarRelacao, agruparVinculos } from './relacoes';
import { secoesDoItem, secoesDoMonstro } from './ficha';
import { srdItem } from '../catalogue/srd-2014-items';
import { todosOsMonstros } from '../catalogue/contratos';
import type { Conhecimento } from './conhecimento';

const base: Conhecimento = {
  id: 'x', category: 'monster', systemId: 'dnd5e-2014', title: 'Goblin', version: 1, visible: false, revealed: [], definitionId: 'goblin',
  imageDefinitionId: 'goblin', fields: { nickname: 'Verdinho', history: '' }, sheet: [{ k: 'ac', l: 'CA', v: '15' }, { k: 'vulnerabilities', l: 'Vulnerabilidades', v: 'fogo' }],
};

const chavesDe = (e: Conhecimento) => gruposDeChaves(e).flatMap(g => g.chaves.map(c => c.k));
describe('chaves de divulgação', () => {
  it('só o que tem conteúdo pode ser liberado', () => {
    expect(chavesDe({ ...base, category: 'item' })).toEqual(['name', 'nickname', 'image', 'sheet:ac', 'sheet:vulnerabilities', 'holders']);
    expect(gruposDeChaves({ ...base, category: 'item' }).map(g => g.id)).toEqual(['identidade', 'ficha', 'posse']);
  });
  it('criatura nunca tem chave de ficha técnica, mesmo com seções sincronizadas', () => {
    expect(chavesDe(base)).toEqual(['name', 'nickname', 'image']);
    expect(gruposDeChaves(base).map(g => g.id)).toEqual(['identidade']);
  });
  it('ocultar uma seção expande o curinga sem revelar nem esconder as demais', () => {
    expect(alternarChaves(['name', 'sheet'], ['sheet:ac'], false, base)).toEqual(['name', 'sheet:vulnerabilities']);
    expect(alternarChaves(['name'], ['sheet:vulnerabilities'], true, base)).toEqual(['name', 'sheet:vulnerabilities']);
  });
  const edgar: Conhecimento = { ...base, category: 'npc', title: 'Edgar Voss', description: [{ type: 'paragraph', content: [{ type: 'text', text: 'd' }] }], imagePath: 'p', secret: 'S', vitalStatus: 'morto', sheet: [],
    fields: { nickname: 'O Corvo Negro', rumor: 'r', race: 'Humano', occupation: 'Comerciante', history: 'h' } };
  it('predefinições: relatado sem nome verdadeiro; reconhecido com retrato; conhecido amplo; nunca posse, estado vital ou notas', () => {
    expect(presetDe('relatado', edgar)).toEqual(['nickname', 'rumor']);
    expect(presetDe('reconhecido', edgar)).toEqual(['name', 'nickname', 'image', 'rumor', 'race']);
    expect(presetDe('conhecido', edgar)).toEqual(['name', 'nickname', 'image', 'rumor', 'description', 'race', 'occupation']);
    expect(presetDe('aprofundado', edgar)).toContain('history');
    expect(presetDe('desconhecido', edgar)).toEqual([]);
    expect(niveisDe('discovery')).toEqual(['desconhecido', 'descoberta']);
    expect(presetDe('descoberta', { ...base, category: 'item' }).some(k => k.startsWith('sheet') || k === 'holders')).toBe(false);
  });
  it('nome conhecido é o nome autorizado, independente do verdadeiro e da alcunha', () => {
    const darian: Conhecimento = { ...edgar, title: 'Darian Holloway', fields: { knownName: 'Darian', nickname: 'Faca Cega' } };
    expect(presetDe('relatado', darian)).toEqual(['knownName']);
    expect(tituloAutorizado(darian, ['knownName'])).toBe('Darian');
    expect(tituloAutorizado(edgar, ['nickname'])).toBe('O Corvo Negro');
    expect(tituloAutorizado(edgar, [])).toBe('Pessoa desconhecida');
    expect(tituloAutorizado(darian, ['name', 'knownName'])).toBe('Darian Holloway');
  });
  it('registro antigo: o nível é deduzido sem mudar o que está liberado', () => {
    const de = (revealed: string[], visible = true) => nivelDe({ category: 'npc', visible, revealed });
    expect([de([], false), de(['nickname']), de(['name']), de(['name', 'image'])]).toEqual(['desconhecido', 'relatado', 'reconhecido', 'reconhecido']);
    expect(nivelDe({ category: 'npc', visible: true, revealed: ['name', 'image'], knowledgeLevel: 'rumor' })).toBe('relatado');
    expect(nivelDe({ category: 'discovery', visible: true, revealed: [] })).toBe('descoberta');
  });
});

describe('campos, relações e ficha herdada', () => {
  it('campos aprovados por categoria', () => {
    expect(CAMPOS.npc.map(c => c.id)).toEqual(['knownName', 'rumor', 'publicName', 'nickname', 'race', 'occupation', 'birthplace', 'residence', 'history', 'tier', 'summary']);
    expect(CAMPOS.organization.map(c => c.id)).toEqual(['knownName', 'rumor', 'nickname', 'type', 'headquarters', 'history']);
    expect(CAMPOS.discovery.map(c => c.id)).not.toContain('rumor');
  });
  it('tipo decide objeto ou informação; valores antigos são lidos sem regravar; o jogador sem o tipo não o recebe', () => {
    const de = (type?: string, revealed: string[] | undefined = []) => tipoDaDescoberta({ category: 'discovery', fields: type ? { type } : {}, revealed });
    expect([de('Item'), de('Informação'), de('Outra'), de(), de('Mapa')]).toEqual(['Objeto relevante', 'Pista', 'Pista', 'Pista', 'Mapa']);
    expect(tipoDaDescoberta({ category: 'discovery', fields: {} })).toBeUndefined();
    expect([ehFisico('Carta'), ehFisico('Artefato'), ehFisico('Rumor'), ehFisico('Segredo'), ehFisico(undefined)]).toEqual([true, true, false, false, false]);
    const todos = ['Carta', 'Mapa', 'Livro', 'Diário encontrado', 'Documento', 'Item mágico', 'Artefato', 'Objeto relevante', 'Pista', 'Rumor', 'Segredo'];
    expect(todos.map(grupoDaDescoberta)).toEqual(['Carta', 'Mapa', 'Livro', 'Diário', 'Documento', 'Itens', 'Itens', 'Itens', 'Documento', 'Documento', 'Documento']);
    // cada tipo tem a própria imagem padrão, e o objeto criado a leva para o inventário
    expect(new Set(todos.map(imagemDoTipo)).size).toBe(11);
    expect(imagemDeObjetoDeDescoberta('custom-desc-diario-encontrado-0f0f0f0f-1111-4222-8333-444444444444')).toBe(imagemDoTipo('Diário encontrado'));
    expect(imagemDeObjetoDeDescoberta('longsword')).toBeNull();
  });
  it('a leitura inversa troca origem e destino em vez de duplicar a relação', () => {
    const custom = { ida: '', volta: '' };
    expect(montarRelacao('member:a', 'p', 'o', custom)).toEqual({ source: 'p', target: 'o', kind: 'member', label: 'Integra', inverse: 'Membro' });
    expect(montarRelacao('member:b', 'o', 'p', custom)).toEqual({ source: 'p', target: 'o', kind: 'member', label: 'Integra', inverse: 'Membro' });
    expect(montarRelacao('custom', 'a', 'b', custom)).toBeNull();
    expect(montarRelacao('custom', 'a', 'b', { ida: 'Mentor de', volta: 'Aprendiz de' })).toMatchObject({ label: 'Mentor de', inverse: 'Aprendiz de' });
    expect(agruparVinculos([{ relation: 'Sede', title: 'b' }, { relation: 'Possui membro', title: 'a' }]).map(g => g[0])).toEqual(['Possui membro', 'Sede']);
  });
  it('todas as definições geram seções válidas para o servidor', async () => {
    for (const m of await todosOsMonstros()) {
      const secoes = secoesDoMonstro(m);
      expect(new Set(secoes.map(s => s.k)).size).toBe(secoes.length);
      for (const s of secoes) { expect(s.k).toMatch(/^[a-z0-9-]{1,40}$/); expect(s.l.length).toBeLessThanOrEqual(80); expect(s.v.length).toBeGreaterThan(0); }
      expect(JSON.stringify(secoes).length).toBeLessThan(90000);
    }
    const espada = secoesDoItem(srdItem('longsword')!);
    expect(espada.map(s => s.k)).toContain('dano');
    expect(espada.some(s => s.k === 'effects')).toBe(false);
    expect(secoesDoItem(srdItem('longsword')!, 'Brilha no escuro').at(-1)).toEqual({ k: 'effects', l: 'Descrição e efeitos', v: 'Brilha no escuro' });
  });
});

describe('adaptador de demonstração segue a mesma fronteira', () => {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
  it('citação a registro secreto chega à prévia e ao jogador só como texto, como no servidor', async () => {
    const mestre = codexDemo(true, 'c'), jogador = codexDemo(false, 'c');
    const secreto = await mestre.save('c', null, 0, { category: 'location', systemId: 'dnd5e-2014', title: 'Covil' });
    const id = await mestre.save('c', null, 0, { category: 'npc', systemId: 'dnd5e-2014', title: 'Varyn', fields: { history: `Vai ao @[porão](${secreto}) e ao @[Covil](${secreto}).` } });
    await mestre.reveal('c', id, 1, { visible: true, revealed: ['name', 'history'] });
    const [visto] = await jogador.list('c');
    expect(visto.fields!.history).toBe('Vai ao porão e ao Local desconhecido.');
    expect((await mestre.preview('c', id)).entry).toEqual(visto);
  });
  it('prévia, vínculo oculto nos dois sentidos e um aviso por operação', async () => {
    const mestre = codexDemo(true, 'c'), jogador = codexDemo(false, 'c');
    const dados = (title: string) => ({ category: 'npc' as const, systemId: 'dnd5e-2014', title, fields: { nickname: 'Alcunha ' + title.slice(-1) }, secret: 'S' });
    const a = await mestre.save('c', null, 0, dados('VERDADEIRO-A')), b = await mestre.save('c', null, 0, dados('VERDADEIRO-B'));
    const link = await mestre.link('c', a, b, { kind: 'member', label: 'Integra', inverse: 'Membro' });
    await mestre.reveal('c', a, 1, { visible: true, revealed: ['nickname'] });
    await mestre.reveal('c', b, 1, { visible: true, revealed: [] });
    expect(await jogador.links('c', a)).toEqual([]);
    expect(await jogador.links('c', b)).toEqual([]);
    expect(JSON.stringify(await jogador.list('c'))).not.toMatch(/VERDADEIRO|"S"/);
    await mestre.reveal('c', a, 2, { visible: true, revealed: ['nickname'], links: { [link]: true } });
    expect((await jogador.links('c', b))[0]).toMatchObject({ title: 'Alcunha A', relation: 'Membro' });
    expect((await jogador.feed('c')).unread).toBe(3);
    await mestre.reveal('c', a, 3, { visible: true, revealed: ['nickname'] });
    expect((await jogador.feed('c')).unread).toBe(3);
    expect((await mestre.preview('c', a)).entry).toEqual((await jogador.list('c')).find(x => x.id === a));
  });
});
