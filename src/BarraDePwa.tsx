// Avisos discretos do aplicativo instalável: versão nova disponível e falta de conexão.
import { useEffect, useState } from "react";
import { aoMudarInstalacao, atualizacaoDisponivel, dispensarAtualizacao } from "./pwa";
import { useUnsaved } from "./unsaved";

export function BarraDePwa() {
  const unsaved = useUnsaved();
  const [, atualizar] = useState(0), [online, setOnline] = useState(() => navigator.onLine), aplicar = atualizacaoDisponivel();
  useEffect(() => aoMudarInstalacao(() => atualizar(n => n + 1)), []);
  useEffect(() => {
    const mudou = () => setOnline(navigator.onLine);
    window.addEventListener("online", mudou); window.addEventListener("offline", mudou);
    return () => { window.removeEventListener("online", mudou); window.removeEventListener("offline", mudou); };
  }, []);
  if (online && !aplicar) return null;
  return <div className="pwa-aviso" role="status" aria-live="polite">
    {!online ? <span>Sem conexão. O que você alterar agora pode não ser salvo até a rede voltar.</span>
      : <><span>Há uma versão nova do Compêndio.</span>
        {/* protege alterações não salvas: o recarregamento só acontece depois da confirmação */}
        <button type="button" className="btn-primary" onClick={() => unsaved.guard("all", () => aplicar?.())}>Atualizar</button>
        <button type="button" className="btn-secondary" onClick={dispensarAtualizacao}>Depois</button></>}
  </div>;
}
