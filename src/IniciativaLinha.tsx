// Linha de um combatente da Iniciativa: layout estável (identidade, iniciativa, PV e ações em posições fixas), PV temporários e
// condições em janelas flutuantes, resultado da rolagem em balão e ações no menu de reticências.
import { focoAutomatico } from "./ui/focoAutomatico";
import { RodapeFormulario } from "./ui/RodapeFormulario";
import { Dices, Heart, Skull, Swords, Pencil, Gift, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { agirNoCombatente, aplicarEfeito, ajustarPrazoDoEfeito, removerEfeito, definirIniciativa, definirPvCombatente, moverNoEmpate, mudarLado, renomearCombatente, rolarD20, textoRolagem, type EstadoCombate, type Lado, type Rolagem } from "./combate";
import { numero, rotuloLado } from "./CombateCompartilhado";
import { ControleNumerico } from "./ControleNumerico";
import { CriaturaIdentidade } from "./CriaturaIdentidade";
import { criaturaEmJogoSpec } from "./compendio/navegacao";
import { BarraDeVida } from "./ui/BarraDeVida";
import { Condicoes } from "./ui/Condicoes";
import { EfeitosDeCombate } from "./ui/EfeitosDeCombate";
import { Exaustao } from "./ui/Exaustao";
import { pvMaximoComExaustao } from "./ficha/estadoJogo";
import type { AcaoCriatura } from "./vitais/criatura";
import { PvTemporarios } from "./ui/PvTemporarios";
import { RotuloVital } from "./npc/ControleVital";
import type { EstadoVitalidade } from "./npc/estado";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { Modal } from "./ui/Modal";
import type { CombatenteVivo } from "./vitais/combate";
import type { AcaoVital } from "./vitais/vitais";
import type { HabilidadesDaInstancia, Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";

export type Aplicar = (fn: (e: EstadoCombate) => EstadoCombate) => boolean;
const LADOS: Lado[] = ["aliado", "inimigo", "neutro"];

type Props = { /** NPC com ficha de criatura: dá a consulta rápida no celular. */ criaturaNpc?: Monstro; /** Quem tem identidade persistente: 0 PV não é morte; o mestre confirma. */ vital?: { estado: EstadoVitalidade; confirmarMorte: () => void };
  c: CombatenteVivo; atual: boolean; aplicar: Aplicar; naFicha: (c: CombatenteVivo, a: AcaoVital) => boolean; aguardandoFicha: boolean; aoRemover: () => void; bonus: number; retrato: string | null;
  rolagem?: Rolagem; aoRolar: (r: Rolagem) => void; /** Abre o loot da criatura (só quando veio de um encontro). */ aoLoot?: () => void; /** Aba Tesouro da ficha da criatura. */ tesouro?: ReactNode; /** Ações e características próprias da criatura (personalizadas no encontro). */ habilidades?: HabilidadesDaInstancia; /** Grava o nível de exaustão na ficha do personagem. */ aoExaustao?: (nivel: number) => void };

export function Linha({ criaturaNpc, c, atual, aplicar, naFicha, aguardandoFicha, aoRemover, vital, bonus, retrato, rolagem, aoRolar, aoLoot, aoExaustao, tesouro, habilidades }: Props) {
  const [valor, setValor] = useState("1"), [renomeando, setRenomeando] = useState<string | null>(null), [balao, setBalao] = useState(false);
  const exaustao = c.exaustao ?? 0;
  const quantia = () => { const n = valor.trim() === "" ? 1 : numero(valor); return n !== undefined && Number.isInteger(n) && n > 0 ? n : null; };
  const acao = (sinal: 1 | -1) => {
    const n = quantia(); if (n === null || aguardandoFicha) return;
    if (naFicha(c, sinal < 0 ? { tipo: "dano", valor: n } : { tipo: "cura", valor: n, maximo: c.pvMax! })) { setValor("1"); return; }
    if (aplicar(e => agirNoCombatente(e, c.id, { tipo: sinal < 0 ? "dano" : "cura", valor: n }))) setValor("1");
  };
  // criatura sem ficha: o estado de combate fica no próprio combatente, com as mesmas regras da ficha de personagem
  const agir = (a: AcaoCriatura) => void aplicar(e => agirNoCombatente(e, c.id, a));
  const pvMax = c.daFicha || !c.pvMax ? c.pvMax : pvMaximoComExaustao(c.pvMax, exaustao);
  const comNiveis = !!c.daFicha || (!!c.pvMax && !(c.ref?.tipo === "personagem"));
  const condicao = (k: string, ativa: boolean) => { if (!aguardandoFicha && !naFicha(c, { tipo: "condicao", nome: k, ativa })) agir({ tipo: "condicao", nome: k, ativa }); };
  const [dadoFisico, setDadoFisico] = useState<string | null>(null);
  const modificador = bonus + (c.modificadores ?? []).reduce((s, m) => s + (m.alvo === "initiative" ? m.valor : 0), 0);
  const rolar = () => { const r = rolarD20(modificador, undefined, exaustao >= 1);   // iniciativa é um teste de Destreza
    aoRolar(r); aplicar(e => definirIniciativa(e, c.id, r.total)); };
  // o resultado aparece num balão junto ao dado e some sozinho
  useEffect(() => { if (!rolagem) return; setBalao(true); const t = setTimeout(() => setBalao(false), 4000); return () => clearTimeout(t); }, [rolagem]);
  const condicoes = c.condicoes ?? [];
  const personagem = c.ref?.tipo === "personagem" || c.ref?.tipo === "npc";
  const acoes: AcaoDeMenu[] = [
    ...(!personagem ? [{ rotulo: "Renomear", icone: Pencil, acao: () => setRenomeando(c.nome) }] : []),
    ...LADOS.filter(l => l !== c.lado).map(l => ({ rotulo: `Passar para ${rotuloLado[l].toLowerCase()}s`, icone: Swords, acao: () => void aplicar(e => mudarLado(e, c.id, l)) })),
    ...(!c.daFicha && c.pvMax ? [c.pv === 0 ? { rotulo: "Restaurar PV", icone: Heart, acao: () => void aplicar(e => definirPvCombatente(e, c.id, c.pvMax!)) } : { rotulo: "Marcar como caído (0 PV)", icone: Skull, acao: () => void aplicar(e => definirPvCombatente(e, c.id, 0)) }] : []),
    ...(aoLoot ? [{ rotulo: "Colher materiais", icone: Gift, acao: aoLoot }, { rotulo: "Distribuir tesouro", icone: Gift, acao: aoLoot }] : []),
    ...(c.iniciativa === undefined ? [] : [
      { rotulo: "Subir no empate", icone: Swords, acao: () => aplicar(e => moverNoEmpate(e, c.id, -1)) },
      { rotulo: "Descer no empate", icone: Swords, acao: () => aplicar(e => moverNoEmpate(e, c.id, 1)) },
    ]),
    { rotulo: "Informar d20 físico", icone: Dices, acao: () => setDadoFisico("") },
    { rotulo: "Remover da iniciativa", icone: Trash2, perigo: true, separa: true, acao: aoRemover }];
  return <li className={`ini-item ini-v2 lado-${c.lado}${c.pvMax && c.pv === 0 ? " derrotado" : ""}${atual ? " atual" : ""}`} aria-current={atual ? "true" : undefined}>
    <div className="ini-v2-id" title={c.nome}>
      <CriaturaIdentidade preservarAba criaturaDoNpc={criaturaNpc} consultaRapida={c.ref?.tipo === "monstro" || (c.ref?.tipo === "npc" && criaturaNpc) ? { pv: c.pv, pvMax: c.pvMax, ca: c.ca === undefined ? undefined : c.ca + (c.modificadores ?? []).reduce((s, m) => s + (m.alvo === "ac" ? m.valor : 0), 0), habilidades } : undefined} nome={c.nome} tipo={c.ref?.tipo ?? "avulso"} retrato={retrato} referencia={c.ref} instancia={{ ...c, habilidades }} tesouro={tesouro} onAgir={c.ref?.tipo === "monstro" ? agir : undefined}
        aba={c.ref?.tipo === "monstro" ? criaturaEmJogoSpec(c.encontro ? { encontro: c.encontro.encontroId, criatura: c.encontro.criaturaId } : { combatente: c.id }, c.nome) : undefined}
        detalhes={<>{rotuloLado[c.lado]}{c.ref ? (c.ref.tipo === "monstro" ? " · Bestiário" : c.ref.tipo === "npc" ? " · NPC" : " · personagem") : ""}{c.ca ? ` · CA ${c.ca + (c.modificadores ?? []).reduce((s, m) => s + (m.alvo === "ac" ? m.valor : 0), 0)}` : ""}</>}/>
    </div>
    <div className="ini-v2-ini">
      <label className="ini-valor"><span>Iniciativa</span><input aria-label={`Iniciativa de ${c.nome}`} inputMode="decimal" title="Informe o resultado total, já com o modificador" placeholder="Pendente" defaultValue={c.iniciativa ?? ""} key={c.iniciativa}
        onBlur={e => { const n = numero(e.target.value); if (n !== undefined && n !== c.iniciativa) aplicar(x => definirIniciativa(x, c.id, n)); }}/></label>
      {dadoFisico !== null && <Modal titulo="Iniciativa com d20 físico" onFechar={() => setDadoFisico(null)}>
        <form onSubmit={e => { e.preventDefault(); const dado = Number(dadoFisico); if (!Number.isInteger(dado) || dado < 1 || dado > 20) return;
          const total = dado + modificador;
          if (aplicar(x => definirIniciativa(x, c.id, total))) { aoRolar({ dado, modificador, total }); setDadoFisico(null); }
        }}>
          <label>Resultado do d20<input type="number" min={1} max={20} required value={dadoFisico} onChange={e => setDadoFisico(e.target.value)}/></label>
          <p>Modificador: {modificador >= 0 ? "+" : ""}{modificador}</p>
          <button type="submit" className="btn-primary">Confirmar iniciativa</button>
        </form>
      </Modal>}
      <span className="ini-v2-dado"><button type="button" className="btn-secondary ini-icone" onClick={rolar} aria-label={`Rolar iniciativa de ${c.nome}`} title={(bonus ? `1d20 ${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}` : "1d20") + (exaustao >= 1 ? " com desvantagem (exaustão)" : "")}><Dices size={15} aria-hidden="true"/></button>
        {rolagem && balao && <span className="ini-balao" role="status" aria-label={`Resultado da rolagem de ${c.nome}`}>{textoRolagem(rolagem)}</span>}</span>
    </div>
    <div className="ini-v2-menu"><MenuDeAcoes rotulo={`Ações de ${c.nome}`} titulo={c.nome} acoes={acoes}/></div>
    {c.notas && <details className="ini-v2-notas muted"><summary>Notas</summary><small>{c.notas}</small></details>}
    {c.pvMax ? <div className="ini-v2-pv">
      <span className="ini-pv-texto"><BarraDeVida atual={c.pv ?? 0} maximo={pvMax!} temporarios={c.daFicha ? undefined : c.temp} morto={exaustao >= 6} rotulo={`Barra de PV de ${c.nome}`} texto={<span aria-label={`PV de ${c.nome}`}>PV {c.pv}/{pvMax}{c.pv === 0 ? " · caído" : ""}</span>}/></span>
      <ControleNumerico campo={{ "aria-label": `Quantidade de dano ou cura de ${c.nome}`, value: valor, onChange: e => setValor(e.target.value), placeholder: "1" }} menos={{ rotulo: `Causar dano a ${c.nome}`, titulo: "Dano", acao: () => acao(-1) }} mais={{ rotulo: `Curar ${c.nome}`, titulo: "Cura", acao: () => acao(1) }}/>
      <span className="ini-v2-temp">{comNiveis && <PvTemporarios de={c.nome} atual={c.temp ?? 0} onDefinir={valor => { if (!aguardandoFicha && !naFicha(c, { tipo: "temporarios", valor })) agir({ tipo: "temporarios", valor }); }}/>}</span>
      {aguardandoFicha && <small className="muted" role="status">lendo a ficha…</small>}
      </div> : <span className="muted ini-v2-pv">Sem PV</span>}
    {vital && (vital.estado === "morto" ? <small className="ini-vital"><RotuloVital estado="morto"/></small> : c.pvMax && c.pv === 0 ? <button type="button" className="btn-secondary ini-vital" onClick={vital.confirmarMorte} aria-label={`Confirmar morte de ${c.nome}`}>Confirmar morte</button> : null)}
    {aoLoot && !personagem && !!c.pvMax && c.pv === 0 && <button type="button" className="btn-secondary ini-vital" onClick={aoLoot} aria-label={`Colher materiais de ${c.nome}`}>Colher materiais</button>}
    <div className="ini-v2-cond">
      {comNiveis && (c.daFicha ? (exaustao > 0 || aoExaustao) && <Exaustao de={c.nome} nivel={exaustao} onNivel={aoExaustao}/> : <Exaustao de={c.nome} nivel={exaustao} onNivel={nivel => agir({ tipo: "exaustao", nivel })}/>)}
      <Condicoes de={c.nome} ativas={condicoes} semExaustao={comNiveis} onAlternar={condicao}/>
      <EfeitosDeCombate de={c.nome} efeitos={c.efeitos ?? []} onAplicar={x => void aplicar(e => aplicarEfeito(e, c.id, x))} onRemover={id => void aplicar(e => removerEfeito(e, c.id, id))} onPrazo={(id, d) => void aplicar(e => ajustarPrazoDoEfeito(e, c.id, id, d))}/>
    </div>
    {renomeando !== null && <Modal titulo="Renomear combatente" onFechar={() => setRenomeando(null)} largura={380}
      acoes={<RodapeFormulario podeSalvar={!!renomeando.trim()} onSalvar={() => { aplicar(e => renomearCombatente(e, c.id, renomeando)); setRenomeando(null); }} onCancelar={() => setRenomeando(null)}/>}>
      <label>Nome<input aria-label="Nome do combatente" value={renomeando} maxLength={60} onChange={e => setRenomeando(e.target.value)} autoFocus={focoAutomatico}/></label></Modal>}
  </li>;
}
