// Aba própria de uma criatura em jogo (de um encontro ou avulsa no combate). Lê as MESMAS lojas da Iniciativa e dos Encontros:
// não há cópia do estado. Enquanto a criatura está no combate, grava-se nele e o encontro espelha.
import { useEffect } from "react";
import { AcessoRestrito, SemCampanha, useEscopo } from "./CombateCompartilhado";
import { configurarCriatura, agirNoCombatente } from "./combate";
import { lerRefDeCriatura, criaturaEmJogoSpec } from "./compendio/navegacao";
import { useLojaEncontros } from "./Encontros";
import { agirNoEncontro, espelharDoCombate, normalizarLoot } from "./estadoEncontro";
import { FichaDaInstancia } from "./FichaDaInstancia";
import { useLojaCombate } from "./Iniciativa";
import { TesouroDaCriatura } from "./LootEncontro";
import { useNuvem } from "./nuvem";
import { registrarTitulo } from "./registrosStore";
import { Carregando, FalhaDeConsulta } from "./ui/Carregando";
import type { AcaoCriatura } from "./vitais/criatura";
import type { TabSpec } from "./workspace";

export function CriaturaPagina({ id }: { id: string; onOpenContent?: (s: TabSpec) => void }) {
  const { userId, campaignId, podeGerenciar } = useEscopo(), nuvem = useNuvem();
  const combate = useLojaCombate(userId, campaignId, podeGerenciar, nuvem), encontros = useLojaEncontros(userId, campaignId, podeGerenciar, nuvem);
  const onde = lerRefDeCriatura(id);
  const noCombate = combate.estado.status === "pronto" ? combate.estado.valor : undefined, lista = encontros.estado.status === "pronto" ? encontros.estado.valor : undefined;
  const k = noCombate?.combatentes.find(c => ("combatente" in onde ? c.id === onde.combatente : c.encontro?.encontroId === onde.encontro && c.encontro.criaturaId === onde.criatura));
  const encontroId = "encontro" in onde ? onde.encontro : k?.encontro?.encontroId, criaturaId = "criatura" in onde ? onde.criatura : k?.encontro?.criaturaId;
  const enc = lista?.find(e => e.id === encontroId), atual = enc?.atual?.criaturas.find(c => c.id === criaturaId);
  const participante = enc?.participantes.find(p => p.id === (atual?.participanteId ?? criaturaId?.split("#")[0]));
  const config = participante && configurarCriatura(participante, Number(criaturaId?.split("#")[1]) || 1);
  const ref = k?.ref ?? participante?.ref, monstroId = ref?.tipo === "monstro" ? ref.id : undefined;
  const nome = k?.nome ?? atual?.nome ?? config?.nome ?? participante?.nome ?? "Criatura";
  useEffect(() => { if (monstroId) registrarTitulo(id, nome); }, [id, nome, monstroId]);

  if (!userId || !campaignId) return <SemCampanha titulo="Criatura"/>;
  if (!podeGerenciar) return <AcessoRestrito titulo="Criatura"/>;
  if (combate.estado.status === "erro" || encontros.estado.status === "erro") return <div className="content"><FalhaDeConsulta texto="Não foi possível ler o combate e os encontros." onTentar={() => { combate.tentar(); encontros.tentar(); }}/></div>;
  if (!noCombate || !lista) return <div className="content"><Carregando texto="Carregando a criatura…"/></div>;
  if (!monstroId) return <div className="content"><p className="notice" role="status">Esta criatura não está mais no combate nem no encontro desta campanha.</p></div>;

  const agir = (acao: AcaoCriatura) => {
    if (k) {
      const novo = agirNoCombatente(noCombate, k.id, acao).combatentes.find(c => c.id === k.id)!;
      if (combate.aplicar(e => agirNoCombatente(e, k.id, acao)) && enc && criaturaId) encontros.aplicar(l => l.map(x => (x.id === enc.id ? espelharDoCombate(x, criaturaId, novo) : x)));
    } else if (enc && criaturaId) encontros.aplicar(l => l.map(x => (x.id === enc.id ? agirNoEncontro(x, criaturaId, acao) : x)));
  };
  const notas = (texto: string) => {
    const t = texto || undefined;
    if (k) combate.aplicar(e => ({ ...e, combatentes: e.combatentes.map(c => (c.id === k.id ? { ...c, notas: t } : c)) }));
    if (enc && participante) encontros.aplicar(l => l.map(x => (x.id === enc.id ? { ...x, participantes: x.participantes.map(p => (p.id === participante.id ? { ...p, notas: t } : p)), ...(x.atual ? { atual: { ...x.atual, criaturas: x.atual.criaturas.map(c => (c.id === criaturaId ? { ...c, notas: t } : c)) } } : {}) } : x)));
  };
  const instancia = { ...(k ?? atual ?? { pv: config?.pv, pvMax: config?.pv, ca: config?.ca, notas: config?.notas }), habilidades: participante?.habilidades };
  const temPv = !!(k?.pvMax ?? atual?.pvMax ?? config?.pv);
  const aba = criaturaEmJogoSpec("encontro" in onde ? onde : { combatente: onde.combatente }, nome);
  return <div className="content"><FichaDaInstancia emPagina monstroId={monstroId} nome={nome} instancia={instancia} aba={aba} onFechar={() => undefined}
    onAgir={temPv ? agir : undefined} onNotas={notas}
    tesouro={enc && criaturaId && atual ? <TesouroDaCriatura enc={enc} criaturaId={criaturaId} nome={nome} coleta={encontros.coleta} salvar={n => encontros.aplicar(l => l.map(x => (x.id === n.id ? normalizarLoot(n, x) : x)))}/> : undefined}/></div>;
}
