/** Chama `ler` quando a janela volta ao foco, no máximo uma vez a cada `minimoMs`.
 *  No celular, alternar de aplicativo dispara `focus` várias vezes; sem este intervalo cada módulo relia o servidor a cada volta (egress do plano gratuito).
 *  Mudanças da própria campanha continuam chegando pelos eventos do app e pelo tempo real: aqui é só a reserva. Devolve a função que desfaz. */
export function aoVoltarParaAJanela(ler: () => void, minimoMs = 30_000): () => void {
  let ultima = 0;
  const aoFocar = () => {
    const agora = Date.now();
    if (agora - ultima < minimoMs) return;
    ultima = agora;
    ler();
  };
  window.addEventListener("focus", aoFocar);
  return () => window.removeEventListener("focus", aoFocar);
}
