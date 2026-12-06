// Salvamento automático: espera uma pausa na digitação, grava uma operação por vez e descarrega ao sair da tela.
import { useCallback, useEffect, useRef } from "react";

export const ATRASO_DO_AUTOSSALVAMENTO = 900;

/** `gravar` devolve `false` quando falha. `depois` recebe `atual` falso se houve digitação durante a gravação.
 *  A função devolvida salva o que falta e diz se não restou nada por salvar. */
export function useAutossalvar<T>(pendente: boolean, valores: readonly unknown[], gravar: () => Promise<T | false>, depois: (r: T, atual: boolean) => void) {
  const estado = useRef({ pendente, gravar, depois, edicao: 0 });
  Object.assign(estado.current, { pendente, gravar, depois });
  const emCurso = useRef<Promise<boolean>>();
  const salvar = useCallback((): Promise<boolean> => {
    if (emCurso.current) return emCurso.current.then(ok => ok && new Promise<boolean>(r => setTimeout(() => r(salvar()), 0)));
    if (!estado.current.pendente) return Promise.resolve(true);
    const edicao = estado.current.edicao;
    const p = estado.current.gravar().then(r => {
      emCurso.current = undefined;
      if (r === false) return false;
      const atual = edicao === estado.current.edicao;
      if (atual) estado.current.pendente = false;
      estado.current.depois(r, atual);
      return true;
    }, () => { emCurso.current = undefined; return false; });
    emCurso.current = p;
    return p;
  }, []);
  useEffect(() => { estado.current.edicao++; }, valores);
  useEffect(() => {
    if (!pendente) return;
    const t = setTimeout(() => void salvar(), ATRASO_DO_AUTOSSALVAMENTO);
    return () => clearTimeout(t);
  }, [pendente, salvar, ...valores]);
  useEffect(() => () => { void salvar(); }, [salvar]);
  return salvar;
}
