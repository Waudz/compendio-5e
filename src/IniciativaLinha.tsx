// Linha de um combatente da Iniciativa: layout estável (identidade, iniciativa, PV e ações em posições fixas), PV temporários e
// condições em janelas flutuantes, resultado da rolagem em balão e ações no menu de reticências.
import { BatteryLow, BatteryMedium, Dices, Droplets, Heart, Plus, Skull, Swords, Pencil, Gift, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { alterarPv, alternarCondicao, definirIniciativa, definirPvCombatente, mudarLado, renomearCombatente, rolarD20, textoRolagem, type EstadoCombate, type Lado, type Rolagem } from "./combate";
import { CONDICOES_5E, numero, rotuloLado } from "./CombateCompartilhado";
import { CONDICOES_TEXTO } from "./rules/condicoes-5e";
import { ControleNumerico } from "./ControleNumerico";
import { CriaturaIdentidade } from "./CriaturaIdentidade";
import { deslocamentoComExaustao, efeitosDaExaustao } from "./ficha/estadoJogo";
import { RotuloVital } from "./npc/ControleVital";
import type { EstadoVitalidade } from "./npc/estado";
import { Flutuante } from "./ui/Flutuante";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { Modal } from "./ui/Modal";
import type { CombatenteVivo } from "./vitais/combate";
import type { AcaoVital } from "./vitais/vitais";

export type Aplicar = (fn: (e: EstadoCombate) => EstadoCombate) => boolean;
const matiz = (k: string) => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const LADOS: Lado[] = ["aliado", "inimigo", "neutro"];

type Props = { /** Quem tem identidade persistente: 0 PV não é morte; o mestre confirma. */ vital?: { estado: EstadoVitalidade; confirmarMorte: () => void };
  c: CombatenteVivo; atual: boolean; aplicar: Aplicar; naFicha: (c: CombatenteVivo, a: AcaoVital) => boolean; aguardandoFicha: boolean; aoRemover: () => void; bonus: number; retrato: string | null;
  rolagem?: Rolagem; aoRolar: (r: Rolagem) => void; /** Abre o loot da criatura (só quando veio de um encontro). */ aoLoot?: () => void; /** Grava o nível de exaustão na ficha do personagem. */ aoExaustao?: (nivel: number) => void };

function PvTemporarios({ c, naFicha }: { c: CombatenteVivo; naFicha: (c: CombatenteVivo, a: AcaoVital) => boolean }) {
  const [v, setV] = useState("");
  const definir = (n: number, fechar: () => void) => { if (Number.isInteger(n) && n >= 0 && n <= 999 && naFicha(c, { tipo: "temporarios", valor: n })) { setV(""); fechar(); } };
  return <Flutuante rotulo={`PV temporários de ${c.nome}`} gatilho={({ aberto, alternar, ref }) =>
      <button ref={ref} type="button" className="btn-secondary ini-temp-botao" aria-label={`Definir PV temporários de ${c.nome}`} aria-expanded={aberto} onClick={alternar}><Droplets size={14} aria-hidden="true"/> PV temp.{c.temp ? ` ${c.temp}` : ""}</button>}>
    {fechar => <>
      <p className="muted" role="status">Atuais: <strong>{c.temp ?? 0}</strong>. Valores não se acumulam: o novo substitui o anterior.</p>
      <div className="linha"><input aria-label={`Novo valor de PV temporários de ${c.nome}`} inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder="0"/>
        <button type="button" className="btn-primary" disabled={v.trim() === "" || numero(v) === undefined} onClick={() => definir(numero(v)!, fechar)}>Definir</button></div>
      <button type="button" className="btn-secondary" disabled={!c.temp} onClick={() => definir(0, fechar)}>Remover PV temporários</button>
    </>}
  </Flutuante>;
}

export function Linha({ c, atual, aplicar, naFicha, aguardandoFicha, aoRemover, vital, bonus, retrato, rolagem, aoRolar, aoLoot, aoExaustao }: Props) {
  const [valor, setValor] = useState("1"), [info, setInfo] = useState<string | null>(null), [renomeando, setRenomeando] = useState<string | null>(null), [balao, setBalao] = useState(false), [verExaustao, setVerExaustao] = useState(false);
  const exaustao = c.exaustao ?? 0;
  const quantia = () => { const n = valor.trim() === "" ? 1 : numero(valor); return n !== undefined && Number.isInteger(n) && n > 0 ? n : null; };
  const acao = (sinal: 1 | -1) => {
    const n = quantia(); if (n === null || aguardandoFicha) return;
    if (naFicha(c, sinal < 0 ? { tipo: "dano", valor: n } : { tipo: "cura", valor: n, maximo: c.pvMax! })) { setValor("1"); return; }
    if (aplicar(e => alterarPv(e, c.id, sinal * n))) setValor("1");
  };
  const condicao = (k: string, ativa: boolean) => { if (!aguardandoFicha && !naFicha(c, { tipo: "condicao", nome: k, ativa })) aplicar(e => alternarCondicao(e, c.id, k)); };
  const rolar = () => { const r = rolarD20(bonus, undefined, exaustao >= 1);   // iniciativa é um teste de Destreza
    aoRolar(r); aplicar(e => definirIniciativa(e, c.id, r.total)); };
  // o resultado aparece num balão junto ao dado e some sozinho
  useEffect(() => { if (!rolagem) return; setBalao(true); const t = setTimeout(() => setBalao(false), 4000); return () => clearTimeout(t); }, [rolagem]);
  const pct = c.pvMax ? Math.max(0, Math.min(100, (c.pv ?? 0) / c.pvMax * 100)) : 0, condicoes = c.condicoes ?? [];
  const personagem = c.ref?.tipo === "personagem" || c.ref?.tipo === "npc";
  const acoes: AcaoDeMenu[] = [
    ...(!personagem ? [{ rotulo: "Renomear", icone: Pencil, acao: () => setRenomeando(c.nome) }] : []),
    ...LADOS.filter(l => l !== c.lado).map(l => ({ rotulo: `Passar para ${rotuloLado[l].toLowerCase()}s`, icone: Swords, acao: () => void aplicar(e => mudarLado(e, c.id, l)) })),
    ...(!c.daFicha && c.pvMax ? [c.pv === 0 ? { rotulo: "Restaurar PV", icone: Heart, acao: () => void aplicar(e => definirPvCombatente(e, c.id, c.pvMax!)) } : { rotulo: "Marcar como caído (0 PV)", icone: Skull, acao: () => void aplicar(e => definirPvCombatente(e, c.id, 0)) }] : []),
    ...(aoExaustao && exaustao < 6 ? [{ rotulo: "Aumentar exaustão", icone: BatteryLow, acao: () => aoExaustao(exaustao + 1) }] : []),
    ...(aoExaustao && exaustao > 0 ? [{ rotulo: "Reduzir exaustão", icone: BatteryMedium, acao: () => aoExaustao(exaustao - 1) }] : []),
    ...(aoLoot ? [{ rotulo: "Gerenciar loot", icone: Gift, acao: aoLoot }] : []),
    { rotulo: "Remover da iniciativa", icone: Trash2, perigo: true, separa: true, acao: aoRemover }];
  return <li className={`ini-item ini-v2 lado-${c.lado}${c.pvMax && c.pv === 0 ? " derrotado" : ""}${atual ? " atual" : ""}`} aria-current={atual ? "true" : undefined}>
    <div className="ini-v2-id" title={c.nome}>
      <CriaturaIdentidade monstroAoLado nome={c.nome} tipo={c.ref?.tipo ?? "avulso"} retrato={retrato} referencia={c.ref}
        detalhes={<>{rotuloLado[c.lado]}{c.ref ? (c.ref.tipo === "monstro" ? " · Bestiário" : c.ref.tipo === "npc" ? " · NPC" : " · personagem") : ""}{c.ca ? ` · CA ${c.ca}` : ""}</>}/>
    </div>
    <div className="ini-v2-ini">
      <label className="ini-valor"><span>Iniciativa</span><input aria-label={`Iniciativa de ${c.nome}`} inputMode="decimal" defaultValue={c.iniciativa} key={c.iniciativa}
        onBlur={e => { const n = numero(e.target.value); if (n !== undefined && n !== c.iniciativa) aplicar(x => definirIniciativa(x, c.id, n)); }}/></label>
      <span className="ini-v2-dado"><button type="button" className="btn-secondary ini-icone" onClick={rolar} aria-label={`Rolar iniciativa de ${c.nome}`} title={(bonus ? `1d20 ${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}` : "1d20") + (exaustao >= 1 ? " com desvantagem (exaustão)" : "")}><Dices size={15} aria-hidden="true"/></button>
        {rolagem && balao && <span className="ini-balao" role="status" aria-label={`Resultado da rolagem de ${c.nome}`}>{textoRolagem(rolagem)}</span>}</span>
    </div>
    <div className="ini-v2-menu"><MenuDeAcoes rotulo={`Ações de ${c.nome}`} titulo={c.nome} acoes={acoes}/></div>
    {c.notas && <small className="ini-v2-notas muted">{c.notas}</small>}
    {c.pvMax ? <div className="ini-v2-pv">
      <span className="ini-pv-texto" aria-label={`PV de ${c.nome}`}>PV {c.pv}/{c.pvMax}{c.pv === 0 ? " · caído" : ""}</span>
      <ControleNumerico campo={{ "aria-label": `Quantidade de dano ou cura de ${c.nome}`, value: valor, onChange: e => setValor(e.target.value), placeholder: "1" }} menos={{ rotulo: `Causar dano a ${c.nome}`, titulo: "Dano", acao: () => acao(-1) }} mais={{ rotulo: `Curar ${c.nome}`, titulo: "Cura", acao: () => acao(1) }}/>
      <span className="ini-v2-temp">{c.daFicha && <PvTemporarios c={c} naFicha={naFicha}/>}</span>
      {aguardandoFicha && <small className="muted" role="status">lendo a ficha…</small>}
      <div className="ini-pv-trilho" aria-hidden="true"><div className="ini-pv-preenchimento" style={{ width: `${pct}%` }} data-baixo={pct <= 25 ? "true" : undefined}/></div></div> : <span className="muted ini-v2-pv">Sem PV</span>}
    {vital && (vital.estado === "morto" ? <small className="ini-vital"><RotuloVital estado="morto"/></small> : c.pvMax && c.pv === 0 ? <button type="button" className="btn-secondary ini-vital" onClick={vital.confirmarMorte} aria-label={`Confirmar morte de ${c.nome}`}>Confirmar morte</button> : null)}
    <div className="ini-v2-cond">
      {exaustao > 0 && <button type="button" className="btn-secondary ini-cond-novo" onClick={() => setVerExaustao(true)} aria-label={`Exaustão de ${c.nome}: nível ${exaustao}`}>Exaustão {exaustao}{exaustao >= 6 ? " · morte" : exaustao >= 5 ? " · sem deslocamento" : exaustao >= 3 ? " · desvantagem em ataques e salvaguardas" : " · desvantagem em testes"}</button>}
      {condicoes.map(k => <span key={k} className="ini-cond" style={{ "--h": matiz(k) } as React.CSSProperties}>
        <button type="button" className="ini-cond-nome" onClick={() => setInfo(k)} aria-label={`Ver a condição ${k}`}>{k}</button>
        <button type="button" className="ini-cond-x" onClick={() => condicao(k, false)} aria-label={`Remover condição ${k} de ${c.nome}`}><X size={12} aria-hidden="true"/></button></span>)}
      <Flutuante rotulo={`Condições de ${c.nome}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
          <button ref={ref} type="button" className="btn-secondary ini-cond-novo" aria-label={`Adicionar condição a ${c.nome}`} aria-expanded={aberto} onClick={alternar}><Plus size={13} aria-hidden="true"/> Condição</button>}>
        {() => <div className="ini-cond-lista" role="group" aria-label="Condições">{CONDICOES_5E.map(k => <label key={k}><input type="checkbox" checked={condicoes.includes(k)} onChange={e => condicao(k, e.target.checked)}/> {k}</label>)}</div>}
      </Flutuante>
    </div>
    {info && <Modal titulo={info} onFechar={() => setInfo(null)} largura={420}><p>{CONDICOES_TEXTO[info] ?? "Sem descrição."}</p><p className="muted">Condições do SRD 5.1 (2014).</p></Modal>}
    {verExaustao && <Modal titulo={`Exaustão: nível ${exaustao}`} onFechar={() => setVerExaustao(false)} largura={420}><ul>{efeitosDaExaustao(exaustao).map(t => <li key={t}>{t}</li>)}</ul>
      <p className="muted">Estado da ficha. A Iniciativa aplica a desvantagem na rolagem de iniciativa e o PV máximo; ataques, salvaguardas e deslocamento{exaustao >= 2 ? ` (um deslocamento de 9 m passa a ${String(deslocamentoComExaustao(9, exaustao)).replace(".", ",")} m)` : ""} são aplicados na mesa.</p></Modal>}
    {renomeando !== null && <Modal titulo="Renomear combatente" onFechar={() => setRenomeando(null)} largura={380}
      acoes={<><button type="button" className="btn-secondary" onClick={() => setRenomeando(null)}>Cancelar</button><button type="button" className="btn-primary" disabled={!renomeando.trim()} onClick={() => { aplicar(e => renomearCombatente(e, c.id, renomeando)); setRenomeando(null); }}>Salvar</button></>}>
      <label>Nome<input aria-label="Nome do combatente" value={renomeando} maxLength={60} onChange={e => setRenomeando(e.target.value)} autoFocus/></label></Modal>}
  </li>;
}
