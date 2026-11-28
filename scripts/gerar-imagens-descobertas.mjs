// Gera as imagens padrão das Descobertas: desenhos próprios do projeto (sem material de terceiros), convertidos em WebP
// quadrado pelo Chromium do Playwright. Uso: node scripts/gerar-imagens-descobertas.mjs  (NAVEGADOR=chrome usa o Chrome instalado)
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const PERG = '#d8c39a', SOMBRA = '#a98f63', TINTA = '#5a4630', OURO = '#c9a45c', COURO = '#6b3f26', COURO2 = '#8a5433', VINHO = '#8c2f2b', METAL = '#9aa4ad', AZUL = '#6fb7c9';
const t = (extra = '') => `stroke="${TINTA}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" ${extra}`;
const linhas = (x, y, larguras, passo = 30) => larguras.map((w, i) => `<path d="M${x} ${y + i * passo}h${w}" ${t('opacity=".55"')}/>`).join('');

const DESENHOS = {
  carta: `<path d="M96 160h320v200H96z" fill="${PERG}" ${t()}/><path d="M96 160l160 120 160-120" fill="none" ${t()}/><path d="M96 360l112-110M416 360l-112-110" fill="none" ${t('opacity=".6"')}/>
    <circle cx="256" cy="288" r="46" fill="${VINHO}" ${t()}/><path d="M256 262l8 18 20 2-15 13 5 20-18-11-18 11 5-20-15-13 20-2z" fill="${OURO}"/>`,
  mapa: `<path d="M84 150l112-34 120 40 112-34v250l-112 34-120-40-112 34z" fill="${PERG}" ${t()}/><path d="M196 116v250M316 156v250" ${t('opacity=".45"')}/>
    <path d="M126 320c40-70 70 20 108-40s40-70 82-40" fill="none" stroke="${VINHO}" stroke-width="9" stroke-dasharray="4 20" stroke-linecap="round"/>
    <path d="M346 212l36 36m0-36l-36 36" stroke="${VINHO}" stroke-width="13" stroke-linecap="round"/><path d="M118 232l30-48 30 48zM152 244l22-34 22 34z" fill="${SOMBRA}" ${t()}/>`,
  livro: `<path d="M132 104h244v304H132c-20 0-34-14-34-34V138c0-20 14-34 34-34z" fill="${COURO}" ${t()}/><path d="M132 374h244v34H132c-24 0-24-34 0-34z" fill="${PERG}" ${t()}/>
    <path d="M148 104v270" ${t()}/><rect x="196" y="156" width="132" height="168" rx="8" fill="none" stroke="${OURO}" stroke-width="9"/><path d="M262 196l30 44-30 44-30-44z" fill="${OURO}"/>
    <path d="M376 224h26v48h-26" fill="${METAL}" ${t()}/>`,
  'diario-encontrado': `<rect x="140" y="100" width="232" height="312" rx="20" fill="${COURO2}" ${t()}/><path d="M180 100v312" ${t()}/>
    ${[142, 196, 250, 304, 358].map(y => `<path d="M150 ${y}h-34" stroke="${PERG}" stroke-width="10" stroke-linecap="round"/>`).join('')}
    <path d="M140 262h232" stroke="${TINTA}" stroke-width="20"/><circle cx="330" cy="262" r="16" fill="${OURO}" ${t()}/><path d="M290 412v44l18-16 18 16v-44" fill="${VINHO}" ${t()}/>`,
  documento: `<path d="M140 120h232v272H140z" fill="${PERG}" ${t()}/><path d="M112 96h260c26 0 26 48 0 48H112c-26 0-26-48 0-48zM140 368h260c26 0 26 48 0 48H140c-26 0-26-48 0-48z" fill="${SOMBRA}" ${t()}/>
    ${linhas(178, 188, [156, 132, 156, 104, 144])}`,
  'item-magico': `<path d="M232 96h48v84l76 150c24 48-6 94-58 94h-84c-52 0-82-46-58-94l76-150z" fill="${METAL}" fill-opacity=".28" ${t()}/>
    <path d="M186 292h140l30 60c14 30-4 58-40 58H196c-36 0-54-28-40-58z" fill="${AZUL}"/><path d="M220 96h72" stroke="${COURO2}" stroke-width="28" stroke-linecap="round"/>
    <circle cx="232" cy="340" r="11" fill="#fff" opacity=".8"/><circle cx="278" cy="372" r="7" fill="#fff" opacity=".7"/>
    ${[[130, 170, 22], [386, 150, 30], [398, 270, 18]].map(([x, y, r]) => `<path d="M${x} ${y - r}l${r * .28} ${r * .72} ${r * .72} ${r * .28}-${r * .72} ${r * .28}-${r * .28} ${r * .72}-${r * .28}-${r * .72}-${r * .72}-${r * .28} ${r * .72}-${r * .28}z" fill="${OURO}"/>`).join('')}`,
  artefato: `<circle cx="256" cy="216" r="150" fill="${OURO}" opacity=".12"/><path d="M256 90l86 96-86 150-86-150z" fill="${AZUL}" ${t()}/><path d="M170 186h172M256 90l-34 96 34 150 34-150z" fill="none" ${t('opacity=".5"')}/>
    <path d="M168 368h176l22 56H146z" fill="${OURO}" ${t()}/><path d="M196 336h120v32H196z" fill="${SOMBRA}" ${t()}/>
    <path d="M168 250c-36 26-44 66-14 90M344 250c36 26 44 66 14 90" fill="none" stroke="${OURO}" stroke-width="15" stroke-linecap="round"/>`,
  'objeto-relevante': `<path d="M112 244h288v156H112z" fill="${COURO}" ${t()}/><path d="M112 244c0-70 52-108 144-108s144 38 144 108z" fill="${COURO2}" ${t()}/>
    <path d="M170 150v250M342 150v250" stroke="${METAL}" stroke-width="20"/><rect x="224" y="226" width="64" height="76" rx="8" fill="${OURO}" ${t()}/><circle cx="256" cy="254" r="11" fill="${TINTA}"/><path d="M256 258v22" ${t()}/>`,
  pista: `<path d="M104 126h232v270H104z" fill="${PERG}" ${t()} transform="rotate(-7 220 260)"/>${linhas(150, 196, [130, 96, 130, 70])}
    <circle cx="300" cy="260" r="88" fill="${AZUL}" fill-opacity=".3" stroke="${METAL}" stroke-width="22"/><path d="M366 328l66 70" stroke="${COURO2}" stroke-width="36" stroke-linecap="round"/><path d="M252 232c10-24 30-36 54-36" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".7"/>`,
  rumor: `<path d="M78 420c0-80 26-122 74-136-34-22-46-64-26-100 22-40 82-48 112-12 28 34 20 88-24 112 44 14 62 58 62 136z" fill="${SOMBRA}" ${t()}/>
    <path d="M434 420c0-80-24-118-68-132 32-20 42-58 24-90-20-36-74-44-102-12-26 30-20 80 20 102-30 14-44 40-48 78" fill="${COURO2}" ${t()}/>
    <path d="M232 118c14-20 34-20 48 0M214 90c26-34 60-34 86 0" fill="none" stroke="${OURO}" stroke-width="11" stroke-linecap="round"/>`,
  segredo: `<path d="M178 232v-62c0-100 156-100 156 0v62" fill="none" stroke="${METAL}" stroke-width="34" stroke-linecap="round"/><rect x="134" y="222" width="244" height="196" rx="28" fill="${OURO}" ${t()}/>
    <rect x="160" y="248" width="192" height="144" rx="18" fill="none" ${t('opacity=".35"')}/><circle cx="256" cy="300" r="30" fill="${TINTA}"/><path d="M244 318h24l12 58h-48z" fill="${TINTA}"/>`,
};

const svg = corpo => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><radialGradient id="f" cx="50%" cy="42%" r="72%"><stop offset="0" stop-color="#2f323a"/><stop offset="1" stop-color="#15161a"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#f)"/><ellipse cx="256" cy="440" rx="168" ry="18" fill="#000" opacity=".35"/>${corpo}</svg>`;

const destino = 'src/catalogue/data/descobertas';
mkdirSync(destino, { recursive: true });
const navegador = await chromium.launch(process.env.NAVEGADOR ? { channel: process.env.NAVEGADOR } : {}), pagina = await navegador.newPage();
for (const [nome, corpo] of Object.entries(DESENHOS)) {
  const dados = await pagina.evaluate(async origem => {
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(origem); await img.decode();
    const tela = document.createElement('canvas'); tela.width = tela.height = 512; tela.getContext('2d').drawImage(img, 0, 0);
    return tela.toDataURL('image/webp', 0.86);
  }, svg(corpo));
  writeFileSync(`${destino}/${nome}.webp`, Buffer.from(dados.split(',')[1], 'base64'));
  console.log(nome);
}
await navegador.close();
