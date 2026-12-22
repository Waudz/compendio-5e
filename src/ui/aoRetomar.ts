/** Chama `ler` quando o app volta a ser usado: janela com foco, aba visível, rede de volta ou página restaurada.
 *  Ao voltar de outro aplicativo o navegador dispara vários desses eventos quase juntos; aqui viram uma só leitura,
 *  e nunca mais de uma a cada `minimoMs` (egress do plano gratuito). Devolve a função que desfaz. */
export function aoRetomar(ler: () => void, minimoMs = 5_000): () => void {
  let ultima = 0;
  const aoVoltar = () => {
    if (document.visibilityState === "hidden") return;
    const agora = Date.now();
    if (agora - ultima < minimoMs) return;
    ultima = agora;
    ler();
  };
  window.addEventListener("focus", aoVoltar); window.addEventListener("online", aoVoltar); window.addEventListener("pageshow", aoVoltar);
  document.addEventListener("visibilitychange", aoVoltar);
  return () => {
    window.removeEventListener("focus", aoVoltar); window.removeEventListener("online", aoVoltar); window.removeEventListener("pageshow", aoVoltar);
    document.removeEventListener("visibilitychange", aoVoltar);
  };
}
