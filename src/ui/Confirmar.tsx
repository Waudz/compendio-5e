/** Confirmação do aplicativo (no lugar da janela do navegador). */
import { Modal } from "./Modal";

export type Confirmacao = { titulo: string; texto: string; acao: string; perigo?: boolean; fazer: () => void | Promise<void> };

export function Confirmar({ titulo, texto, acao, perigo, fazer, onFechar }: Confirmacao & { onFechar: () => void }) {
  return <Modal titulo={titulo} onFechar={onFechar} sistema="sistema-dnd" acoes={<>
    <button type="button" className="btn-secondary" data-foco onClick={onFechar}>Cancelar</button>
    <button type="button" className={perigo ? "btn-secondary danger" : "btn-primary"} onClick={() => { onFechar(); void fazer(); }}>{acao}</button></>}>
    <p>{texto}</p>
  </Modal>;
}
