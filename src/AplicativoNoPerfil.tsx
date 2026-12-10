// Perfil > Aplicativo: instalar, atualizar (mesmo quem tocou em "Depois") e a versão em uso. Usa o service worker de sempre.
import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { aoMudarInstalacao, atualizacaoDisponivel, instalacaoDisponivel, instalado, verificarAtualizacao } from "./pwa";
import { InstalarAplicativo } from "./InstalarAplicativo";
import { useUnsaved } from "./unsaved";
import { Modal } from "./ui/Modal";
import { APP_PHASE, APP_VERSION } from "./version";

export function AplicativoNoPerfil() {
  const unsaved = useUnsaved();
  const [, atualizar] = useState(0), [instrucoes, setInstrucoes] = useState(false), [conferido, setConferido] = useState(false);
  useEffect(() => aoMudarInstalacao(() => atualizar(n => n + 1)), []);
  useEffect(() => { let vivo = true; void verificarAtualizacao().then(r => { if (vivo && r === "atualizado") setConferido(true); }); return () => { vivo = false; }; }, []);
  const pedido = instalacaoDisponivel(), aplicar = atualizacaoDisponivel();
  return <>
    {!instalado() && <button type="button" className="perfil-linha" onClick={() => { if (pedido) void pedido.prompt(); else setInstrucoes(true); }}><span>Instalar aplicativo</span><Download size={16} aria-hidden="true"/></button>}
    {aplicar ? <div className="perfil-linha" role="status"><span>Atualização disponível</span>
        <button type="button" className="btn-primary" onClick={() => unsaved.guard("all", () => aplicar())}><RefreshCw size={14} aria-hidden="true"/> Atualizar</button></div>
      : conferido && <p className="muted perfil-nota" role="status">Aplicativo atualizado</p>}
    <p className="muted perfil-nota">Versão {APP_VERSION} · {APP_PHASE}</p>
    {instrucoes && <Modal titulo="Instalar aplicativo" onFechar={() => setInstrucoes(false)} sistema="sistema-dnd"><InstalarAplicativo/></Modal>}
  </>;
}
