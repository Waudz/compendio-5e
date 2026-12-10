/** Pedido de "abrir a gestão desta campanha", feito de fora do Início (ex.: a lista de campanhas). Tudo da campanha se administra numa
 *  janela só, que mora no Início dela. */
export const EVENTO_GERENCIAR = "compendio5e:gerenciar-campanha";
let pendente: string | null = null;
export function pedirGerenciar(id: string) { pendente = id; window.dispatchEvent(new Event(EVENTO_GERENCIAR)); }
export function consumirPedido(id: string) { const era = pendente === id; if (era) pendente = null; return era; }
