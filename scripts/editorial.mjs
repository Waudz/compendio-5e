// Pacote editorial.
//   node scripts/editorial.mjs exportar
//   node scripts/editorial.mjs importar <pasta-ou-arquivo> [...]            (só valida)
//   node scripts/editorial.mjs importar <pasta-ou-arquivo> [...] --aplicar
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

const POR_LOTE = { criaturas: 60, itens: 150, magias: 80, habilidades: 100 };
const [comando, ...resto] = process.argv.slice(2);
const aplicar = resto.includes('--aplicar'), caminhos = resto.filter(x => x !== '--aplicar');
const json = v => JSON.stringify(v, null, 1) + '\n';
if (!['exportar', 'importar'].includes(comando) || (comando === 'importar' && !caminhos.length)) {
  console.error('uso: node scripts/editorial.mjs exportar | importar <pasta-ou-arquivo> [--aplicar]');
  process.exit(1);
}
const servidor = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const { montarPacote, planejarImportacao, CATEGORIAS } = await servidor.ssrLoadModule('/src/catalogue/editorial/pacote.ts');
  if (comando === 'exportar') {
    const commit = execSync('git rev-parse --short HEAD').toString().trim(), pacote = await montarPacote(), resumo = [];
    mkdirSync('conteudo-editorial/registros', { recursive: true });
    for (const f of readdirSync('conteudo-editorial/registros')) rmSync(join('conteudo-editorial/registros', f));
    for (const categoria of CATEGORIAS) {
      const todos = pacote[categoria], tamanho = POR_LOTE[categoria] ?? todos.length;
      for (let i = 0, lote = 1; i < todos.length; i += tamanho, lote++) {
        const nome = todos.length > tamanho ? `${categoria}-${String(lote).padStart(2, '0')}.json` : `${categoria}.json`;
        writeFileSync(join('conteudo-editorial/registros', nome), json({ categoria, commit, lote, registros: todos.slice(i, i + tamanho) }));
      }
      const conta = e => todos.filter(r => r.estado === e).length;
      resumo.push({ categoria, total: todos.length, concluido: conta('concluido'), incompleto: conta('incompleto'), 'sem-conteudo': conta('sem-conteudo'), revisar: conta('revisar') });
    }
    writeFileSync('conteudo-editorial/RESUMO.json', json({ commit, categorias: resumo }));
    console.table(resumo);
  } else {
    const arquivos = caminhos.flatMap(c => statSync(c).isDirectory() ? readdirSync(c).filter(f => f.endsWith('.json') && f !== 'RESUMO.json').map(f => join(c, f)) : [c]);
    const lidos = [], quebrados = [];
    for (const arquivo of arquivos) {
      try { lidos.push({ arquivo, conteudo: JSON.parse(readFileSync(arquivo, 'utf8').replace(/^﻿/, '')) }); }
      catch (e) { quebrados.push(`${arquivo}: JSON inválido (${e.message})`); }
    }
    const destino = c => `src/catalogue/editorial/dados/${c}.json`;
    const anterior = Object.fromEntries(CATEGORIAS.map(c => [c, JSON.parse(readFileSync(destino(c), 'utf8'))]));
    const r = await planejarImportacao(lidos, anterior);
    const erros = [...quebrados, ...r.erros];
    for (const e of erros) console.log('ERRO     ', e);
    for (const c of r.conflitos) console.log('CONFLITO ', c);
    console.log(`\natualizados: ${r.atualizados.length} · ignorados (sem mudança): ${r.ignorados} · conflitos: ${r.conflitos.length} · erros: ${erros.length}`);
    if (aplicar) { for (const [c, v] of Object.entries(r.gravar)) writeFileSync(destino(c), json(v)); console.log('Aplicado em src/catalogue/editorial/dados.'); }
    else console.log('Validação prévia: nada foi gravado (use --aplicar).');
    if (erros.length || r.conflitos.length) process.exitCode = 2;
  }
} finally { await servidor.close(); }
