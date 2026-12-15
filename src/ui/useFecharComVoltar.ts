import { useEffect, useRef } from "react";
import { registrarVoltar } from "../voltarInterno";

/** O Voltar do aparelho (gesto do Android, botão do navegador) fecha a janela aberta antes de sair da tela por baixo dela.
 *  O recuo já consumiu uma entrada do histórico; recriamos uma entrada igual à que estava ativa quando a janela abriu (não `history.go(1)`,
 *  que faria a tela voltar ao retrato antigo daquela entrada), para o próximo Voltar continuar valendo e a tela de baixo ficar onde estava. */
export function useFecharComVoltar(ativo: boolean, fechar: () => void, bloqueado = false) {
  const ref = useRef({ fechar, bloqueado }); ref.current = { fechar, bloqueado };
  useEffect(() => {
    if (!ativo) return;
    const estado = window.history.state;   // a entrada ativa enquanto a janela está aberta
    return registrarVoltar(() => {
      if (!ref.current.bloqueado) ref.current.fechar();
      window.history.pushState(estado, "", window.location.href);
      return true;
    });
  }, [ativo]);
}
