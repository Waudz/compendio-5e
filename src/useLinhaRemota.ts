// Estado remoto versionado com salvamento automático (DEC-20261123-H): toda alteração vai ao servidor, uma gravação por vez e em ordem, com confirmação antes de
// dizer "salvo", nova tentativa automática quando a rede falha, conflito de versão explícito (nunca sobrescreve em silêncio) e recarga segura entre aparelhos.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiLinha, ResultadoLinha } from "./linhaRemota";

/** salvo = confirmado pelo servidor · salvando = gravação em andamento · falha = rede/servidor (tentando de novo) · conflito = outra sessão gravou antes · permissao = acesso negado */
export type SyncRemoto = "salvo" | "salvando" | "falha" | "conflito" | "permissao";
export type CargaRemota<T> = { status: "carregando" } | { status: "erro"; mensagem: string } | { status: "pronto"; valor: T };
type Falha = Extract<ResultadoLinha<unknown>, { ok: false }>;

/** A cada tanto, com a janela visível, o que mudou em outro aparelho aparece sem recarregar (só se não há alteração local pendente). */
const INTERVALO_DE_LEITURA = 20_000;
/** Gravações que continuam depois que a tela saiu: quem abre a mesma linha de novo espera por elas antes de ler (senão leria o servidor
 *  sem a última alteração e mostraria um estado velho — foi assim que um combate recém-aberto "sumiu" ao sair e voltar da Iniciativa). */
const drenagens = new Map<string, Promise<void>>();
const estavel = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p.localeCompare(q))) : x));
export type CopiaNaoSincronizada<T> = { em: string; valor: T };
export function useLinhaRemota<T>({ api, campaignId, vazio, chaveBackup, atrasoBase = 2000, aoSalvar }: {
  api: ApiLinha<T> | null; campaignId: string | null; vazio: () => T; chaveBackup: string | null; atrasoBase?: number; aoSalvar?: () => void;
}) {
  const [carga, setCarga] = useState<CargaRemota<T>>({ status: "carregando" });
  const [sync, setSync] = useState<SyncRemoto>("salvo");
  const [mensagem, setMensagem] = useState<string | null>(null);
  const valor = useRef<T | null>(null), versao = useRef(0), pendente = useRef(false), emVoo = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), tentativas = useRef(0), montado = useRef(true), escopo = useRef(0);
  const syncRef = useRef<SyncRemoto>("salvo"), apiRef = useRef(api), vazioRef = useRef(vazio), aoSalvarRef = useRef(aoSalvar);
  apiRef.current = api; vazioRef.current = vazio; aoSalvarRef.current = aoSalvar;
  const marcar = useCallback((s: SyncRemoto, m: string | null = null) => { syncRef.current = s; if (montado.current) { setSync(s); setMensagem(m); } }, []);
  const camp = campaignId, chaveDrenagem = `${chaveBackup ?? ""}|${campaignId ?? ""}`;
  const [copia, setCopia] = useState<CopiaNaoSincronizada<T> | null>(null);

  const guardarBackup = useCallback(() => {
    if (!chaveBackup || valor.current === null) return;
    try { localStorage.setItem(`${chaveBackup}:nao-sincronizado`, JSON.stringify({ em: new Date().toISOString(), valor: valor.current })); } catch { /* sem armazenamento: o aviso na tela já explica */ }
  }, [chaveBackup]);
  const apagarBackup = useCallback(() => {
    if (!chaveBackup) return;
    try { localStorage.removeItem(`${chaveBackup}:nao-sincronizado`); } catch { /* nada a apagar */ }
    if (montado.current) setCopia(null);
  }, [chaveBackup]);

  const drenar = useCallback((): Promise<void> => {
    if (emVoo.current) return emVoo.current;
    const meuEscopo = escopo.current;
    let terminou = false;   // a tarefa pode terminar sem esperar nada (nada pendente): sem isso ficava registrada como "em voo" para sempre
    const tarefa = (async () => {
      try {
        while (pendente.current && apiRef.current && camp && meuEscopo === escopo.current) {
          pendente.current = false;
          marcar("salvando");
          const alvo = valor.current as T;
          const r = await apiRef.current.salvar(camp, alvo, versao.current);
          if (meuEscopo !== escopo.current) return;
          if (r.ok) { versao.current = r.data.versao; tentativas.current = 0; aoSalvarRef.current?.(); continue; }
          const f: Falha = r;
          if (f.tipo === "indisponivel") {
            pendente.current = true;
            if (!montado.current) { guardarBackup(); return; }   // a tela já saiu: a cópia fica neste aparelho e quem abrir de novo oferece restaurar
            marcar("falha", f.mensagem);
            const atraso = Math.min(30000, atrasoBase * 2 ** tentativas.current++);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => { timer.current = null; void drenar(); }, atraso);
            return;
          }
          guardarBackup();   // conflito/permissão/inválido: o que o mestre digitou não se perde
          marcar(f.tipo === "conflito" ? "conflito" : f.tipo === "permissao" ? "permissao" : "falha", f.mensagem);
          return;
        }
        if (meuEscopo === escopo.current && !pendente.current) { marcar("salvo"); apagarBackup(); }
      } finally { terminou = true; emVoo.current = null; }
    })();
    if (!terminou) emVoo.current = tarefa;
    return tarefa;
  }, [camp, marcar, atrasoBase, guardarBackup, apagarBackup]);

  const carregar = useCallback(async () => {
    const meuEscopo = ++escopo.current;
    pendente.current = false; tentativas.current = 0;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const a = apiRef.current;
    if (!a || !camp) { setCarga({ status: "carregando" }); return; }
    setCarga({ status: "carregando" });
    const antes = drenagens.get(chaveDrenagem);
    if (antes) await antes.catch(() => undefined);
    if (meuEscopo !== escopo.current || !montado.current) return;
    const r = await a.carregar(camp);
    if (meuEscopo !== escopo.current || !montado.current) return;
    if (!r.ok) { setCarga({ status: "erro", mensagem: r.mensagem }); return; }
    valor.current = r.data.valor; versao.current = r.data.versao; marcar("salvo");
    setCarga({ status: "pronto", valor: r.data.valor });
    // uma cópia guardada neste aparelho que não chegou ao servidor (conflito, recusa ou saída antes de gravar): o mestre decide
    let guardada: CopiaNaoSincronizada<T> | null = null;
    if (chaveBackup) try { const b = JSON.parse(localStorage.getItem(`${chaveBackup}:nao-sincronizado`) ?? "null"); if (b && typeof b.em === "string" && "valor" in b) guardada = b; } catch { guardada = null; }
    if (guardada && estavel(guardada.valor) === estavel(r.data.valor)) { apagarBackup(); guardada = null; }   // já chegou
    setCopia(guardada);
  }, [camp, marcar, chaveBackup, chaveDrenagem, apagarBackup]);

  // Ao sair da tela, o que ainda não chegou ao servidor continua sendo enviado (antes, a fila era abandonada e a última
  // alteração se perdia). Uma releitura nova (outro escopo) é que invalida a fila, não a desmontagem.
  useEffect(() => { montado.current = true; void carregar(); return () => {
    montado.current = false;
    if (pendente.current || emVoo.current) {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      guardarBackup();
      const p = drenar().finally(() => { if (drenagens.get(chaveDrenagem) === p) drenagens.delete(chaveDrenagem); });
      drenagens.set(chaveDrenagem, p);
      return;
    }
    escopo.current++; if (timer.current) clearTimeout(timer.current);
  }; }, [carregar, api]);   // eslint-disable-line react-hooks/exhaustive-deps

  /** Aplica a alteração na tela na hora e a envia ao servidor. Recusada (false) enquanto houver conflito/permissão negada, para não empilhar alterações sem base. */
  const alterar = useCallback((fn: (atual: T) => T): boolean => {
    if (valor.current === null || syncRef.current === "conflito" || syncRef.current === "permissao") return false;
    const novo = fn(valor.current);
    if (novo === valor.current) return true;
    valor.current = novo; pendente.current = true;
    setCarga({ status: "pronto", valor: novo });
    void drenar();
    return true;
  }, [drenar]);

  /** Descarta as alterações locais ainda não confirmadas e lê de novo do servidor (ação explícita do mestre). */
  const recarregar = useCallback(async () => { await carregar(); }, [carregar]);
  const tentarAgora = useCallback(() => { tentativas.current = 0; if (timer.current) { clearTimeout(timer.current); timer.current = null; } void drenar(); }, [drenar]);

  /** Aguarda gravações pendentes e remove o combate no servidor (apenas se houver linha). Devolve `true` somente com confirmação. */
  const finalizar = useCallback(async (): Promise<{ ok: true } | { ok: false; mensagem: string }> => {
    const a = apiRef.current; if (!a?.finalizar || !camp) return { ok: false, mensagem: "Finalização remota indisponível." };
    await drenar();
    if (pendente.current || syncRef.current !== "salvo") return { ok: false, mensagem: "Há alterações ainda não gravadas no servidor. Resolva antes de finalizar." };
    if (versao.current > 0) {
      const r = await a.finalizar(camp, versao.current);
      if (!r.ok) return { ok: false, mensagem: r.mensagem };
    }
    valor.current = vazioRef.current(); versao.current = 0; marcar("salvo"); setCarga({ status: "pronto", valor: valor.current });
    return { ok: true };
  }, [camp, drenar, marcar]);

  // outro aparelho pode ter gravado: ao voltar à janela, relê se não há nada pendente (nunca por cima de alteração local)
  /** Relê só se o servidor tem versão mais nova e não há nada pendente (nunca por cima de alteração local). */
  const lendo = useRef(false);
  const reler = useCallback(async () => {
    if (lendo.current || pendente.current || emVoo.current || syncRef.current !== "salvo" || !apiRef.current || !camp) return;
    lendo.current = true;
    try {
      const meuEscopo = escopo.current, r = await apiRef.current.carregar(camp);
      if (!r.ok || meuEscopo !== escopo.current || pendente.current || emVoo.current || r.data.versao <= versao.current) return;
      valor.current = r.data.valor; versao.current = r.data.versao; setCarga({ status: "pronto", valor: r.data.valor });
    } finally { lendo.current = false; }
  }, [camp, api]);
  useEffect(() => {
    const aoVoltar = () => { if (document.visibilityState !== "hidden") void reler(); };
    // voltar à janela, recuperar a rede, retomar o aplicativo instalado ou simplesmente esperar: outro aparelho pode ter gravado
    const periodico = window.setInterval(aoVoltar, INTERVALO_DE_LEITURA);
    document.addEventListener("visibilitychange", aoVoltar); window.addEventListener("focus", aoVoltar); window.addEventListener("online", aoVoltar); window.addEventListener("pageshow", aoVoltar);
    return () => { window.clearInterval(periodico); document.removeEventListener("visibilitychange", aoVoltar); window.removeEventListener("focus", aoVoltar); window.removeEventListener("online", aoVoltar); window.removeEventListener("pageshow", aoVoltar); };
  }, [reler]);
  useEffect(() => {
    const aoSair = (e: BeforeUnloadEvent) => { if (pendente.current || emVoo.current || syncRef.current === "falha" || syncRef.current === "conflito") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", aoSair); return () => window.removeEventListener("beforeunload", aoSair);
  }, []);

  /** Põe a cópia guardada neste aparelho no lugar do que está na tela e a envia (sobre a versão lida agora, nunca às cegas). */
  const restaurarCopia = useCallback(() => {
    if (!copia || syncRef.current !== "salvo") return false;
    const ok = alterar(() => copia.valor);
    if (ok) setCopia(null);
    return ok;
  }, [copia, alterar]);

  /** Versão que o servidor confirmou por último (para operações que alteram a linha no próprio servidor). */
  const versaoAtual = useCallback(() => versao.current, []);

  return { carga, sync, mensagem, alterar, recarregar, reler, versaoAtual, tentarAgora, finalizar, sujo: sync !== "salvo", copia, restaurarCopia, descartarCopia: apagarBackup };
}
