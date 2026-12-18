// Diagnóstico TEMPORÁRIO do Voltar do celular (só o mestre vê o botão). Guarda no aparelho os últimos passos do histórico
// (empilhar, voltar, popstate, saída da janela) para descobrir por onde o app fecha. Remover depois de achar a causa.
import { useState } from "react";
import { Botao } from "./ui/Botao";

const CHAVE = "compendio:diag-voltar:v1", MAX = 80;
let linhas: string[] = [];
let instalado = false;
try { linhas = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as string[]; } catch { linhas = []; }

const hora = () => new Date().toLocaleTimeString("pt-BR");
const resumo = (s: unknown) => {
  const e = s as { compendioMobileEntry?: string; compendioMobileBase?: boolean; compendioEdicao?: string; compendioPasso?: string } | null;
  if (!e) return "sem-estado";
  return [e.compendioMobileBase ? "BASE" : "", e.compendioMobileEntry ? `e${e.compendioMobileEntry.slice(0, 4)}` : "", e.compendioEdicao ? "edicao" : "", e.compendioPasso ? "passo" : ""].filter(Boolean).join(" ") || "outro";
};
const quem = () => (new Error().stack ?? "").split("\n").slice(3, 5).map(l => l.trim().replace(/^at /, "").replace(/\(?https?:\/\/[^/]+\/[^/]+\//, "(").slice(0, 70)).join(" < ");

export function anotarDiagnostico(texto: string) {
  linhas.push(`${hora()} ${texto}`);
  if (linhas.length > MAX) linhas = linhas.slice(-MAX);
  try { localStorage.setItem(CHAVE, JSON.stringify(linhas)); } catch { /* sem espaço: ignora */ }
}

/** Envolve o histórico do navegador uma vez só, desde a abertura do app. */
export function instalarDiagnosticoVoltar() {
  if (instalado || typeof window === "undefined") return;
  instalado = true;
  const h = window.history, push = h.pushState.bind(h), rep = h.replaceState.bind(h), back = h.back.bind(h), go = h.go.bind(h);
  h.pushState = (s, t, u) => { push(s, t, u); anotarDiagnostico(`push ${resumo(s)} n=${h.length} [${quem()}]`); };
  h.replaceState = (s, t, u) => { rep(s, t, u); anotarDiagnostico(`replace ${resumo(s)} n=${h.length}`); };
  h.back = () => { anotarDiagnostico(`back() [${quem()}]`); back(); };
  h.go = (d?: number) => { anotarDiagnostico(`go(${d}) [${quem()}]`); go(d); };
  window.addEventListener("popstate", e => anotarDiagnostico(`popstate -> ${resumo(e.state)} n=${h.length}`), true);
  window.addEventListener("pagehide", () => anotarDiagnostico("pagehide (app saiu ou foi suspenso)"));
  document.addEventListener("visibilitychange", () => anotarDiagnostico(`visibilidade: ${document.visibilityState}`));
  anotarDiagnostico(`--- app aberto n=${h.length} ${resumo(h.state)}`);
}

export function PainelDiagnosticoVoltar() {
  const [aberto, setAberto] = useState(false), [, atualizar] = useState(0);
  if (!aberto) return <button type="button" className="btn-secondary diag-voltar-botao" onClick={() => setAberto(true)}>Diag</button>;
  const texto = linhas.join("\n");
  return <div className="diag-voltar" role="dialog" aria-label="Diagnóstico do Voltar">
    <div className="diag-voltar-acoes">
      <Botao onClick={() => atualizar(n => n + 1)}>Atualizar</Botao>
      <Botao onClick={() => void navigator.clipboard?.writeText(texto)}>Copiar</Botao>
      <Botao onClick={() => { linhas = []; localStorage.removeItem(CHAVE); atualizar(n => n + 1); }}>Limpar</Botao>
      <Botao variante="primario" onClick={() => setAberto(false)}>Fechar</Botao>
    </div>
    <pre>{texto || "Nada registrado ainda."}</pre>
  </div>;
}
