/** Confirmação do aplicativo para fluxos assíncronos (`if (!(await confirmarApp(...))) return;`): mesma janela de `Confirmar`, no lugar da do navegador.
 *  Sem o anfitrião montado (testes isolados), recai na janela nativa para nunca travar o fluxo. */
import { useEffect, useState } from "react";
import { Modal } from "./Modal";

type Pedido = { titulo: string; texto: string; acao: string; perigo?: boolean; resolver: (ok: boolean) => void };
let abrir: ((p: Pedido) => void) | null = null;

export function confirmarApp(texto: string, o: { titulo?: string; acao?: string; perigo?: boolean } = {}): Promise<boolean> {
  if (!abrir) return Promise.resolve(window.confirm(texto));
  return new Promise(resolver => abrir!({ titulo: o.titulo ?? "Confirmar", texto, acao: o.acao ?? "Confirmar", perigo: o.perigo, resolver }));
}

export function AnfitriaoDeConfirmacao() {
  const [fila, setFila] = useState<Pedido[]>([]);
  useEffect(() => { abrir = p => setFila(f => [...f, p]); return () => { abrir = null; }; }, []);
  const p = fila[0];
  if (!p) return null;
  const responder = (ok: boolean) => { p.resolver(ok); setFila(f => f.slice(1)); };
  return <Modal titulo={p.titulo} onFechar={() => responder(false)} sistema="sistema-dnd" acoes={<>
    <button type="button" className="btn-secondary" data-foco onClick={() => responder(false)}>Cancelar</button>
    <button type="button" className={p.perigo ? "btn-secondary danger" : "btn-primary"} onClick={() => responder(true)}>{p.acao}</button></>}>
    <p>{p.texto}</p>
  </Modal>;
}
