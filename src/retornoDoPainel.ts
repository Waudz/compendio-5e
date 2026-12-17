// Voltar único do painel lateral: uma tela com "passo interno" (ex.: anotação aberta dentro da lista) registra aqui como recuar um passo,
// e o Voltar do topo do painel usa isso antes de voltar no histórico de consultas.
import { createContext } from "react";
export const RetornoDoPainelContext = createContext<((f: (() => void) | undefined) => void) | null>(null);
