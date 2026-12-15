// Empacota o núcleo do conector (src/assistente/nucleo.ts + esquemas e ficha do app) num único arquivo
// para a função Edge do Supabase, que roda em Deno e não enxerga `src/`. Rodar após mudar o núcleo:
//   node scripts/assistente/empacotar.mjs
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const raiz = fileURLToPath(new URL('../..', import.meta.url));
await build({
  entryPoints: [raiz + 'src/assistente/nucleo.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022',
  mainFields: ['module', 'main'], minify: true, legalComments: 'none', outfile: raiz + 'supabase/functions/assistente/nucleo.gen.js',
  banner: {js: '// GERADO por scripts/assistente/empacotar.mjs a partir de src/assistente/nucleo.ts. Não editar à mão.'},
  logLevel: 'warning',
});
console.log('supabase/functions/assistente/nucleo.gen.js atualizado');
