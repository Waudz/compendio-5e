// Voltar (aparelho, navegador ou cabeçalho) dentro de um fluxo em etapas que fica sobre outra tela: desfaz a etapa anterior e,
// na primeira, fecha o fluxo. Usa o mesmo histórico e o mesmo `registrarVoltar` do restante do aplicativo.
import { useEffect, useRef } from "react";
import { registrarVoltar } from "../voltarInterno";

type Estado = { compendioFluxo?: number } | null;

/** Volta no histórico sem que ninguém trate esse retorno como um novo pedido de Voltar. */
const engolir = (voltar: () => void) => { const desfazer = registrarVoltar(() => { desfazer(); return true; }); voltar(); };

export function useVoltarPorEtapas<T>(etapa: T, mudar: (e: T) => void, fechar: () => void) {
  const trilha = useRef<T[]>([]), fecharRef = useRef(fechar);
  fecharRef.current = fechar;
  const entrar = () => window.history.pushState({ ...window.history.state, compendioFluxo: trilha.current.length }, "");
  useEffect(() => {
    if ((window.history.state as Estado)?.compendioFluxo === undefined) entrar();
    return registrarVoltar(evento => {
      if (!evento) { window.history.back(); return true; }
      const anterior = trilha.current.pop();
      if (anterior !== undefined) mudar(anterior); else fecharRef.current();
      return true;
    });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return {
    irPara: (destino: T) => {
      if (destino === etapa) return;
      if (trilha.current[trilha.current.length - 1] === destino) { trilha.current.pop(); mudar(destino); engolir(() => window.history.back()); return; }
      trilha.current.push(etapa); entrar(); mudar(destino);
    },
    /** Saída por botão: retira do histórico as entradas do fluxo sem acionar mais nada. */
    largar: () => {
      if ((window.history.state as Estado)?.compendioFluxo === undefined) return;
      const quantas = trilha.current.length + 1;
      engolir(() => window.history.go(-quantas));
      trilha.current = [];
    },
  };
}
