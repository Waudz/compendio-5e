import { avisarAtencao, avisarSucesso } from "./ui/aviso";
import { Coins, Copy, Package, Pencil, Pin, Plus, RotateCcw, Swords, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Explorador } from "./ui/Explorador";
import { LateralDeGrupos, useRegistroAberto } from "./ui/ExploradorDeRegistros";
import { useAbrirEmAba } from "./abrirEmAba";
import { BarraDeFiltros } from "./ui/BarraDeFiltros";
import { useSecoesAbertas } from "./ui/secoesAbertas";
import { useAcoesDeFixarSecao, useFixados } from "./compendio/fixados";
import { RetratoQuadrado } from "./RetratoCombate";
import { Confirmar, type Confirmacao } from "./ui/Confirmar";
import { Aviso } from "./Diario";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import "./anotacoes.css";
import { useUnsavedGuard } from "./unsaved";
import { chaveCombate, chaveEncontros, duplicarEncontro, enviarParaCombate, lerCombate, lerEncontros, novoId, type Combatente, type Encontro, type EstadoCombate, agirNoCombatente } from "./combate";
import type { AcaoCriatura } from "./vitais/criatura";
import { EncontroPagina } from "./EncontroPagina";
import { resumoDeCriaturas } from "./gruposDeCriaturas";
import { ROTULO_ESTADO, agirNoEncontro, espelharDoCombate, avisoEntregas, duplicarEstadoAtual, estadoDe, marcarEnviado, podeRestaurar, restaurarOriginal, sincronizarComCombate } from "./estadoEncontro";
import { useNuvem, type ApisNuvem } from "./nuvem";
import { useLinhaRemota, type SyncRemoto } from "./useLinhaRemota";
import { EVENTO, type Estado, useArmazenado, useEscopo, SemCampanha, AcessoRestrito, ErroArmazenamento, ModoArmazenamento, BackupLocal } from "./CombateCompartilhado";
// ---------------------------------------------------------------- Encontros
/** Encontros criados neste aparelho antes de a campanha gravar no servidor e que ainda não estão nela. Enviar só acrescenta: nada é substituído nem apagado. */
export function soNoAparelho(bruto: string, naCampanha: readonly Encontro[]): Encontro[] {
  try { return lerEncontros(bruto).filter(x => !naCampanha.some(y => y.id === x.id)); } catch { return []; }
}
export function useLojaEncontros(userId: string | null, campaignId: string | null, podeGerenciar: boolean, nuvem: ApisNuvem | null) {
  const ativo = !!(userId && campaignId && podeGerenciar);
  const local = useArmazenado<Encontro[]>(ativo && !nuvem ? chaveEncontros(userId!, campaignId!) : null, lerEncontros);
  const aviso = campaignId ? `nuvem:encontros:${campaignId}` : null;
  const remoto = useLinhaRemota<Encontro[]>({
    api: ativo && nuvem ? nuvem.encontros : null,
    campaignId: ativo && nuvem ? campaignId : null,
    vazio: () => [],
    chaveBackup: ativo && nuvem ? `compendio5e:encontros-nuvem:${userId}:${campaignId}` : null,
    aoSalvar: () => { if (nuvem && aviso) window.dispatchEvent(new CustomEvent(EVENTO, { detail: aviso })); },
  });
  // Os dois painéis recebem a confirmação, mesmo quando o React combina transições rápidas de status.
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

/** Encontro marcado "em combate" (ou com criaturas "no combate") sem nenhum combatente dele no combate atual: o combate acabou ou se perdeu,
 *  então o encontro volta a "em andamento" (ou "concluído") sozinho. Lê o combate do servidor na hora; só mexe no encontro se ele não mudou
 *  desde a leitura (um envio ao combate em curso nunca é desfeito). */
function useEncontrosSemCombate(loja: ReturnType<typeof useLojaEncontros>, nuvem: ApisNuvem | null, userId: string | null, campaignId: string | null) {
  const lista = loja.estado.status === "pronto" ? loja.estado.valor : null, pronto = loja.sync === "salvo";
  const presos = lista?.filter(e => estadoDe(e) === "em_combate" || e.atual?.criaturas.some(c => c.noCombate)) ?? [];
  const chave = presos.map(e => e.id).join(",");
  useEffect(() => {
    if (!chave || !pronto || !userId || !campaignId) return;
    let vivo = true;
    void (async () => {
      let combate: EstadoCombate;
      if (nuvem) { const r = await nuvem.combate.carregar(campaignId); if (!r.ok) return; combate = r.data.valor; }
      else { try { combate = lerCombate(localStorage.getItem(chaveCombate(userId, campaignId))); } catch { return; } }
      if (!vivo) return;
      const soltos = new Set(presos.filter(e => !combate.combatentes.some(c => c.encontro?.encontroId === e.id)));
      if (soltos.size) loja.aplicar(l => l.map(x => (soltos.has(x) ? sincronizarComCombate(x, combate, true) : x)));
    })();
    return () => { vivo = false; };
  }, [chave, pronto, userId, campaignId, nuvem]);   // eslint-disable-line react-hooks/exhaustive-deps
}

export function EncontrosPanel() {
  const { userId, campaignId, podeGerenciar } = useEscopo();
  if (!userId || !campaignId) return <SemCampanha titulo="Encontros"/>;
  if (!podeGerenciar) return <AcessoRestrito titulo="Encontros"/>;
  return <EncontrosConteudo userId={userId} campaignId={campaignId}/>;
}

/** Conteúdo dos Encontros: só monta com campanha e permissão (os hooks nunca ficam depois de um return antecipado). */
function EncontrosConteudo({ userId, campaignId }: { userId: string; campaignId: string }) {
  const { podeGerenciar } = useEscopo();
  const nuvem = useNuvem();
  const loja = useLojaEncontros(userId, campaignId, podeGerenciar, nuvem);
  /** Gravações no combate feitas a partir dos Encontros, em fila. */
  const fila = useRef<Promise<void>>(Promise.resolve());
  const { estado, aplicar } = loja;
  const nav = useAbrirEmAba();
  useUnsavedGuard("secao:encontros", loja.sujo, loja.salvar);
  const [abertoGuardado, abrirEncontro] = useRegistroAberto<string>("encontros"), abertoId = abertoGuardado ?? null;
  const setAbertoId = (id: string | null) => abrirEncontro(id ?? undefined);
  const [visao, setVisao] = useState<"lista" | "grade">(() => (localStorage.getItem("compendio5e:encontros-visao") === "lista" ? "lista" : "grade"));
  const mudarVisao = (v: "lista" | "grade") => { setVisao(v); try { localStorage.setItem("compendio5e:encontros-visao", v); } catch { /* preferência opcional */ } };
  const [busca, setBusca] = useState(""), [filtro, setFiltro] = useState<Filtro>("todos"), [renomear, setRenomear] = useState(false), [confirmacao, setConfirmacao] = useState<Confirmacao>();
  const fixados = useFixados("encontros"), secoes = useSecoesAbertas("encontros"), acoesDeFixar = useAcoesDeFixarSecao();
  useEncontrosSemCombate(loja, nuvem, userId, campaignId);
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
      avisarSucesso(`"${enc.nome}" foi para a Iniciativa. O encontro continua salvo aqui.`); nav.navegar({ kind: "secao", ref: "iniciativa" }); return;
    }
    const k = chaveCombate(userId, campaignId);
    try {
      const novo = enviarParaCombate(lerCombate(localStorage.getItem(k)), enc);
      localStorage.setItem(k, JSON.stringify(novo)); window.dispatchEvent(new CustomEvent(EVENTO, { detail: k }));
      aplicar(l => l.map(x => (x.id === enc.id ? marcarEnviado(x, enc) : x)));
      avisarSucesso(`"${enc.nome}" foi para a Iniciativa.`); nav.navegar({ kind: "secao", ref: "iniciativa" });
    } catch { avisarAtencao("Não foi possível enviar: o combate guardado neste aparelho está ilegível. Abra a Iniciativa para tentar de novo ou descartá-lo."); }
  };
  // Controles de combate usados nos Encontros. Enquanto a criatura está na Iniciativa, o combate é a única fonte: grava-se nele e o
  // encontro só espelha. As gravações vão em fila (uma versão por vez).
  const agirNaCriaturaDoEncontro = (enc: Encontro, criaturaId: string, acao: AcaoCriatura) => {
    const soNoEncontro = () => aplicar(l => l.map(x => (x.id === enc.id ? agirNoEncontro(x, criaturaId, acao) : x)));
    if (estadoDe(enc) !== "em_combate" && !enc.atual?.criaturas.some(c => c.id === criaturaId && c.noCombate)) { soNoEncontro(); return; }
    const doEncontro = (c: Combatente) => c.encontro?.encontroId === enc.id && c.encontro.criaturaId === criaturaId;
    const gravar = async () => {
      let combate: EstadoCombate, versao = 0;
      if (nuvem) { const r = await nuvem.combate.carregar(campaignId!); if (!r.ok) { avisarAtencao(`Não foi possível ler o combate: ${r.mensagem}`); return; } combate = r.data.valor; versao = r.data.versao; }
      else { try { combate = lerCombate(localStorage.getItem(chaveCombate(userId!, campaignId!))); } catch { avisarAtencao("Não foi possível ler o combate guardado neste aparelho."); return; } }
      const alvo = combate.combatentes.find(doEncontro);
      if (!alvo) { soNoEncontro(); return; }
      const novo = agirNoCombatente(combate, alvo.id, acao);
      if (nuvem) {
        const s = await nuvem.combate.salvar(campaignId!, novo, versao);
        if (!s.ok) { avisarAtencao(`Não foi possível gravar no combate: ${s.mensagem}`); return; }
        window.dispatchEvent(new CustomEvent(EVENTO, { detail: `nuvem:combate:${campaignId}` }));
      } else {
        const k = chaveCombate(userId!, campaignId!);
        try { localStorage.setItem(k, JSON.stringify(novo)); } catch { avisarAtencao("Não foi possível gravar o combate neste aparelho."); return; }
        window.dispatchEvent(new CustomEvent(EVENTO, { detail: k }));
      }
      aplicar(l => l.map(x => (x.id === enc.id ? espelharDoCombate(x, criaturaId, novo.combatentes.find(c => c.id === alvo.id)!) : x)));
    };
    fila.current = fila.current.then(gravar, gravar);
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
  const excluir = (enc: Encontro) => setConfirmacao({ titulo: "Excluir encontro", texto: `Excluir o encontro "${enc.nome}"? Criaturas, tesouro e recipientes preparados nele serão removidos.`, acao: "Excluir", perigo: true, fazer: () => { aplicar(l => l.filter(x => x.id !== enc.id)); } });
  const restaurar = (enc: Encontro) => setConfirmacao({ titulo: "Restaurar encontro", texto: `Restaurar "${enc.nome}" à configuração original? O estado atual será descartado.${avisoEntregas(enc) || " Itens já entregues a personagens não são desfeitos."}`, acao: "Restaurar", fazer: () => { aplicar(l => l.map(x => (x.id === enc.id ? restaurarOriginal(x) : x))); } });
  const novo = () => { const n = { id: novoId(), nome: "Novo encontro", participantes: [] }; aplicar(l => [...l, n]); setRenomear(false); setAbertoId(n.id); };
  // a rolagem da lista é guardada ao abrir um encontro e devolvida ao voltar
  const raiz = useRef<HTMLDivElement>(null), rolagem = useRef(0), eraAberto = useRef(false);
  const rolavel = () => { for (let e = raiz.current?.parentElement ?? null; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e; return raiz.current; };
  useEffect(() => {   // enquanto a lista aparece, acompanha a rolagem (ao abrir um encontro o recipiente já foi encurtado)
    const e = rolavel(); if (!e || aberto) return;
    const guardar = () => { rolagem.current = e.scrollTop; }; guardar(); e.addEventListener("scroll", guardar, { passive: true }); return () => e.removeEventListener("scroll", guardar);
  }, [aberto, lista?.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!aberto && eraAberto.current) { const alvo = rolagem.current; const e = rolavel(); if (e) e.scrollTop = alvo; requestAnimationFrame(() => { const r = rolavel(); if (r) r.scrollTop = alvo; }); }
    eraAberto.current = !!aberto;
  }, [aberto]);   // eslint-disable-line react-hooks/exhaustive-deps
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const visiveis = (lista ?? []).filter(e => (!termo || e.nome.toLocaleLowerCase("pt-BR").includes(termo)) && (filtro === "todos" || (estadoDe(e) === "em_combate" ? "em_andamento" : estadoDe(e)) === filtro));
  const abrirNaLista = (id: string) => () => { setRenomear(false); setAbertoId(id); };
  const itemLat = (e: Encontro) => ({ id: e.id, nome: e.nome, atual: abertoId === e.id, aoClicar: abrirNaLista(e.id) });
  const todos = (lista ?? []).filter(e => !termo || e.nome.toLocaleLowerCase("pt-BR").includes(termo)), fixos = fixados.ordenar(todos).map(itemLat);
  const grupoDe = (e: Encontro): Exclude<Filtro, "todos"> => (estadoDe(e) === "em_combate" ? "em_andamento" : estadoDe(e)) as Exclude<Filtro, "todos">;
  const lateral = <LateralDeGrupos titulo="Encontros" rotuloLista="Todos os encontros" listaAtiva={filtro === "todos"} aoLista={() => { setFiltro("todos"); setAbertoId(null); }} aberto={undefined} abrir={() => { setFiltro("todos"); setAbertoId(null); }}
    grupos={[...(fixos.length ? [{ titulo: "Fixados", itens: fixos, ordenar: { mover: fixados.mover, reordenar: fixados.reordenar }, pasta: { icone: Pin, aberta: secoes.aberta("fixados", true), aoAlternar: () => secoes.alternar("fixados", true) } }] : []),
      ...(todos.length ? [{ titulo: "Categorias", itens: [], pastas: CONTADORES.map(([v, r]) => ({ id: v, nome: r, aberta: secoes.aberta("cat:" + v), atual: filtro === v && !abertoId, vazio: "Nenhum encontro.", itens: todos.filter(e => grupoDe(e) === v).map(itemLat), prefixoDoItem: "Na lista",
        aoAlternar: () => secoes.alternar("cat:" + v), aoEscolher: () => { setAbertoId(null); setFiltro(v); } })).filter(p => p.itens.length > 0) }] : [])]}/>;
  return <Explorador id="encontros" titulo="Encontros" estreito="principal" busca={busca} onBusca={setBusca} rotuloBusca="Buscar nos encontros" aberto={!!aberto} onFechar={() => setAbertoId(null)} lateral={lateral}
    criar={lista && <button type="button" className="icon" aria-label="Criar encontro" title="Criar encontro" onClick={novo}><Plus size={16} aria-hidden="true"/></button>}>
  <div ref={raiz} className="content iniciativa pagina-gestao">
    {!aberto && <div className="enc-cabecalho"><h1>Encontros</h1>{lista && !aberto && <span className="enc-cabecalho-acoes"><button type="button" className="btn-primary" onClick={novo}><Plus size={15} aria-hidden="true"/> Criar encontro</button></span>}</div>}
    {estado.status === "carregando" && <div className="notice" role="status" aria-live="polite">Carregando os encontros…</div>}
    {estado.status === "erro" && (nuvem ? <Aviso erro t={estado.mensagem ?? "Não foi possível carregar os encontros no servidor."} onRetry={loja.tentar}/> : <ErroArmazenamento onTentar={loja.tentar} onDescartar={loja.descartar} o="os encontros"/>)}
    {estado.status === "pronto" && !nuvem && estado.falhaGravacao && <Aviso erro t="Não foi possível salvar os encontros. As alterações continuam nesta tela; tente salvar novamente antes de sair." onRetry={loja.tentar}/>}
    {lista && <>
      {(!loja.nuvem || loja.sync === "falha" || loja.sync === "conflito" || loja.sync === "permissao") && <ModoArmazenamento nuvem={loja.nuvem} sync={loja.sync} mensagem={loja.mensagem} o="os encontros" onTentar={loja.tentar} onRecarregar={() => void loja.recarregar()} dados={lista} arquivo="encontros-nuvem"/>}
      {loja.nuvem && loja.estado.status === "pronto" && <BackupLocal chave={chaveEncontros(userId, campaignId)} rotulo="encontros" pendentes={bruto => soNoAparelho(bruto, lista).length} onImportar={bruto => void aplicar(atual => [...atual, ...soNoAparelho(bruto, atual)])}/>}
      {aberto ? <EncontroPagina onAgir={(criaturaId, acao) => agirNaCriaturaDoEncontro(aberto, criaturaId, acao)} coleta={loja.coleta} enc={aberto} salvar={n => aplicar(l => l.map(x => (x.id === aberto.id ? n : x)))} voltar={() => setAbertoId(null)} enviar={e => void enviar(e)} sincronizar={() => void sincronizar(aberto)} duplicarAtual={() => duplicarAtual(aberto)} duplicar={() => duplicar(aberto)} excluir={() => excluir(aberto)} renomearAoAbrir={renomear} key={aberto.id}/> : <>
      {lista.length > 0 && <>
      <dl className="enc-numeros" aria-label="Resumo dos encontros">{CONTADORES.map(([v, r, Icone]) => <div key={v}><dt><Icone size={14} aria-hidden="true"/> {r}</dt><dd>{lista.filter(e => (estadoDe(e) === "em_combate" ? "em_andamento" : estadoDe(e)) === v).length}</dd></div>)}</dl>
      <BarraDeFiltros busca={busca} aoBuscar={setBusca} rotuloBusca="Pesquisar nos encontros" placeholder="Pesquisar em encontros…" visao={visao} aoVisao={mudarVisao}
        filtros={[{ id: "estado", rotulo: "Estado", valor: filtro, padrao: "todos", opcoes: FILTROS, aoMudar: v => setFiltro(v as Filtro) }]}/>
      </>}
      {lista.length === 0
        ? <div className="placeholder vazio" role="status"><Swords size={30} aria-hidden="true"/><strong>Nenhum encontro preparado</strong><button type="button" className="btn-primary" onClick={novo}><Plus size={15} aria-hidden="true"/> Criar encontro</button></div>
        : visiveis.length === 0 ? <p className="muted" role="status">Nenhum encontro com esse filtro.</p>
        : <div className="enc-visao"><ul className={"enc-criaturas" + (visao === "lista" ? " enc-em-lista" : "")}>{visiveis.map(enc => <Cartao key={enc.id} enc={enc} abrir={() => { setRenomear(false); setAbertoId(enc.id); }} renomear={() => { setRenomear(true); setAbertoId(enc.id); }}
          duplicar={() => duplicar(enc)} excluir={() => excluir(enc)} restaurar={() => restaurar(enc)} fixar={acoesDeFixar("encontros", enc.id)}/>)}</ul></div>}
      </>}
    </>}
  </div>
  {confirmacao && <Confirmar {...confirmacao} onFechar={() => setConfirmacao(undefined)}/>}
  </Explorador>;
}
type Filtro = "todos" | "preparado" | "em_andamento" | "concluido";
const CONTADORES: [Exclude<Filtro, "todos">, string, typeof Swords][] = [["preparado", "Preparados", Package], ["em_andamento", "Em andamento", Swords], ["concluido", "Concluídos", Coins]];
const FILTROS: [Filtro, string][] = [["todos", "Todos"], ["preparado", "Preparados"], ["em_andamento", "Em andamento"], ["concluido", "Concluídos"]];
/** Cartão da lista: o mesmo cartão das criaturas e recipientes (`enc-criatura`); o cartão inteiro abre o encontro e a administração fica nas reticências. */
function Cartao({ enc, abrir, renomear, excluir, duplicar, restaurar, fixar }: { fixar: AcaoDeMenu[]; enc: Encontro; abrir: () => void; renomear: () => void; excluir: () => void; duplicar: () => void; restaurar: () => void }) {
  const total = enc.participantes.reduce((s, p) => s + p.quantidade, 0), estado = estadoDe(enc);
  const nRec = (enc.recipientes?.length ?? 0) + (enc.armazenamentos?.length ?? 0);
  const comTesouro = !!enc.recompensas?.length || !!nRec || enc.participantes.some(p => p.loot?.length) || !!enc.atual?.loot?.length;
  const rodape = [total === 0 ? "Sem criaturas" : resumoDeCriaturas(enc.participantes), [nRec ? `${nRec} ${nRec === 1 ? "recipiente" : "recipientes"}` : "", comTesouro ? "Tesouro disponível" : "Sem tesouro"].filter(Boolean).join(" · ")];
  return <li className="enc-criatura enc-resumo clicavel" aria-label={`Encontro ${enc.nome}`} onClick={e => { if (!(e.target as HTMLElement).closest("button, a, [role=menu]")) abrir(); }}>
    <span className="retrato-abrir" onClick={abrir}><RetratoQuadrado icone={Swords} tamanho={44}/></span>
    <div className="enc-criatura-info">
      <button type="button" className="btn-link criatura-ficha" onClick={abrir} aria-label={`Abrir encontro ${enc.nome}`}><strong>{enc.nome}</strong></button>
      <small><span className="enc-estado" data-estado={estado}>{ROTULO_ESTADO[estado]}</span></small>
    </div>
    <MenuDeAcoes titulo={enc.nome} rotulo={`Ações de ${enc.nome}`} acoes={[
      ...fixar,
      { rotulo: "Renomear", icone: Pencil, acao: renomear },
      { rotulo: "Duplicar", icone: Copy, acao: duplicar },
      ...(podeRestaurar(enc) ? [{ rotulo: "Restaurar original", icone: RotateCcw, acao: restaurar }] : []),
      { rotulo: "Excluir encontro", icone: Trash2, perigo: true, separa: true, acao: excluir }]}/>
    {enc.descricao && <p className="enc-previa muted">{enc.descricao}</p>}
    <div className="enc-loot-origem">{rodape.map(l => <small key={l} className="enc-tesouro-resumo">{l}</small>)}</div>
  </li>;
}
