import { createContext, useContext, useEffect } from "react";

/** A ficha tem um só botão "Editar", com a escolha da parte. A parte "Identidade" (ou "Sobre", no NPC) é editada dentro da aba:
 *  a ficha deixa o pedido pendente e quem edita a identidade o consome ao abrir a janela. */
export type PedidoDeIdentidade = { pendente: boolean; consumir: () => void };
export const PedidoDeIdentidadeContext = createContext<PedidoDeIdentidade | null>(null);

/** Chama `abrir` uma vez para cada pedido de edição da identidade feito pelo menu "Editar" da ficha. */
export function useAtenderPedidoDeIdentidade(abrir: () => void, ativo = true) {
  const pedido = useContext(PedidoDeIdentidadeContext);
  useEffect(() => { if (ativo && pedido?.pendente) { pedido.consumir(); abrir(); } }, [ativo, pedido?.pendente]);   // eslint-disable-line react-hooks/exhaustive-deps
}
