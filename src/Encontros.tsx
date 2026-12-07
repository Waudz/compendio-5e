import { avisarAtencao, avisarSucesso } from "./ui/aviso";
import { Coins, Copy, Package, Pencil, Plus, RotateCcw, Swords, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Aviso } from "./Diario";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import "./anotacoes.css";
import { useUnsavedGuard } from "./unsaved";
import { chaveCombate, chaveEncontros, duplicarEncontro, enviarParaCombate, lerCombate, lerEncontros, novoId, type Encontro, type EstadoCombate } from "./combate";
import { EncontroPagina } from "./EncontroPagina";
import { resumoDeCriaturas } from "./gruposDeCriaturas";
import { ROTULO_ESTADO, avisoEntregas, duplicarEstadoAtual, estadoDe, marcarEnviado, podeRestaurar, restaurarOriginal, sincronizarComCombate } from "./estadoEncontro";
import { useNuvem, type ApisNuvem } from "./nuvem";
import { useLinhaRemota, type SyncRemoto } from "./useLinhaRemota";
import { EVENTO, type Estado, useArmazenado, useEscopo, SemCampanha, AcessoRestrito, ErroArmazenamento, ModoArmazenamento, BackupLocal } from "./CombateCompartilhado";
// ---------------------------------------------------------------- Encontros
export function useLojaEncontros(userId: string | null, campaignId: string | null, podeGerenciar: boolean, nuvem: ApisNuvem | null) {
  const ativo = !!(userId && campaignId && podeGerenciar);
  const local = useArmazenado<Encontro[]>(ativo && !nuvem ? chaveEncontros(userId!, campaignId!) : null, lerEncontros);
  const remoto = useLinhaRemota<Encontro[]>({ api: ativo && nuvem ? nuvem.encontros : null, campaignId: ativo && nuvem ? campaignId : null, vazio: () => [], chaveBackup: ativo && nuvem ? `compendio5e:encontros-nuvem:${userId}:${campaignId}` : null });
  // Vários painéis (Iniciativa e Encontros) leem a mesma linha: ao gravar, avisa os outros para relerem; ao ser avisado, relê se houver versão nova.
  const aviso = campaignId ? `nuvem:encontros:${campaignId}` : null, anterior = useRef(remoto.sync);
  useEffect(() => { if (nuvem && aviso && anterior.current !== "salvo" && remoto.sync === "salvo") window.dispatchEvent(new CustomEvent(EVENTO, { detail: aviso })); anterior.current = remoto.sync; }, [remoto.sync, nuvem, aviso]);
  useEffect(() => {
    if (!nuvem || !aviso) return;
    const aoAvisar = (e: Event) => { if ((e as CustomEvent<string>).detail === aviso) void remoto.reler(); };
    window.addEventListener(EVENTO, aoAvisar); return () => window.removeEventListener(EVENTO, aoAvisar);
  }, [nuvem, aviso, remoto.reler]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (nuvem) {
    const estado: Estado<Encontro[]> = remoto.carga.status === "pronto" ? { status: "pronto", valor: remoto.carga.valor } : remoto.carga.status === "erro" ? { status: "erro", mensagem: remoto.carga.mensagem } : { status: "carregando" };
    return { nuvem: true as const, coleta: { pronto: remoto.sync === "salvo", versao: remoto.versaoAtual, reler: remoto.reler }, estado, aplicar: (fn: (l: Encontro[]) => Encontro[]) => remoto.alterar(fn), sync: remoto.sync, mensagem: remoto.mensagem, sujo: remoto.sujo, salvar: async () => { remoto.tentarAgora(); return remoto.sync === "salvo"; }, tentar: remoto.tentarAgora, recarregar: remoto.recarregar, descartar: () => void remoto.recarregar() };
  }
  return { nuvem: false as const, coleta: undefined, estado: local.estado, aplicar: (fn: (l: Encontro[]) => Encontro[]) => local.alterar(fn), sync: "salvo" as SyncRemoto, mensagem: null, sujo: local.estado.status === "pronto" && !!local.estado.falhaGravacao,
    salvar: async () => local.salvarPendente(), tentar: local.tentar, recarregar: async () => local.tentar(), descartar: local.descartar };
}

export function EncontrosPanel() {
  const { userId, campaignId, podeGerenciar } = useEscopo();
  const nuvem = useNuvem();
  const loja = useLojaEncontros(userId, campaignId, podeGerenciar, nuvem);
  const { estado, aplicar } = loja;
  useUnsavedGuard("secao:encontros", loja.sujo, loja.salvar);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [busca, setBusca] = useState(""), [filtro, setFiltro] = useState<Filtro>("todos"), [renomear, setRenomear] = useState(false);
  if (!userId || !campaignId) return <SemCampanha titulo="Encontros"/>;
  if (!podeGerenciar) return <AcessoRestrito titulo="Encontros"/>;
  const lista = estado.status === "pronto" ? estado.valor : null;
  const aberto = lista && abertoId ? lista.find(x => x.id === abertoId) ?? null : null;   // some da lista (ex.: excluído em outra sessão): volta à lista
  const enviar = async (enc: Encontro) => {
    if (nuvem) {   // lê o combate da nuvem, acrescenta e grava com a versão lida; conflito/queda nunca sobrescrevem
      const r = await nuvem.combate.carregar(campaignId);
      if (!r.ok) { avisarAtencao(`Não foi possível enviar: ${r.mensagem}`); return; }
      const s = await nuvem.combate.salvar(campaignId, enviarParaCombate(r.data.valor, enc), r.data.versao);
      if (!s.ok) { avisarAtencao(`Não foi possível enviar: ${s.mensagem}`); return; }
      window.dispatchEvent(new CustomEvent(EVENTO, { detail: `nuvem:combate:${campaignId}` }));
      aplicar(l => l.map(x => (x.id === enc.id ? marcarEnviado(x, enc) : x)));
      avisarSucesso(`"${enc.nome}" foi enviado para a Iniciativa. O encontro continua salvo aqui. Informe a iniciativa de cada um lá.`); return;
    }
    const k = chaveCombate(userId, campaignId);
    try {
      const novo = enviarParaCombate(lerCombate(localStorage.getItem(k)), enc);
      localStorage.setItem(k, JSON.stringify(novo)); window.dispatchEvent(new CustomEvent(EVENTO, { detail: k }));
      aplicar(l => l.map(x => (x.id === enc.id ? marcarEnviado(x, enc) : x)));
      avisarSucesso(`"${enc.nome}" foi enviado para a Iniciativa. Informe a iniciativa de cada um lá.`);
    } catch { avisarAtencao("Não foi possível enviar: o combate guardado neste aparelho está ilegível. Abra a Iniciativa para tentar de novo ou descartá-lo."); }
  };
  /** Lê o combate em andamento (nuvem ou local) e atualiza PV, derrotados e quem saiu neste encontro. Sem combate, equivale a "o combate acabou". */
  const sincronizar = async (enc: Encontro) => {
    let combate: EstadoCombate;
    if (nuvem) { const r = await nuvem.combate.carregar(campaignId); if (!r.ok) { avisarAtencao(`Não foi possível ler o combate: ${r.mensagem}`); return; } combate = r.data.valor; }
    else { try { combate = lerCombate(localStorage.getItem(chaveCombate(userId, campaignId))); } catch { avisarAtencao("Não foi possível ler o combate guardado neste aparelho."); return; } }
    const ativo = combate.combatentes.some(c => c.encontro?.encontroId === enc.id);
    aplicar(l => l.map(x => (x.id === enc.id ? sincronizarComCombate(x, combate, !ativo) : x)));
    avisarSucesso(ativo ? "Encontro atualizado a partir do combate em andamento." : "Nenhuma criatura deste encontro está no combate: o estado atual foi atualizado como combate encerrado.");
  };
  const duplicarAtual = (enc: Encontro) => aplicar(l => { const i = l.findIndex(x => x.id === enc.id); return i < 0 ? l : [...l.slice(0, i + 1), duplicarEstadoAtual(enc), ...l.slice(i + 1)]; });
  const duplicar = (enc: Encontro) => aplicar(l => { const i = l.findIndex(x => x.id === enc.id); const copia = duplicarEncontro(enc); return i < 0 ? l : [...l.slice(0, i + 1), copia, ...l.slice(i + 1)]; });
  const excluir = (enc: Encontro) => { if (window.confirm(`Excluir o encontro "${enc.nome}"?`)) aplicar(l => l.filter(x => x.id !== enc.id)); };
  const restaurar = (enc: Encontro) => { if (window.confirm(`Restaurar "${enc.nome}" à configuração original? O estado atual será descartado.${avisoEntregas(enc) || " Itens já entregues a personagens não são desfeitos."}`)) aplicar(l => l.map(x => (x.id === enc.id ? restaurarOriginal(x) : x))); };
  const novo = () => { const n = { id: novoId(), nome: "Novo encontro", participantes: [] }; aplicar(l => [...l, n]); setRenomear(false); setAbertoId(n.id); };
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const visiveis = (lista ?? []).filter(e => (!termo || e.nome.toLocaleLowerCase("pt-BR").includes(termo)) && (filtro === "todos" || (estadoDe(e) === "em_combate" ? "em_andamento" : estadoDe(e)) === filtro));
  return <div className="content iniciativa">
    <div className="eyebrow">PREPARAÇÃO</div>
    <div className="enc-cabecalho"><h1>Encontros</h1>{lista && !aberto && <span className="enc-cabecalho-acoes"><button type="button" className="btn-primary" onClick={novo}><Plus size={15} aria-hidden="true"/> Novo encontro</button></span>}</div>
    {estado.status === "carregando" && <div className="notice" role="status" aria-live="polite">Carregando os encontros…</div>}
    {estado.status === "erro" && (nuvem ? <Aviso erro t={estado.mensagem ?? "Não foi possível carregar os encontros no servidor."} onRetry={loja.tentar}/> : <ErroArmazenamento onTentar={loja.tentar} onDescartar={loja.descartar} o="os encontros"/>)}
    {estado.status === "pronto" && !nuvem && estado.falhaGravacao && <Aviso erro t="Não foi possível salvar os encontros. As alterações continuam nesta tela; tente salvar novamente antes de sair." onRetry={loja.tentar}/>}
    {lista && <>
      {(!loja.nuvem || loja.sync === "falha" || loja.sync === "conflito" || loja.sync === "permissao") && <ModoArmazenamento nuvem={loja.nuvem} sync={loja.sync} mensagem={loja.mensagem} o="os encontros" onTentar={loja.tentar} onRecarregar={() => void loja.recarregar()} dados={lista} arquivo="encontros-nuvem"/>}
      {loja.nuvem && <BackupLocal chave={chaveEncontros(userId, campaignId)} rotulo="encontros"/>}
      {aberto ? <EncontroPagina coleta={loja.coleta} enc={aberto} salvar={n => aplicar(l => l.map(x => (x.id === aberto.id ? n : x)))} voltar={() => setAbertoId(null)} enviar={e => void enviar(e)} sincronizar={() => void sincronizar(aberto)} duplicarAtual={() => duplicarAtual(aberto)} duplicar={() => duplicar(aberto)} excluir={() => excluir(aberto)} renomearAoAbrir={renomear} key={aberto.id}/> : <>
      {lista.length > 0 && <div className="enc-filtros">
        <input type="search" aria-label="Pesquisar encontros" placeholder="Pesquisar encontros" value={busca} onChange={e => setBusca(e.target.value)}/>
        <div className="ficha-filtro-acao" role="group" aria-label="Filtrar por estado">{FILTROS.map(([v, r]) => <button key={v} type="button" className={filtro === v ? "ativo" : ""} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>
      </div>}
      {lista.length === 0
        ? <div className="placeholder vazio" role="status"><Swords size={30} aria-hidden="true"/><strong>Nenhum encontro preparado</strong></div>
        : visiveis.length === 0 ? <p className="muted" role="status">Nenhum encontro com esse filtro.</p>
        : visiveis.map(enc => <Cartao key={enc.id} enc={enc} abrir={() => { setRenomear(false); setAbertoId(enc.id); }} renomear={() => { setRenomear(true); setAbertoId(enc.id); }}
          duplicar={() => duplicar(enc)} excluir={() => excluir(enc)} restaurar={() => restaurar(enc)}/>)}
      </>}
    </>}
  </div>;
}
type Filtro = "todos" | "preparado" | "em_andamento" | "concluido";
const FILTROS: [Filtro, string][] = [["todos", "Todos"], ["preparado", "Preparados"], ["em_andamento", "Em andamento"], ["concluido", "Concluídos"]];
/** Cartão da lista: o cartão inteiro abre o encontro; a administração fica nas reticências. */
function Cartao({ enc, abrir, renomear, excluir, duplicar, restaurar }: { enc: Encontro; abrir: () => void; renomear: () => void; excluir: () => void; duplicar: () => void; restaurar: () => void }) {
  const total = enc.participantes.reduce((s, p) => s + p.quantidade, 0);
  const comTesouro = !!enc.recompensas?.length || enc.participantes.some(p => p.loot?.length);
  return <section className="registro-linha ini-cartao-linha" aria-label={`Encontro ${enc.nome}`}>
    <button type="button" className="registro-item" onClick={abrir} aria-label={`Abrir encontro ${enc.nome}`}>
      <strong>{enc.nome} <span className="enc-estado" data-estado={estadoDe(enc)}>{ROTULO_ESTADO[estadoDe(enc)]}</span></strong>
      <span className="muted">{total === 0 ? "Sem criaturas" : `${total} ${total === 1 ? "criatura" : "criaturas"}: ${resumoDeCriaturas(enc.participantes)}`}</span>
      {(comTesouro || !!enc.recipientes?.length) && <span className="enc-valores">{comTesouro && <span><Coins size={13} aria-hidden="true"/> Tesouro</span>}{!!enc.recipientes?.length && <span><Package size={13} aria-hidden="true"/> {enc.recipientes.length} {enc.recipientes.length === 1 ? "recipiente" : "recipientes"}</span>}</span>}</button>
    <MenuDeAcoes rotulo={`Ações de ${enc.nome}`} acoes={[
      { rotulo: "Renomear", icone: Pencil, acao: renomear },
      { rotulo: "Duplicar", icone: Copy, acao: duplicar },
      ...(podeRestaurar(enc) ? [{ rotulo: "Restaurar original", icone: RotateCcw, acao: restaurar }] : []),
      { rotulo: "Excluir encontro", icone: Trash2, perigo: true, separa: true, acao: excluir }]}/>
  </section>;
}
