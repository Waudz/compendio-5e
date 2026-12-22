import { useComRetratosDosNpcs } from "./npc/RetratoDoNpc";
import { Esqueleto } from "./ui/Esqueleto";
import { useBancoDeNpcs, useFichasComNpcs, useVidas } from "./npc/estado";
import { confirmarApp } from "./ui/ConfirmarGlobal";
import { BuscaCombatentes, type EscolhaDeCombatentes } from "./BuscaCombatentes";
import { PreparacaoDaIniciativa } from "./PreparacaoDaIniciativa";
import { useFecharMenu } from "./useFecharMenu";
import { Linha, type Aplicar } from "./IniciativaLinha";
import { ChevronLeft, ChevronRight, Ellipsis, LayoutGrid, List, Plus, RotateCcw, Swords, Trash2, Columns2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Aviso } from "./Diario";
import { definirExaustao } from "./ficha/estadoJogo";
import { useUnsavedGuard } from "./unsaved";
import { adicionar, apto, nomeCombatenteDisponivel, chaveCombate, combateVazio, definirIniciativa, enviarParaCombate, iniciarCombate, lerCombate, novoId, ordenar, proximoTurno, reiniciarRodadas, remover, turnoAnterior, type EstadoCombate, type Lado } from "./combate";
import { useNuvem, type ApisNuvem } from "./nuvem";
import { useFichas } from "./RegistrosContext";
import { comEstadoDasFichas, idDePersonagem, idsDePersonagens, useMaximos, type CombatenteVivo } from "./vitais/combate";
import { useVitais } from "./vitais/loja";
import type { AcaoVital } from "./vitais/vitais";
import { useLinhaRemota, type SyncRemoto } from "./useLinhaRemota";
import { rolarD20, type Rolagem } from "./combate";
import { useLojaEncontros } from "./Encontros";
import { adotarAvulsos, encontroDoCombateAvulso } from "./avulsos";
import { Modal } from "./ui/Modal";
import { LootDaCriatura, LootDoCombate, TesouroDaCriatura } from "./LootEncontro";
import { normalizarLoot } from "./estadoEncontro";
import { useRetratosPersonagens } from "./RetratoCombate";
import { FaixaTurnos } from "./FaixaTurnos";
import { estadoDe, marcarEnviado, sincronizarComCombate } from "./estadoEncontro";
import { EVENTO, type Estado, useArmazenado, rotuloLado, numero, useEscopo, SemCampanha, AcessoRestrito, ErroArmazenamento, ModoArmazenamento, BackupLocal, modAtributo, type VisualizacaoCombate, chaveVisualizacaoCombate, lerVisualizacaoCombate } from "./CombateCompartilhado";
export { NuvemContext, type ApisNuvem, type VisualizacaoCombate, chaveVisualizacaoCombate, lerVisualizacaoCombate } from "./CombateCompartilhado";
export { EncontrosPanel } from "./Encontros";
// ---------------------------------------------------------------- Iniciativa
/** Combate: mesmo contrato nos dois modos. `aplicar` recebe uma função sobre o estado mais recente. */
/** Compara o conteúdo, sem depender da ordem das chaves (o que é lido do servidor vem reordenado). */
const mesmoConteudo = (a: unknown, b: unknown) => estavel(a) === estavel(b);
const estavel = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p.localeCompare(q))) : x));
export function useLojaCombate(userId: string | null, campaignId: string | null, podeGerenciar: boolean, nuvem: ApisNuvem | null) {
  const ativo = !!(userId && campaignId && podeGerenciar);
  const local = useArmazenado<EstadoCombate>(ativo && !nuvem ? chaveCombate(userId!, campaignId!) : null, lerCombate);
  const aviso = campaignId ? `nuvem:combate:${campaignId}` : null;
  const remoto = useLinhaRemota<EstadoCombate>({ api: ativo && nuvem ? nuvem.combate : null, campaignId: ativo && nuvem ? campaignId : null, vazio: combateVazio, chaveBackup: ativo && nuvem ? `compendio5e:combate-nuvem:${userId}:${campaignId}` : null,
    // a mesma criatura pode estar aberta em outro painel: quem grava avisa, e os demais releem
    aoSalvar: () => { if (aviso) window.dispatchEvent(new CustomEvent(EVENTO, { detail: aviso })); } });
  // um envio de encontro (outra aba/painel) avisa por evento: relê, a não ser que haja alteração minha ainda não gravada
  useEffect(() => {
    if (!nuvem || !campaignId) return;
    const aoMudar = (e: Event) => { if ((e as CustomEvent<string>).detail === `nuvem:combate:${campaignId}`) void remoto.reler(); };
    window.addEventListener(EVENTO, aoMudar); return () => window.removeEventListener(EVENTO, aoMudar);
  }, [nuvem, campaignId, remoto.reler]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (nuvem) {
    const estado: Estado<EstadoCombate> = remoto.carga.status === "pronto" ? { status: "pronto", valor: remoto.carga.valor } : remoto.carga.status === "erro" ? { status: "erro", mensagem: remoto.carga.mensagem } : { status: "carregando" };
    return { nuvem: true as const, estado, aplicar: (fn: (e: EstadoCombate) => EstadoCombate) => remoto.alterar(fn), sync: remoto.sync, mensagem: remoto.mensagem, sujo: remoto.sujo, salvar: async () => { remoto.tentarAgora(); return remoto.sync === "salvo"; },
      tentar: remoto.tentarAgora, recarregar: remoto.recarregar, descartar: () => void remoto.recarregar(),
      finalizar: async (): Promise<string | null> => { const r = await remoto.finalizar(); return r.ok ? null : r.mensagem; },
      /** Há uma linha no servidor (mesmo sem participantes): ainda dá para finalizar. */ existe: remoto.versaoAtual() > 0,
      copia: remoto.copia, restaurarCopia: remoto.restaurarCopia, descartarCopia: remoto.descartarCopia };
  }
  return { nuvem: false as const, estado: local.estado, aplicar: (fn: (e: EstadoCombate) => EstadoCombate) => local.alterar(fn), sync: "salvo" as SyncRemoto, mensagem: null, sujo: local.estado.status === "pronto" && !!local.estado.falhaGravacao,
    salvar: async () => local.salvarPendente(), tentar: local.tentar, recarregar: async () => local.tentar(), descartar: local.descartar,
    finalizar: async (): Promise<string | null> => { local.alterar(() => combateVazio()); return null; },
    existe: false, copia: null, restaurarCopia: () => false, descartarCopia: () => {} };
}

export function IniciativaPanel() {
  const { userId, campaignId, podeGerenciar } = useEscopo();
  const nuvem = useNuvem(), fichas = useFichas();
  const loja = useLojaCombate(userId, campaignId, podeGerenciar, nuvem);
  const { estado, aplicar } = loja;
  useUnsavedGuard("secao:iniciativa", loja.sujo, loja.salvar);
  // PV, PV temporários e condições dos PERSONAGENS com ficha são os DA FICHA (fonte única): lidos em tempo real e alterados por operação.
  // NPC com ficha de criatura passa pela mesma fila: a API abaixo atende fichas e NPCs
  const comNpcs = useFichasComNpcs(fichas, podeGerenciar), vidas = useVidas(podeGerenciar), bancoDeNpcs = useBancoDeNpcs();
  const idsPj = podeGerenciar && estado.status === "pronto" ? idsDePersonagens(estado.valor).filter(id => comNpcs.criaturas.has(id) || !estado.valor.combatentes.some(c => c.ref?.tipo === "npc" && c.ref.id === id)) : [];
  const vit = useVitais(podeGerenciar ? comNpcs.api : null, idsPj, campaignId);
  const linhasPj = idsPj.flatMap(id => { const l = vit.ver(id); return l ? [l] : []; });
  const maximos = useMaximos(linhasPj);
  const [nome, setNome] = useState(""), [ini, setIni] = useState(""), [pv, setPv] = useState(""), [lado, setLado] = useState<Lado>("inimigo");
  const [visualizacao, setVisualizacao] = useState<VisualizacaoCombate>("cartoes"), [erroFinalizar, setErroFinalizar] = useState<string | null>(null);
  const [menuTurno, setMenuTurno] = useState(false), menuTurnoRef = useRef<HTMLDivElement>(null), gatilhoTurnoRef = useRef<HTMLButtonElement>(null);
  useFecharMenu(menuTurno, menuTurnoRef, gatilhoTurnoRef, () => setMenuTurno(false));
  const [separarLados, setSepararLados] = useState(true), [lootDe, setLootDe] = useState<{ encontroId: string; criaturaId: string; nome: string; npcId?: string }>();
  const [mods, setMods] = useState<Record<string, number>>({});   // bônus de iniciativa por combatente (monstros: Destreza do catálogo)
  const [rolagens, setRolagens] = useState<Record<string, Rolagem>>({});   // última rolagem de cada um (só para mostrar; o resultado já está na iniciativa)
  const retratos = useComRetratosDosNpcs(useRetratosPersonagens(campaignId));
  const [finalizando, setFinalizando] = useState(false);
  const lojaEnc = useLojaEncontros(userId, campaignId, podeGerenciar, nuvem), encontros = lojaEnc.estado;
  useEffect(() => {
    try { setVisualizacao(lerVisualizacaoCombate(localStorage.getItem(chaveVisualizacaoCombate(userId ?? "")))); setSepararLados(localStorage.getItem(`compendio5e:lados-combate:${userId ?? ""}`) !== "unificados"); }
    catch { setVisualizacao("cartoes"); setSepararLados(true); }
  }, [userId]);
  const alterarVisualizacao = (proxima: VisualizacaoCombate) => {
    setVisualizacao(proxima);
    if (userId) try { localStorage.setItem(chaveVisualizacaoCombate(userId), proxima); } catch { /* preferência em memória */ }
  };
  const combate = estado.status === "pronto" ? estado.valor : null;
  const vivo = combate ? comEstadoDasFichas(combate, vit.ver, maximos) : null;
  // o encontro acompanha o combate sozinho (PV, condições, derrotados, nome e iniciativa): uma só verdade, sem botão de atualizar
  useEffect(() => {
    if (!vivo || encontros.status !== "pronto") return;
    const noCombate = new Set(vivo.combatentes.flatMap(c => (c.encontro ? [c.encontro.encontroId] : [])));
    const mudados = new Map(encontros.valor.flatMap(e => { if (!noCombate.has(e.id)) return []; const n = sincronizarComCombate(e, vivo); return mesmoConteudo(n, e) ? [] : [[e.id, n] as const]; }));
    if (mudados.size) lojaEnc.aplicar(l => l.map(x => (mudados.has(x.id) ? sincronizarComCombate(x, vivo) : x)));
  }, [vivo, encontros]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!userId || !campaignId) return <SemCampanha titulo="Iniciativa"/>;
  if (!podeGerenciar) return <AcessoRestrito titulo="Iniciativa"/>;
  /** Inclui no combate; se ele veio de um encontro, quem chega passa a fazer parte dele (e não some ao finalizar). */
  const incluir = (fn: (e: EstadoCombate) => EstadoCombate) => {
    if (!combate) return;
    const encs = encontros.status === "pronto" ? encontros.valor : [], antes = new Set(combate.combatentes.map(c => c.id));
    let proximo = fn(combate);
    const chegaram = new Set(proximo.combatentes.filter(c => !antes.has(c.id)).map(c => c.id));
    const adocao = adotarAvulsos(encs, proximo, chegaram);
    if (adocao) proximo = { ...proximo, combatentes: proximo.combatentes.map(c => (adocao.vinculos.has(c.id) ? { ...c, encontro: { encontroId: adocao.encontro.id, criaturaId: adocao.vinculos.get(c.id)! } } : c)) };
    const novos = proximo.combatentes.filter(c => chegaram.has(c.id));
    if (!aplicar(e => novos.reduce((acc, c) => (acc.combatentes.some(x => x.id === c.id) ? acc : adicionar(acc, c)), e))) return;
    if (adocao) lojaEnc.aplicar(l => l.map(x => (x.id === adocao.encontro.id ? adocao.encontro : x)));
  };
  const submeter = (ev: React.FormEvent) => {
    ev.preventDefault(); if (!combate || !nome.trim()) return;
    const max = numero(pv), valorIni = numero(ini);
    incluir(e => adicionar(e, { nome, iniciativa: valorIni, lado, ...(max && max > 0 ? { pv: max, pvMax: max } : {}) }));
    setNome(""); setIni(""); setPv("");
  };
  /** Uma confirmação, uma inclusão: personagens primeiro, depois NPCs e criaturas do Bestiário juntos (para entrarem uma só vez no encontro em andamento). */
  const adicionarEscolhidos = (escolha: EscolhaDeCombatentes) => {
    // todos os personagens escolhidos entram numa única alteração (uma gravação), não um por um
    if (escolha.personagens.length) aplicar(e => escolha.personagens.reduce((acc, p) => comPersonagem(acc, p, p.pvMax, p.pvAtual), e));
    const jaEsta = (e: EstadoCombate, id: string) => e.combatentes.some(c => (c.ref?.tipo === "personagem" || c.ref?.tipo === "npc") && c.ref.id === id);
    const passos: ((e: EstadoCombate) => EstadoCombate)[] = [], bonusDe: Record<string, number> = {}, rolou: Record<string, Rolagem> = {};
    /* NPC entra uma única vez; o lado começa neutro e a iniciativa é rolada quando a ficha é de criatura. */
    for (const n of escolha.npcs) {
      const id = novoId(), pvs = { pv: n.pvAtual, pvMax: n.pvMax };
      if (n.tipo === "personagem") { passos.push(e => (jaEsta(e, n.id) ? e : adicionar(e, { id, nome: n.nome, lado: "aliado", ...pvs, ref: { tipo: n.tipo, id: n.id } }))); continue; }
      const bonus = modAtributo(n.destreza), r = combate?.preparando ? undefined : rolarD20(bonus);
      bonusDe[id] = bonus; if (r) rolou[id] = r;
      passos.push(e => { if (jaEsta(e, n.id)) return e; const novo = adicionar(e, { id, nome: nomeCombatenteDisponivel(e, n.nome), lado: "neutro", ...pvs, ca: n.ca, ref: { tipo: n.tipo, id: n.id } }); return r ? definirIniciativa(novo, id, r.total) : novo; });
    }
    for (const { monstro: m, quantidade } of escolha.monstros) {
      const bonus = modAtributo(m.atributos.dex);
      for (let i = 0; i < quantidade; i++) {
        const id = novoId(), r = escolha.iniciativa === null && !combate?.preparando ? rolarD20(bonus) : undefined;
        bonusDe[id] = bonus; if (r) rolou[id] = r;
        const valor = r?.total ?? (escolha.iniciativa === null ? undefined : escolha.iniciativa);
        passos.push(e => { const novo = adicionar(e, { id, nome: nomeCombatenteDisponivel(e, quantidade > 1 ? `${m.nome} 1` : m.nome), lado: "inimigo", pv: m.pv, pvMax: m.pv, ca: m.ca, ref: { tipo: "monstro", id: m.id } }); return valor === undefined ? novo : definirIniciativa(novo, id, valor); });
      }
    }
    if (!passos.length) return;
    setMods(x => ({ ...x, ...bonusDe })); setRolagens(x => ({ ...x, ...rolou }));
    incluir(e => passos.reduce((acc, passo) => passo(acc), e));
  };
  const comPersonagem = (e: EstadoCombate, p: { id: string; nome: string }, pvMax: number, pvAtual: number) => e.combatentes.some(c => c.ref?.tipo === "personagem" && c.ref.id === p.id) ? e : adicionar(e, { nome: p.nome, lado: "aliado", ...(pvMax ? { pv: pvAtual ?? pvMax, pvMax } : {}), ref: { tipo: "personagem", id: p.id } });
  const ordem = vivo ? ordenar(vivo.combatentes) : [];
  const inaptos = new Set(vivo?.combatentes.filter(c => !apto(c)).map(c => c.id));
  const ninguemApto = ordem.length > 0 && inaptos.size === ordem.length;
  const removerCombatente: Aplicar = fn => {
    if (!combate) return false;
    const proximo = fn(combate);
    const saiu = combate.combatentes.filter(c => !proximo.combatentes.some(x => x.id === c.id) && c.encontro);
    if (saiu.length && encontros.status !== "pronto") return false;
    const ok = aplicar(fn);
    if (ok && saiu.length) lojaEnc.aplicar(l => l.map(enc => {
      if (!saiu.some(c => c.encontro?.encontroId === enc.id)) return enc;
      return sincronizarComCombate(sincronizarComCombate(enc, vivo ?? combate), comEstadoDasFichas(proximo, vit.ver, maximos));
    }));
    return ok;
  };
  /** Ações e características próprias da criatura no encontro de origem (o Bestiário original não muda). */
  const habilidadesDe = (c: CombatenteVivo) => {
    const enc = c.encontro && encontros.status === "pronto" ? encontros.valor.find(x => x.id === c.encontro!.encontroId) : undefined;
    return enc?.participantes.find(p => p.id === (enc.atual?.criaturas.find(a => a.id === c.encontro!.criaturaId)?.participanteId ?? c.encontro!.criaturaId.split("#")[0]))?.habilidades;
  };
  const tesouroDe = (c: CombatenteVivo) => {
    const enc = c.encontro && encontros.status === "pronto" ? encontros.valor.find(x => x.id === c.encontro!.encontroId) : undefined;
    return enc ? <TesouroDaCriatura enc={enc} criaturaId={c.encontro!.criaturaId} nome={c.nome} coleta={lojaEnc.coleta} salvar={n => lojaEnc.aplicar(l => l.map(x => (x.id === n.id ? normalizarLoot(n, x) : x)))}/> : undefined;
  };
  const doCombate = encontros.status === "pronto" ? encontros.valor.filter(x => combate?.combatentes.some(c => c.encontro?.encontroId === x.id)) : [];
  const avulso = !doCombate.length && combate ? encontroDoCombateAvulso(vivo ?? combate, `Combate de ${new Date().toLocaleDateString("pt-BR")}`) : undefined;
  const finalizar = async (guardar?: typeof avulso) => {
    setFinalizando(false);
    const erro = await loja.finalizar(); setErroFinalizar(erro);
    if (!erro && combate) {   // sobreviventes e PV voltam para os encontros de origem; só conclui sozinho quem não tem pendências
      if (encontros.status === "pronto") lojaEnc.aplicar(l => [...l.map(x => sincronizarComCombate(x, vivo ?? combate, true)), ...(guardar ? [guardar] : [])]);
      else setErroFinalizar("Combate finalizado, mas os encontros não estavam carregados e não foram atualizados. Abra o encontro e conclua-o manualmente.");
    }
  };
  /** Personagem com ficha: a ação vira operação na ficha. Devolve false para o combate tratar (monstros e avulsos). */
  const naFicha = (c: CombatenteVivo, acao: AcaoVital): boolean => {
    const id = idDePersonagem(c);
    if (!c.daFicha || !id || !vit.loja) return false;
    vit.loja.enviar(id, acao); return true;
  };
  /** A exaustão é gravada na própria ficha (mesmo estado, mesmo controle de revisão) e relida em seguida. */
  const mudarExaustao = async (id: string, nivel: number) => {
    if (!fichas) return;
    const atual = await fichas.carregar(id);
    if (!atual.ok || !atual.data) { setErroFinalizar(atual.ok ? "Ficha não encontrada." : atual.error); return; }
    const { draft, revision } = atual.data.ficha;
    const r = await fichas.salvar(id, revision, definirExaustao(draft, nivel));
    setErroFinalizar(r.ok ? null : r.error);
    await vit.loja?.ler([id]);
  };
  const preparando = !!combate?.preparando;
  const busca = (lateral?: React.ReactNode) => combate && <BuscaCombatentes preparando={preparando} lateral={lateral} campaignId={campaignId} encontros={encontros.status === "pronto" ? encontros.valor : null} adicionar={adicionarEscolhidos} emCombate={new Set(combate.combatentes.flatMap(c => [...(c.encontro ? [`${c.encontro.encontroId}:${c.encontro.criaturaId}`] : []), ...(c.ref ? [`${c.ref.tipo}:${c.ref.id}`] : [])]))}
      enviar={enc => { if (!aplicar(e => enviarParaCombate(e, enc))) return; lojaEnc.aplicar(l => l.map(x => x.id === enc.id ? marcarEnviado(x, enc) : x)); }} avulso={<form className="ini-form" onSubmit={submeter} aria-label="Adicionar combatente">
        <label>Nome<input value={nome} onChange={e => setNome(e.target.value)} required maxLength={60}/></label>
        <label>Iniciativa<input inputMode="decimal" value={ini} onChange={e => setIni(e.target.value)} placeholder="0"/></label>
        <label>PV (opcional)<input inputMode="numeric" value={pv} onChange={e => setPv(e.target.value)}/></label>
        <label>Lado<select value={lado} onChange={e => setLado(e.target.value as Lado)}>{(Object.keys(rotuloLado) as Lado[]).map(l => <option key={l} value={l}>{rotuloLado[l]}</option>)}</select></label>
        <button type="submit" className="btn-secondary"><Plus size={15} aria-hidden="true"/> Adicionar</button>
      </form>}/>;
  return <div className="content iniciativa">
    <h1 className="titulo-repetido">Iniciativa</h1>
    {estado.status === "carregando" && <Esqueleto forma="cartoes" n={4} texto="Carregando o combate…"/>}
    {estado.status === "erro" && (nuvem ? <Aviso erro t={estado.mensagem ?? "Não foi possível carregar o combate no servidor."} onRetry={loja.tentar}/> : <ErroArmazenamento onTentar={loja.tentar} onDescartar={loja.descartar} o="o combate"/>)}
    {estado.status === "pronto" && !nuvem && estado.falhaGravacao && <Aviso erro t="Não foi possível salvar o combate. As alterações continuam nesta tela; tente salvar novamente antes de sair." onRetry={loja.tentar}/>}
    {erroFinalizar && <Aviso erro t={erroFinalizar}/>}
    {estado.status === "pronto" && loja.copia && (loja.copia.valor?.combatentes?.length ?? 0) > 0 && <CopiaDoCombate copia={loja.copia} onRestaurar={() => { if (!loja.restaurarCopia()) setErroFinalizar("Resolva o aviso de gravação antes de restaurar a cópia."); }} onDescartar={loja.descartarCopia}/>}
    {vit.erro && <div className="notice err" role="alert" data-testid="aviso-sincronizacao">Fichas não sincronizadas: {vit.erro}{vit.pendentes > 0 ? ` ${vit.pendentes} alteração(ões) aguardando envio.` : ""} <button type="button" className="btn-link" onClick={() => { vit.loja?.tentar(); void vit.loja?.ler(idsPj); }}>Tentar agora</button></div>}
    {combate && <>
      {(!loja.nuvem || loja.sync === "falha" || loja.sync === "conflito" || loja.sync === "permissao") && <ModoArmazenamento nuvem={loja.nuvem} sync={loja.sync} mensagem={loja.mensagem} o="o combate" onTentar={loja.tentar} onRecarregar={() => void loja.recarregar()}/>}
      {loja.nuvem && <BackupLocal chave={chaveCombate(userId, campaignId)} rotulo="combate"/>}
      {preparando ? <PreparacaoDaIniciativa combate={vivo!} campaignId={campaignId} retratos={retratos} bonus={mods} aplicar={aplicar}
        remover={ids => removerCombatente(x => ids.reduce((acc, id) => remover(acc, id), x))} iniciar={() => aplicar(x => iniciarCombate(x, inaptos))} descartar={() => setFinalizando(true)} podeFinalizar={vivo!.combatentes.length > 0 || loja.existe} adicionar={busca()}/> : <>
      <div className="ini-turnos-topo"><FaixaTurnos ordem={ordem} turno={combate.turno} retratos={retratos}/>
      <div className="ini-barra ini-controles-turno">
        <strong role="status" className="ini-rodada">{`Rodada ${combate.rodada}`}</strong>
        <div className="ini-acoes-turno ini-acoes-compactas">
          {/* a preparação (antes da 1ª rodada) é sempre a PreparacaoDaIniciativa: aqui o combate já começou */}
          <button className="btn-secondary ini-turno-icone" aria-label="Turno anterior" title="Turno anterior" onClick={() => aplicar(e => turnoAnterior(e, inaptos))} disabled={!ordem.length || ninguemApto}><ChevronLeft size={18} aria-hidden="true"/></button>
          <button className="btn-secondary ini-proximo-turno" aria-label="Próximo turno" title="Próximo turno" onClick={() => { setMenuTurno(false); aplicar(e => proximoTurno(e, inaptos)); }} disabled={!ordem.length || ninguemApto}>Próximo turno <ChevronRight size={18} aria-hidden="true"/></button>
          <div className="ini-menu-turno" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setMenuTurno(false); }}>
            <button ref={gatilhoTurnoRef} className="btn-secondary ini-turno-icone" aria-label="Mais ações do combate" title="Mais ações do combate" aria-expanded={menuTurno} onClick={() => setMenuTurno(v => !v)}><Ellipsis size={18} aria-hidden="true"/></button>
            {menuTurno && <div ref={menuTurnoRef} className="barra-menu ini-menu-turno-opcoes">
              <button className="btn-secondary" disabled={!ordem.length} onClick={() => { setMenuTurno(false); aplicar(reiniciarRodadas); }}><RotateCcw size={15} aria-hidden="true"/> Reiniciar rodadas</button>
              <button className="btn-secondary ini-finalizar-turno" onClick={() => { setMenuTurno(false); setFinalizando(true); }}><Trash2 size={15} aria-hidden="true"/> Finalizar combate</button>
            </div>}
          </div>
        </div>
      </div>
      </div>
      {ninguemApto && <p className="notice" role="status">Nenhum combatente apto a agir. Recupere PV de alguém ou finalize o combate.</p>}
      {busca(<div className="ini-visualizacao" role="group" aria-label="Visualização dos combatentes">
        <button type="button" className={visualizacao === "cartoes" ? "btn-secondary selecionado" : "btn-secondary"} aria-label="Cartões" title="Cartões" aria-pressed={visualizacao === "cartoes"} onClick={() => alterarVisualizacao("cartoes")}><LayoutGrid size={15} aria-hidden="true"/> Cartões</button>
        <button type="button" className={visualizacao === "lista" ? "btn-secondary selecionado" : "btn-secondary"} aria-label="Lista compacta" title="Lista compacta" aria-pressed={visualizacao === "lista"} onClick={() => alterarVisualizacao("lista")}><List size={15} aria-hidden="true"/> Lista compacta</button>
        <button type="button" className="btn-secondary" aria-label={separarLados ? "Lados separados" : "Lados unificados"} title={separarLados ? "Lados separados" : "Lados unificados"} aria-pressed={separarLados} onClick={() => { const v = !separarLados; setSepararLados(v); try { localStorage.setItem(`compendio5e:lados-combate:${userId}`, v ? "separados" : "unificados"); } catch { /* preferência em memória */ } }}><Columns2 size={15} aria-hidden="true"/><span className="sr-only">{separarLados ? "Lados separados" : "Lados unificados"}</span></button>
      </div>)}
      {encontros.status === "pronto" && <LootDoCombate coleta={lojaEnc.coleta}
        encontros={encontros.valor.filter(x => estadoDe(x) === "em_combate" || combate.combatentes.some(c => c.encontro?.encontroId === x.id))}
        salvar={n => lojaEnc.aplicar(l => l.map(x => (x.id === n.id ? normalizarLoot(n, x) : x)))}/>}
      {ordem.length === 0
        ? <div className="placeholder vazio" role="status"><Swords size={30} aria-hidden="true"/><strong>Nenhum combate ativo</strong></div>
        : <div role="group" aria-label="Combatentes" className={separarLados ? "ini-grupos separados" : "ini-grupos"}>{(separarLados ? (["aliado", "inimigo", "neutro"] as Lado[]).map(l => ({ titulo: rotuloLado[l], grupo: (vivo!.combatentes as CombatenteVivo[]).filter(c => c.lado === l) })).filter(g => g.grupo.length) : [{ titulo: "", grupo: vivo!.combatentes as CombatenteVivo[] }]).map(({ titulo, grupo }) => <section key={titulo || "todos"} className="ini-grupo">{titulo && <h3>{titulo}</h3>}<ol className={`ini-lista ${visualizacao === "lista" ? "ini-lista-compacta" : "ini-lista-cartoes"}`} aria-label={titulo || "Ordem de iniciativa"}>{grupo.map(c => <Linha key={c.id} c={c} atual={c.id === combate.turno} aplicar={aplicar} naFicha={naFicha} aguardandoFicha={!!idDePersonagem(c) && !!fichas && !c.daFicha && !vit.carregado} aoRemover={() => removerCombatente(e => remover(e, c.id))} vital={bancoDeNpcs && idDePersonagem(c) ? { estado: vidas.estadoDe(idDePersonagem(c)!), confirmarMorte: () => { void confirmarApp(`Confirmar a morte de ${c.nome}? O estado vital muda para Morto; a ficha, a história e os vínculos continuam.`, { titulo: "Confirmar morte", acao: "Confirmar morte", perigo: true }).then(ok => { if (ok) void vidas.definir(idDePersonagem(c)!, "morto"); }); } } : undefined} bonus={mods[c.id] ?? 0} aoExaustao={c.ref?.tipo === "personagem" && c.daFicha ? n => void mudarExaustao(c.ref!.id, n) : undefined} retrato={c.ref?.tipo === "personagem" ? retratos.get(c.ref.id) ?? null : null} rolagem={rolagens[c.id]} aoLoot={c.encontro && encontros.status === "pronto" ? () => setLootDe({ encontroId: c.encontro!.encontroId, criaturaId: c.encontro!.criaturaId, nome: c.nome, ...(c.ref?.tipo === "npc" ? { npcId: c.ref.id } : {}) }) : undefined} aoRolar={r => setRolagens(x => ({ ...x, [c.id]: r }))} tesouro={tesouroDe(c)} habilidades={habilidadesDe(c)} criaturaNpc={c.ref?.tipo === "npc" ? comNpcs.criaturas.get(c.ref.id) : undefined}/>)}</ol></section>)}</div>}
      </>}
    {lootDe && encontros.status === "pronto" && (() => { const enc = encontros.valor.find(x => x.id === lootDe.encontroId); return enc ? <LootDaCriatura enc={enc} criaturaId={lootDe.criaturaId} nome={lootDe.nome} npcId={lootDe.npcId} coleta={lojaEnc.coleta} salvar={n => lojaEnc.aplicar(l => l.map(x => (x.id === n.id ? normalizarLoot(n, x) : x)))} onFechar={() => setLootDe(undefined)}/> : null; })()}
    </>}
    {finalizando && <Modal titulo="Finalizar combate" onFechar={() => setFinalizando(false)} acoes={<>
      <button type="button" className="btn-secondary" onClick={() => setFinalizando(false)}>Cancelar</button>
      {avulso && <button type="button" className="btn-secondary" onClick={() => void finalizar(avulso)}>Salvar como encontro e finalizar</button>}
      <button type="button" className="btn-primary" onClick={() => void finalizar()}>Finalizar</button></>}>
      {doCombate.length
        ? <p>PV, condições, derrotados e tesouro ficam guardados em {doCombate.map(e => e.nome).join(", ")}. A ordem de turnos e as rodadas são descartadas.</p>
        : <p>Este combate não veio de um encontro: ao finalizar, adversários, PV e rodadas são descartados.{avulso ? " Para guardá-los, salve como encontro." : ""}</p>}
      <p className="muted">As fichas dos personagens já estão atualizadas.</p>
    </Modal>}
  </div>;
}

/** Um combate que ficou só neste aparelho (saída antes de gravar, recusa ou conflito): restaurar envia de novo; descartar apaga a cópia. */
function CopiaDoCombate({ copia, onRestaurar, onDescartar }: { copia: { em: string; valor: EstadoCombate }; onRestaurar: () => void; onDescartar: () => void }) {
  const n = Array.isArray(copia.valor?.combatentes) ? copia.valor.combatentes.length : 0;
  const quando = (() => { const d = new Date(copia.em); return Number.isNaN(d.getTime()) ? "" : ` em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(d)}`; })();
  return <div className="notice" role="status" data-testid="copia-do-combate">
    Há um combate guardado neste aparelho{quando} que não chegou ao servidor ({n} {n === 1 ? "combatente" : "combatentes"}). <button type="button" className="btn-link" onClick={onRestaurar}>Restaurar</button> <button type="button" className="btn-link" onClick={onDescartar}>Descartar cópia</button>
  </div>;
}
