import { describe, expect, it } from 'vitest';
import { atender, atenderHttp, type Chamar } from './nucleo';

const gravador = () => {
  const chamadas: [string, Record<string, unknown>][] = [];
  const chamar: Chamar = async (acao, args) => {
    chamadas.push([acao, args]);
    if (acao === 'listar') return { paginas: [], criacoes: [] };
    if (acao === 'salvar_criacao') return { definitionId: args.definitionId, versao: 1 };
    if (acao === 'salvar_pagina') return { id: 'p1', versao: 1 };
    return null;
  };
  return { chamadas, chamar };
};
const ferramenta = async (chamar: Chamar, name: string, args: object) =>
  (await atender(chamar, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }))!.result as { isError?: boolean; content: { text: string }[] };

describe('conector do assistente', () => {
  it('responde ao handshake do MCP e ignora notificações', async () => {
    const { chamar } = gravador();
    const r = await atender(chamar, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
    expect(r!.result).toMatchObject({ protocolVersion: '2025-03-26', capabilities: { tools: {} } });
    expect(await atenderHttp(chamar, { jsonrpc: '2.0', method: 'notifications/initialized' })).toEqual({ status: 202 });
    expect(((await atender(chamar, { jsonrpc: '2.0', id: 2, method: 'tools/list' }))!.result as { tools: unknown[] }).tools).toHaveLength(7);
  });
  it('completa o monstro com os padrões do app, gera id próprio e calcula a ficha', async () => {
    const { chamar, chamadas } = gravador();
    const r = await ferramenta(chamar, 'salvar_monstro', { ficha: { nome: 'Ogro', acoes: [{ n: 'Clava', t: 'Bate.' }] } });
    expect(r.isError).toBeUndefined();
    const [acao, args] = chamadas[0];
    expect(acao).toBe('salvar_criacao');
    expect(args.definitionId).toMatch(/^custom-[0-9a-f-]{36}$/);
    expect((args.dados as { definition: { acoes: unknown[]; atributos: object } }).definition.acoes[0]).toEqual({ n: 'Clava', en: 'Clava', tr: true, t: 'Bate.' });
    expect(Array.isArray(args.ficha) && (args.ficha as unknown[]).length).toBeTruthy();
  });
  it('recusa ficha inválida sem chamar o banco, explicando o campo', async () => {
    const { chamar, chamadas } = gravador();
    const r = await ferramenta(chamar, 'salvar_item', { ficha: { nome: 'X', raridade: 'lendaria-demais' } });
    expect(r.isError).toBe(true); expect(r.content[0].text).toMatch(/raridade/); expect(chamadas).toHaveLength(0);
  });
  it('NPC: texto vira blocos do editor e campos desconhecidos são recusados', async () => {
    const { chamar, chamadas } = gravador();
    expect((await ferramenta(chamar, 'salvar_pagina', { categoria: 'npc', titulo: 'Bart', campos: { senha: 'x' } })).isError).toBe(true);
    await ferramenta(chamar, 'salvar_pagina', { categoria: 'npc', titulo: 'Bart', texto: 'Um.\n\n## Dois\nTrês', campos: { occupation: 'Taverneiro' } });
    const dados = chamadas.at(-1)![1].dados as { description: { type: string }[]; fields: object };
    expect(dados.description.map(b => b.type)).toEqual(['paragraph', 'heading', 'paragraph']);
    expect(dados.fields).toEqual({ occupation: 'Taverneiro' });
  });
  it('traduz erros do banco para o mestre', async () => {
    const r = await ferramenta(async () => { throw Error('conflito_de_versao'); }, 'ver_campanha', {});
    expect(r.isError).toBe(true); expect(r.content[0].text).toMatch(/Leia de novo/);
  });
});
