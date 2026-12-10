import { expect, it } from 'vitest';
import { CATEGORIAS, montarPacote, planejarImportacao, type Arquivo, type Registro } from './pacote';

const arquivo = (categoria: Arquivo['categoria'], ...registros: Registro[]) => [{ arquivo: `${categoria}.json`, conteudo: JSON.parse(JSON.stringify({ categoria, commit: 'x', lote: 1, registros })) }];

it('exporta identificadores únicos e só grava campos de texto realmente alterados', async () => {
  const pacote = await montarPacote();
  for (const c of CATEGORIAS) expect(new Set(pacote[c].map(r => r.id)).size, c).toBe(pacote[c].length);
  expect(pacote.criaturas).toHaveLength(323);

  const semTexto = pacote.criaturas.find(r => r.estado === 'concluido')!;
  expect(await planejarImportacao(arquivo('criaturas', semTexto), {})).toMatchObject({ atualizados: [], ignorados: 1, erros: [] });

  const preenchido = { ...semTexto, campos: { ...semTexto.campos, descricao: 'Uma criatura de teste, só para conferir a importação.' } };
  const r = await planejarImportacao(arquivo('criaturas', preenchido), {});
  expect(r.atualizados).toEqual([`criaturas/${semTexto.id}`]);
  expect(r.gravar.criaturas).toEqual({ [semTexto.id]: { descricao: 'Uma criatura de teste, só para conferir a importação.' } });

  const protegido = await planejarImportacao(arquivo('criaturas', { ...preenchido, nome: 'Outro' }), {});
  expect(protegido.erros[0]).toContain('campo protegido alterado: nome');
  const velho = await planejarImportacao(arquivo('criaturas', { ...preenchido, base: 'antiga' }), {});
  expect(velho.conflitos).toHaveLength(1);
  const repetido = await planejarImportacao(arquivo('criaturas', preenchido, preenchido), {});
  expect(repetido.erros[0]).toContain('repetido');
  const comNumero = await planejarImportacao(arquivo('criaturas', { ...semTexto, campos: { descricao: 'Ataca com +4.' } }), {});
  expect(comNumero.erros[0]).toContain('números');

  // o nome original de uma habilidade pode ter número; o texto novo, não
  const recarga = pacote.criaturas.find(r => Object.keys((r.campos.habilidades ?? {}) as object).some(k => /\d/.test(k)))!;
  const chave = Object.keys(recarga.campos.habilidades as object).find(k => /\d/.test(k))!;
  const habil = (texto: string) => arquivo('criaturas', { ...recarga, campos: { ...recarga.campos, habilidades: { [chave]: texto } } });
  expect((await planejarImportacao(habil('Um sopro que volta depois de algum tempo, de novo.'), {})).erros).toEqual([]);
  expect((await planejarImportacao(habil('Causa 8 de dano.'), {})).erros[0]).toContain('números');
});
