// npm run check: tsc + lint + testes dos arquivos alterados em relação à main.
import {execSync} from 'node:child_process';
const run = (c) => { console.log(`\n> ${c}`); execSync(c, {stdio: 'inherit'}); };
let base = 'origin/main';
try { execSync(`git rev-parse --verify ${base}`, {stdio: 'ignore'}); } catch { base = 'main'; }
run('npx tsc -b');
run('npx eslint src');
run(`npx vitest run src --changed ${base} --passWithNoTests`);
