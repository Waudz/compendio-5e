// Preparação do combate: a ÚNICA tela antes da primeira rodada, tanto para um encontro quanto para um combate montado à mão.
// Linhas compactas (imagem, nome, modificador e iniciativa), sem PV, dano, condições ou exaustão. Nada é rolado sem um clique.
import { Dices, Swords } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAventureiros } from "./AventureirosContext";
import { definirIniciativa, rolarD20, textoRolagem, type EstadoCombate } from "./combate";
import { modAtributo } from "./CombateCompartilhado";
import { monstroPorId } from "./catalogue/contratos";
import { nomeSemNumero } from "./gruposDeCriaturas";
import { useCriaturasDeNpc } from "./npc/estado";
import { useFichas } from "./RegistrosContext";
import { RetratoDeCriatura, RetratoQuadrado } from "./RetratoCombate";
import type { CombatenteVivo } from "./vitais/combate";
import "./preparacaoDaIniciativa.css";

type Modo = "d20" | "total";
export type AventureiroDaPreparacao = { id: string; nome: string };
type Linha = { chave: string; nome: string; combatente?: CombatenteVivo; aventureiro?: AventureiroDaPreparacao; retrato?: string | null };
const inteiro = (v: string) => (/^-?\d{1,3}$/.test(v.trim()) ? Number(v) : undefined);
const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Modificador de iniciativa de cada referência: Destreza da criatura ou o total calculado na ficha. */
function useModificadores(refs: { tipo: "monstro" | "personagem" | "npc"; id: string }[]) {
  const fichas = useFichas(), npcs = useCriaturasDeNpc(refs.some(r => r.tipo === "npc"));
  const [lidos, setLidos] = useState<Record<string, number>>({});
  const pendentes = [...new Set(refs.filter(r => r.tipo !== "npc").map(r => `${r.tipo}:${r.id}`))].sort().join("|");
  useEffect(() => {
    let vivo = true;
    void Promise.all(pendentes.split("|").filter(Boolean).map(async chave => {
      const [tipo, ...resto] = chave.split(":"), id = resto.join(":");
      try {
        if (tipo === "monstro") { const m = await monstroPorId(id); return m ? [chave, modAtributo(m.atributos.dex)] as const : null; }
        const r = await fichas?.carregar(id);
        if (r?.ok && r.data) { const { statistics2014 } = await import("./criador/regras-2014"); return [chave, statistics2014(r.data.ficha.draft).initiative] as const; }
      } catch { /* sem ficha legível: modificador zero, e o total pode ser informado à mão */ }
      return null;
    })).then(l => { if (vivo) setLidos(Object.fromEntries(l.flatMap(x => (x ? [x] : [])))); });
    return () => { vivo = false; };
  }, [pendentes, fichas]);
  return (ref?: { tipo: string; id: string }) => {
    if (!ref) return undefined;
    if (ref.tipo === "npc") { const m = npcs.get(ref.id); return m ? modAtributo(m.atributos.dex) : undefined; }
    return lidos[`${ref.tipo}:${ref.id}`];
  };
}

export function PreparacaoDaIniciativa({ combate, campaignId, retratos, bonus, aplicar, adicionarAventureiros, remover, iniciar, descartar, adicionar }: {
  combate: { combatentes: CombatenteVivo[] }; campaignId: string; retratos: ReadonlyMap<string, string>; /** Bônus já conhecido ao incluir (antes de a ficha ser lida). */ bonus: Record<string, number>;
  aplicar: (fn: (e: EstadoCombate) => EstadoCombate) => boolean;
  adicionarAventureiros: (lista: AventureiroDaPreparacao[]) => Promise<string | null>;
  remover: (ids: string[]) => boolean; iniciar: () => void; descartar: () => void; /** Botão de adicionar combatentes. */ adicionar: ReactNode;
}) {
  const fonte = useAventureiros();
  const [aventureiros, setAventureiros] = useState<(AventureiroDaPreparacao & { retratoUrl?: string | null })[]>([]);
  useEffect(() => {
    if (!fonte) return;
    let vivo = true;
    void fonte.listar(campaignId).then(r => { if (vivo && r.ok) setAventureiros(r.data); }, () => {});
    return () => { vivo = false; };
  }, [fonte, campaignId]);
  const [fora, setFora] = useState<string[]>([]), [modos, setModos] = useState<Record<string, Modo>>({}), [textos, setTextos] = useState<Record<string, string>>({});
  const [rolagens, setRolagens] = useState<Record<string, string>>({}), [erro, setErro] = useState<string | null>(null);
  /** Aventureiros marcados cujas fichas ainda estão sendo lidas: a marca aparece na hora e a linha não muda de forma quando eles entram. */
  const [entrando, setEntrando] = useState<string[]>([]);

  const doAventureiro = new Map(combate.combatentes.flatMap(c => (c.ref?.tipo === "personagem" && aventureiros.some(a => a.id === c.ref!.id) ? [[c.ref.id, c] as const] : [])));
  const linhasDe = (c: CombatenteVivo): Linha => ({ chave: c.id, nome: c.nome, combatente: c });
  const outros = combate.combatentes.filter(c => ![...doAventureiro.values()].includes(c));
  const grupos: { titulo: string; lado: "aventureiros" | "acompanhantes" | "inimigos"; linhas: Linha[] }[] = [
    { titulo: "Aventureiros", lado: "aventureiros", linhas: aventureiros.filter(a => doAventureiro.has(a.id) || entrando.includes(a.id)).map(a => ({ chave: `a:${a.id}`, nome: a.nome, aventureiro: a, combatente: doAventureiro.get(a.id), retrato: a.retratoUrl })) },
    { titulo: "Acompanhantes", lado: "acompanhantes", linhas: outros.filter(c => c.lado !== "inimigo").map(linhasDe) },
    { titulo: "Inimigos", lado: "inimigos", linhas: outros.filter(c => c.lado === "inimigo").map(linhasDe) },
  ];
  const modificadorDaRef = useModificadores(grupos.flatMap(g => g.linhas).flatMap(l => (l.combatente?.ref ? [l.combatente.ref] : l.aventureiro ? [{ tipo: "personagem" as const, id: l.aventureiro.id }] : [])));
  const modDe = (l: Linha) => (modificadorDaRef(l.combatente?.ref ?? (l.aventureiro ? { tipo: "personagem", id: l.aventureiro.id } : undefined)) ?? (l.combatente ? bonus[l.combatente.id] : undefined) ?? 0)
    + (l.combatente?.modificadores ?? []).reduce((s, m) => s + (m.alvo === "initiative" ? m.valor : 0), 0);

  const participa = (l: Linha) => !!l.combatente && !fora.includes(l.combatente.id);
  const aguardando = (l: Linha) => !l.combatente && !!l.aventureiro && entrando.includes(l.aventureiro.id);
  const participantes = grupos.flatMap(g => g.linhas).filter(participa);
  const faltam = participantes.filter(l => !Number.isFinite(l.combatente!.iniciativa)).length;
  const modoDe = (l: Linha, aventureiro: boolean): Modo => modos[l.chave] ?? (aventureiro || Number.isFinite(l.combatente?.iniciativa) ? "total" : "d20");

  const gravar = (id: string, valor: number | undefined) => aplicar(e => (valor === undefined
    ? { ...e, combatentes: e.combatentes.map(c => { if (c.id !== id) return c; const { iniciativa: _, ...resto } = c; return resto; }) }
    : definirIniciativa(e, id, valor)));
  const digitar = (l: Linha, modo: Modo, texto: string) => {
    setTextos(t => ({ ...t, [l.chave]: texto })); setRolagens(t => ({ ...t, [l.chave]: "" }));
    if (!l.combatente) return;
    const n = inteiro(texto), id = l.combatente.id;
    if (modo === "total") gravar(id, n);
    else gravar(id, n !== undefined && n >= 1 && n <= 20 ? n + modDe(l) : undefined);
  };
  const exibido = (l: Linha, modo: Modo) => {
    const c = l.combatente!, texto = textos[l.chave];
    if (texto !== undefined) {   // o que está sendo digitado vale enquanto concorda com o que foi gravado
      const n = inteiro(texto), esperado = n === undefined ? undefined : modo === "total" ? n : n >= 1 && n <= 20 ? n + modDe(l) : undefined;
      if (esperado === c.iniciativa) return texto;
    }
    if (!Number.isFinite(c.iniciativa)) return "";
    return String(modo === "total" ? c.iniciativa : c.iniciativa! - modDe(l));
  };
  /** Rola o d20 das linhas pedidas; com `porGrupo`, criaturas iguais (mesmo nome sem número e modificador) dividem o mesmo dado. */
  const rolar = (linhas: Linha[], porGrupo = false) => {
    const feitos = new Map<string, ReturnType<typeof rolarD20>>();
    for (const l of linhas) {
      const c = l.combatente!, mod = modDe(l), grupo = `${nomeSemNumero(c.nome)}:${mod}`;
      const r = (porGrupo ? feitos.get(grupo) : undefined) ?? rolarD20(mod, undefined, (c.exaustao ?? 0) >= 1);
      feitos.set(grupo, r);
      setTextos(t => { const { [l.chave]: _, ...resto } = t; return resto; });
      setRolagens(t => ({ ...t, [l.chave]: textoRolagem(r) }));
      gravar(c.id, r.total);
    }
  };
  const incluir = async (lista: AventureiroDaPreparacao[]) => {
    const ids = lista.map(a => a.id).filter(id => !entrando.includes(id));
    if (!ids.length) return;
    setErro(null); setEntrando(x => [...x, ...ids]);
    try { setErro(await adicionarAventureiros(lista.filter(a => ids.includes(a.id)))); } finally { setEntrando(x => x.filter(id => !ids.includes(id))); }
  };
  const comecar = () => {
    const excluidos = combate.combatentes.filter(c => fora.includes(c.id)).map(c => c.id);
    if (excluidos.length && !remover(excluidos)) return;
    iniciar();
  };

  return <section className="ini-preparacao" aria-label="Preparação do combate">
    <div className="ini-prep-topo">{adicionar}
      <span className="muted" role="status">{entrando.length ? `Incluindo ${entrando.length} aventureiro${entrando.length > 1 ? "s" : ""}…` : !participantes.length ? "Escolha quem vai ao combate." : faltam ? `Falta${faltam > 1 ? "m" : ""} ${faltam} iniciativa${faltam > 1 ? "s" : ""}.` : "Todas as iniciativas informadas."}</span>
      <button type="button" className="btn-link" onClick={descartar}>Finalizar combate</button>
      <button type="button" className="btn-primary" disabled={!participantes.length || faltam > 0} onClick={comecar}><Swords size={15} aria-hidden="true"/> Iniciar combate</button>
    </div>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    {!combate.combatentes.length && !aventureiros.length && <div className="placeholder vazio" role="status"><Swords size={30} aria-hidden="true"/><strong>Nenhum combatente ainda</strong><span>Use Adicionar combatentes ou envie um encontro preparado.</span></div>}
    {grupos.map(g => {
      const ativos = g.linhas.filter(participa);
      // só quem está no combate aparece; o grupo entra de uma vez pelo botão (um a um, por Adicionar combatentes)
      const ausentes = g.lado === "aventureiros" ? aventureiros.filter(a => !doAventureiro.has(a.id) && !entrando.includes(a.id)) : [];
      return <section key={g.lado} className="ini-prep-grupo" aria-label={g.titulo}>
        <header><h2>{g.titulo}</h2>
          {g.lado === "aventureiros" && ausentes.length > 0 && <button type="button" className="btn-link" onClick={() => void incluir(ausentes)}>{ausentes.length && ausentes.length < aventureiros.length ? `Incluir os outros aventureiros (${ausentes.length})` : "Incluir aventureiros"}</button>}
          {g.lado === "aventureiros" && g.linhas.some(l => l.combatente) && <button type="button" className="btn-link" disabled={entrando.length > 0} onClick={() => remover(g.linhas.flatMap(l => (l.combatente ? [l.combatente.id] : [])))}>Tirar todos</button>}
          {g.linhas.length > 0 && <button type="button" className="btn-link" aria-label={`Rolar ${g.titulo.toLowerCase()}`} disabled={!ativos.length} onClick={() => rolar(ativos)}>Rolar todos</button>}
          {g.lado === "inimigos" && g.linhas.length > 1 && <button type="button" className="btn-link" disabled={ativos.length < 2} onClick={() => rolar(ativos, true)}>Rolar por grupo</button>}
        </header>
        {!g.linhas.length ? <p className="muted">{g.lado === "inimigos" ? "Nenhum inimigo." : g.lado === "acompanhantes" ? "Nenhum acompanhante." : aventureiros.length ? "Nenhum aventureiro no combate." : "Nenhum aventureiro na campanha."}</p> : <ul>{g.linhas.map(l => {
          const marcado = participa(l), esperando = aguardando(l), c = l.combatente, modo = modoDe(l, g.lado === "aventureiros"), mod = modDe(l);
          const ativo = marcado && !!c;   // os controles existem sempre (desativados fora do combate): marcar não muda a altura nem as colunas da linha
          return <li key={l.chave} className={marcado || esperando ? "ini-prep-linha" : "ini-prep-linha fora"} aria-busy={esperando || undefined}>
            <input type="checkbox" aria-label={`Incluir ${l.nome}`} checked={marcado || esperando} disabled={esperando} onChange={e => {
              if (!c) { if (l.aventureiro) void incluir([l.aventureiro]); return; }
              if (l.aventureiro && !e.target.checked) { remover([c.id]); return; }
              setFora(f => (e.target.checked ? f.filter(x => x !== c.id) : [...f, c.id]));
            }}/>
            {c?.ref?.tipo === "monstro" ? <RetratoDeCriatura id={c.ref.id} tamanho={32}/> : <RetratoQuadrado tipo={l.aventureiro || c?.ref?.tipo === "personagem" ? "personagem" : c?.ref?.tipo === "npc" ? "npc" : "monstro"} tamanho={32} src={l.retrato ?? (c?.ref ? retratos.get(c.ref.id) : undefined)}/>}
            <span className="ini-prep-nome" title={l.nome}><strong>{l.nome}</strong>{rolagens[l.chave] && <small className="muted">{rolagens[l.chave]}</small>}</span>
            <span className="ini-prep-mod" aria-label={`Modificador de ${l.nome}`}>{sinal(mod)}</span>
            <select aria-label={`Tipo de valor de ${l.nome}`} value={modo} disabled={!ativo} onChange={e => { setModos(m => ({ ...m, [l.chave]: e.target.value as Modo })); setTextos(t => { const { [l.chave]: _, ...resto } = t; return resto; }); }}><option value="d20">d20</option><option value="total">Total</option></select>
            <input type="text" inputMode="text" className="ini-prep-valor" aria-label={`${modo === "d20" ? "d20" : "Iniciativa"} de ${l.nome}`} disabled={!ativo} placeholder={esperando ? "…" : modo === "d20" ? "d20" : "—"} value={ativo ? exibido(l, modo) : ""} onChange={e => digitar(l, modo, e.target.value)}/>
            <span className="ini-prep-total">{ativo && modo === "d20" && Number.isFinite(c!.iniciativa) ? `= ${c!.iniciativa}` : ""}</span>
            <button type="button" className="btn-secondary ini-icone" aria-label={`Rolar iniciativa de ${l.nome}`} title={`1d20 ${sinal(mod)}`} disabled={!ativo} onClick={() => rolar([l])}><Dices size={15} aria-hidden="true"/></button>
          </li>;
        })}</ul>}
      </section>;
    })}
  </section>;
}
