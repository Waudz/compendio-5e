// Laboratório local: entra no app (servido em localhost) como mestre e como jogador, pela
// tela de login real, e guarda o estado do navegador em /tmp/compendio-lab/<papel>.json
// para que outros roteiros Playwright abram já logados. Tira uma captura de cada.
// Uso: node scripts/lab/entrar.mjs [--todos] [http://localhost:5180/compendio-5e/]
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const todos = process.argv.includes('--todos');
const base = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'http://localhost:5180/compendio-5e/';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(base)) throw new Error('Só o app local é permitido aqui.');
const contas = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const exe = process.env.PLAYWRIGHT_CHROMIUM ?? (process.env.PW_EXEC || undefined);
const browser = await chromium.launch(exe ? {executablePath: exe} : {});
// --todos: o mestre e os 7 jogadores do povoar.mjs (jogador1 = o "jogador" do preparar.mjs)
const lista = todos ? [['mestre', contas.mestre], ...contas.jogadores.map((j, i) => [`jogador${i + 1}`, j])] : [['mestre', contas.mestre], ['jogador', contas.jogador]];
for (const [papel, conta] of lista) {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 800}});
  const page = await ctx.newPage();
  await page.goto(base);
  await page.getByLabel('E-mail').fill(conta.email);
  await page.getByLabel('Senha').fill(conta.senha);
  await page.getByLabel('Senha').press('Enter');
  await page.getByText('Campanha de Laboratório').first().waitFor({timeout: 20000});
  await ctx.storageState({path: `/tmp/compendio-lab/${papel}.json`});
  await page.screenshot({path: `/tmp/compendio-lab/${papel}.png`});
  console.log(`${papel}: logado, estado em /tmp/compendio-lab/${papel}.json`);
  await ctx.close();
}
await browser.close();
