// Gera os ícones do aplicativo instalável a partir de compendio-logo.png (rodar só quando o símbolo mudar).
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
const logo = "data:image/png;base64," + readFileSync("compendio-logo.png").toString("base64");
const FUNDO = "#141D27";
const itens = [
  { arquivo: "public/icones/app-192.png", tam: 192, escala: 0.74 },
  { arquivo: "public/icones/app-512.png", tam: 512, escala: 0.74 },
  { arquivo: "public/icones/maskable-512.png", tam: 512, escala: 0.56 },   // zona segura de 80%
  { arquivo: "public/icones/apple-touch-180.png", tam: 180, escala: 0.72 },
];
const navegador = await chromium.launch();
for (const { arquivo, tam, escala } of itens) {
  const pagina = await navegador.newPage({ viewport: { width: tam, height: tam } });
  await pagina.setContent(`<body style="margin:0;background:${FUNDO};display:grid;place-items:center;width:${tam}px;height:${tam}px"><img src="${logo}" style="width:${Math.round(tam * escala)}px;height:${Math.round(tam * escala)}px"></body>`);
  writeFileSync(arquivo, await pagina.screenshot({ type: "png" }));
  await pagina.close();
}
await navegador.close();
