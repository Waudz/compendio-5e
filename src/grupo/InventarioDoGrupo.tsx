// Inventário do grupo (0074): um recipiente da campanha que todos veem, nos mesmos componentes do inventário de recipientes e fichas.
// O mestre gerencia pelo conteúdo de recipiente de sempre (adicionar, quantidades, transferir, receber) e define as montarias.
// O jogador pega para o próprio personagem, guarda do próprio personagem, consome e gasta. A privacidade é do servidor (codex_grupo).
import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Backpack, Info, PawPrint, Plus, Sparkles, Unlink, BookOpen } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from "../compendio/conhecimento";
import { registroSpec } from "../compendio/navegacao";
import { secoesDaDefinicao } from "../compendio/definicoes";
import { monstroPorId } from "../catalogue/contratos";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaDoExemplar } from "../itens/JanelaDoExemplar";
import { JanelaMovimentacao, Passo, type LinhaMov, type PedidoMov } from "../itens/Movimentacao";
import { AVISO_MONTARIA, CabecalhoDoInventario, ehMontaria, filtrarItens, FiltrosDoInventario, type FiltroInv, type VistaInv } from "../itens/CabecalhoDoInventario";
import { ordenarItens, useOrdemDoInventario } from "../itens/ordenacao";
import { ImagemDoDocumento, LeitorDocumento, useDocumentoDoExemplar } from "../documentos/Leitor";
import { CartaoMoedas } from "../moedas/CartaoMoedas";
import { MOEDAS, type Carteira, type ChaveMoeda } from "../moedas/moedas";
import { useMoedasDaCampanha } from "../RegistrosContext";
import { ConteudoDoArmazenamento, EscolherDoPersonagem, useArmazenamentos, useNomeDoItem } from "../npc/Comercio";
import type { ItemDeNpc } from "../npc/InventarioNpc";
import { idDaCriaturaPropria } from "../npc/estado";
import { podeUsar } from "../ficha/DialogosItem";
import { RetratoQuadrado } from "../RetratoCombate";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { Modal } from "../ui/Modal";
import { BarraDeSelecao, useSelecaoDe } from "../ui/SelecaoMultipla";
import { avisarSucesso } from "../ui/aviso";
import { useConfirmar } from "../ui/Confirmar";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import type { TabSpec } from "../workspace";
import type { InventarioDoGrupo as Grupo } from "./tipos";
import { grupoPedido } from "../ficha/recebidos";
import "../ficha/ficha.css";
import "./grupo.css";

/** O banco tem a 0074? Nulo enquanto não se sabe. */
export function useInventarioDoGrupo() {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [disponivel, setDisponivel] = useState<boolean | null>(null), [grupo, setGrupo] = useState<Grupo>(), [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true; setDisponivel(null);
    if (!api?.grupo) { setDisponivel(false); return; }
    void api.grupo.disponivel().then(ok => { if (vivo) setDisponivel(ok); }, () => { if (vivo) setDisponivel(false); });
    return () => { vivo = false; };
  }, [api]);
  const pedido = useRef(0);
  const ler = useCallback(() => {
    if (!disponivel || !cid || !api?.grupo) return;
    const n = ++pedido.current;
    void api.grupo.ler(cid).then(g => { if (n === pedido.current) { setGrupo(g); setErro(""); } }, e => { if (n === pedido.current) setErro(e instanceof Error ? e.message : "Não foi possível ler o inventário do grupo."); });
  }, [api, cid, disponivel]);
  useEffect(() => { ler(); const semFoco = aoVoltarParaAJanela(ler); window.addEventListener(EVENTO_CODEX, ler); return () => { semFoco(); window.removeEventListener(EVENTO_CODEX, ler); }; }, [ler]);
  return { api: api?.grupo, cid, disponivel, grupo, erro, ler };
}

export function InventarioDoGrupo({ dados, onOpenContent }: { dados: ReturnType<typeof useInventarioDoGrupo>; onOpenContent: (s: TabSpec) => void }) {
  const mestre = useCampaigns().active?.role === "mestre";
  if (dados.disponivel === false) return <p className="muted">O inventário do grupo ainda não está disponível nesta campanha.</p>;
  if (!dados.grupo) return dados.erro ? <Aviso erro t={dados.erro} onRetry={dados.ler}/> : <p className="muted" role="status">Carregando o inventário do grupo…</p>;
  return <div className="ficha-pilha grupo-inventario ficha ficha-jogo">
    <p className="muted">{mestre ? "Itens, moedas, montarias e veículos que pertencem ao grupo. Os jogadores veem tudo, pegam para os próprios personagens, guardam, consomem e gastam."
      : "Itens, moedas, montarias e veículos do grupo. Pegue para o seu personagem, guarde o que é de todos, consuma e gaste."}</p>
    {mestre ? <GrupoDoMestre grupo={dados.grupo} ler={dados.ler}/> : <GrupoDoJogador dados={dados}/>}
    <Montarias dados={dados} mestre={mestre} onOpenContent={onOpenContent}/>
  </div>;
}

/** O grupo como recipiente compartilhado dentro do Inventário do personagem, abaixo dos itens pessoais. Só lê o servidor ao abrir. */
export function GrupoNaFicha({ personagemId, onOpenContent }: { personagemId: string; onOpenContent: (s: TabSpec) => void }) {
  const [inicial] = useState(grupoPedido), [aberto, setAberto] = useState(inicial);
  return <section className={aberto ? "ficha-bloco-aberto" : "ficha-bloco"} aria-label="Inventário do grupo">
    <details className="ficha-recolhivel" open={inicial || undefined} onToggle={e => setAberto((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><Backpack size={14} aria-hidden="true"/> <span>Inventário do grupo</span> <small className="muted">itens, moedas e montarias de todos</small></summary>
      {aberto && <GrupoAberto personagemId={personagemId} onOpenContent={onOpenContent}/>}
    </details></section>;
}
function GrupoAberto({ personagemId, onOpenContent }: { personagemId: string; onOpenContent: (s: TabSpec) => void }) {
  const dados = useInventarioDoGrupo();
  if (dados.disponivel === false) return <p className="muted">O inventário do grupo ainda não está disponível nesta campanha.</p>;
  if (!dados.grupo) return dados.erro ? <Aviso erro t={dados.erro} onRetry={dados.ler}/> : <p className="muted" role="status">Carregando…</p>;
  return <div className="ficha-pilha grupo-inventario"><GrupoDoJogador dados={dados} fixo={personagemId}/><Montarias dados={dados} mestre={false} onOpenContent={onOpenContent}/></div>;
}

/** No celular a lateral não aparece: o inventário do grupo entra como cartão no topo da lista de personagens. */
export function AtalhoDoGrupo({ grupo, onAbrir }: { grupo?: Grupo; onAbrir: () => void }) {
  const resumo = grupo ? [`${grupo.items.length} ${grupo.items.length === 1 ? "item" : "itens"}`, grupo.mounts.length ? `${grupo.mounts.length} ${grupo.mounts.length === 1 ? "montaria" : "montarias"}` : null].filter(Boolean).join(" · ") : "Carregando…";
  return <ul className="arm-cartoes grupo-atalho" aria-label="Grupo"><li className="arm-cartao">
    <button type="button" className="arm-cartao-corpo" aria-label="Abrir inventário do grupo" onClick={onAbrir}>
      <span className="arm-cartao-imagem"><RetratoQuadrado src={null} icone={Backpack} tamanho={44}/></span>
      <span className="arm-cartao-texto"><strong>Inventário do grupo</strong><small>{resumo}</small></span>
    </button></li></ul>;
}

/** O mestre usa o mesmo conteúdo de recipiente das demais telas; pegar e guardar entre grupo e fichas é a transferência de sempre. */
function GrupoDoMestre({ grupo, ler }: { grupo: Grupo; ler: () => void }) {
  const armz = useArmazenamentos({}), d = armz.lista.find(x => x.id === grupo.id);
  useEffect(() => { if (armz.rev) ler(); }, [armz.rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (armz.suportado === false) return <p className="muted">Os recipientes ainda não estão disponíveis nesta campanha.</p>;
  if (!d) return <p className="muted" role="status">Carregando o inventário do grupo…</p>;
  return <ConteudoDoArmazenamento armz={armz} d={d} emJanela/>;
}

type Janela = { tipo: "pegar"; itens: string[] } | { tipo: "guardar" } | { tipo: "guardarItens"; personagem: string; itens: ItemDeNpc[] } | { tipo: "moedas"; pegar: boolean } | { tipo: "consumir"; item: ItemDeNpc } | { tipo: "detalhes"; item: ItemDeNpc };

function GrupoDoJogador({ dados, fixo }: { dados: ReturnType<typeof useInventarioDoGrupo>; /** Dentro da ficha: só este personagem recebe e guarda. */ fixo?: string }) {
  const grupo = dados.grupo!, api = dados.api!, cid = dados.cid!, nomeDe = useNomeDoItem(), documentos = useDocumentoDoExemplar(), { ativas } = useMoedasDaCampanha(cid);
  const [janela, setJanela] = useState<Janela>(), [erro, setErro] = useState("");
  const [vista, setVista] = useState<VistaInv>("lista"), [busca, setBusca] = useState(""), [filtro, setFiltro] = useState<FiltroInv>("todos"), [ordem, setOrdem] = useOrdemDoInventario("armazenamento");
  const sel = useSelecaoDe(grupo.items.map(i => i.id));
  const personagens = grupo.personagens.filter(p => !fixo || p.id === fixo).map(p => ({ id: p.id, nome: p.nome }));
  const nome = (i: ItemDeNpc) => documentos.de(i)?.title ?? nomeDe(i);
  const concluir = (texto: string) => { avisarSucesso(texto); avisarConhecimento(); setJanela(undefined); sel.limpar(); dados.ler(); };
  const mover = async (pegar: boolean, p: PedidoMov, operacao: string) => {
    if (pegar && p.linhas.some(l => { const i = grupo.items.find(x => x.id === l.chave); return i && ehMontaria(i); })) throw new Error(AVISO_MONTARIA);
    await api.mover(cid, p.contraparte, pegar, p.linhas.map(l => ({ item: l.chave, quantidade: l.quantidade })), null, operacao);
    concluir(pegar ? `Entregue a ${personagens.find(x => x.id === p.contraparte)?.nome ?? "seu personagem"}.` : "Guardado no inventário do grupo.");
  };
  const semPersonagem = personagens.length === 0;
  const acoes = (i: ItemDeNpc): AcaoDeMenu[] => [
    { rotulo: documentos.de(i) ? "Ler" : "Ver detalhes", icone: documentos.de(i) ? BookOpen : Info, acao: () => setJanela({ tipo: "detalhes", item: i }) },
    { rotulo: "Pegar para meu personagem", icone: ArrowDownLeft, desabilitada: semPersonagem || ehMontaria(i), motivo: ehMontaria(i) ? AVISO_MONTARIA : undefined, acao: () => setJanela({ tipo: "pegar", itens: [i.id] }) },
    ...(podeUsar(i.itemId) || i.quantity > 1 ? [{ rotulo: "Consumir", icone: Sparkles, acao: () => setJanela({ tipo: "consumir", item: i }) }] : []),
  ];
  const linhaDe = (i: ItemDeNpc): LinhaMov => ({ chave: i.id, nome: nome(i), imagem: <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>, disponivel: i.quantity, quantidade: 1 });
  const temMoedas = MOEDAS.some(m => ativas.includes(m.chave) && (grupo.coins[m.chave] ?? 0) > 0);
  return <>
    {erro && <Aviso erro t={erro}/>}
    <section className="ficha-bloco ficha-moedas-area" aria-label="Moedas do grupo">
      <div className="ficha-titulo"><h2>Moedas</h2>
        <div className="ficha-barra-itens">
          <button type="button" className="ficha-botao" aria-label="Guardar moedas no grupo" disabled={semPersonagem} onClick={() => setJanela({ tipo: "moedas", pegar: false })}><ArrowUpRight size={13} aria-hidden="true"/> Guardar</button>
          <button type="button" className="ficha-botao" aria-label="Pegar moedas do grupo" disabled={semPersonagem || !temMoedas} onClick={() => setJanela({ tipo: "moedas", pegar: true })}><ArrowDownLeft size={13} aria-hidden="true"/> Pegar</button>
        </div></div>
      <CartaoMoedas leitura carteira={grupo.coins} ativas={ativas} onDefinir={() => undefined}/>
    </section>
    {semPersonagem && <p className="muted">Você ainda não tem personagem nesta campanha: dá para ver o inventário, mas não pegar nem guardar.</p>}
    <section className="ficha-bloco" aria-label="Itens do grupo">
      <CabecalhoDoInventario titulo="Itens" vista={vista} onVista={setVista} ordem={ordem} onOrdem={setOrdem} semOrdens={["novos", "equipados"]}
        extra={<button type="button" className="ficha-botao" aria-label="Guardar itens no grupo" disabled={semPersonagem} onClick={() => setJanela({ tipo: "guardar" })}><ArrowUpRight size={13} aria-hidden="true"/> Guardar</button>}/>
      {grupo.items.length > 0 && <FiltrosDoInventario documento={i => documentos.de(i)} itens={grupo.items} texto={busca} onTexto={setBusca} filtro={filtro} onFiltro={setFiltro}/>}
      {grupo.items.length === 0 ? <p className="muted" role="status">Nenhum item.</p> : <>
        {!semPersonagem && <BarraDeSelecao selecao={sel} acoes={<button type="button" className="btn-primary" onClick={() => setJanela({ tipo: "pegar", itens: [...sel.marcados] })}><ArrowDownLeft size={14} aria-hidden="true"/> Pegar</button>}/>}
        <ul className={"ficha-itens " + vista}>{ordenarItens(filtrarItens(grupo.items, { texto: busca, filtro, nome, documento: i => documentos.de(i) }), ordem, { nome }).map(i => {
          const doc = documentos.de(i), abrir = () => setJanela({ tipo: "detalhes", item: i });
          return <CartaoDoExemplar key={i.id} item={i} nome={nome(i)} documento={doc?.type} acoes={acoes(i)} onAbrir={abrir}
            imagem={doc ? <ImagemDoDocumento doc={doc} tamanho={64}/> : <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>}
            selecao={sel.ativa ? { marcado: sel.marcado(i.id), onAlternar: () => sel.alternar(i.id) } : undefined}
            acaoRapida={semPersonagem || ehMontaria(i) ? undefined : <button type="button" className="item-acao" aria-label={`Pegar ${nome(i)}`} onClick={() => setJanela({ tipo: "pegar", itens: [i.id] })}>Pegar</button>}/>;
        })}</ul></>}
    </section>
    {janela?.tipo === "detalhes" && <JanelaDoExemplar item={janela.item} nome={nome(janela.item)} onFechar={() => setJanela(undefined)}
      acoes={acoes(janela.item).filter(a => a.rotulo !== "Ver detalhes" && a.rotulo !== "Ler")} documento={documentos.de(janela.item) && <LeitorDocumento doc={documentos.de(janela.item)!}/>}/>}
    {janela?.tipo === "pegar" && <JanelaMovimentacao modo="transferencia" emLote origem="Inventário do grupo" sentidoRotulo="Do inventário do grupo" rotuloContraparte="Para o personagem"
      contrapartes={personagens} contraparteInicial={personagens.length === 1 ? personagens[0].id : undefined}
      linhas={grupo.items.filter(i => janela.itens.includes(i.id) && !ehMontaria(i)).map(linhaDe)} onConfirmar={(p, op) => mover(true, p, op)} onFechar={() => setJanela(undefined)}/>}
    {janela?.tipo === "guardar" && <EscolherDoPersonagem personagens={personagens} titulo="Guardar no inventário do grupo"
      lerItens={async id => grupo.personagens.find(p => p.id === id)?.items ?? []}
      onContinuar={(personagem, itens) => setJanela({ tipo: "guardarItens", personagem, itens })} onFechar={() => setJanela(undefined)}/>}
    {janela?.tipo === "guardarItens" && <JanelaMovimentacao modo="transferencia" emLote origem="Inventário do grupo" sentidoRotulo="Para o inventário do grupo" rotuloContraparte="Do personagem"
      contrapartes={personagens} contraparteInicial={janela.personagem} travada linhas={janela.itens.map(linhaDe)}
      onConfirmar={(p, op) => mover(false, p, op)} onFechar={() => setJanela(undefined)}/>}
    {janela?.tipo === "moedas" && <JanelaDeMoedas pegar={janela.pegar} grupo={grupo} ativas={ativas} onFechar={() => setJanela(undefined)}
      onConfirmar={async (personagem, moedas, op) => { await api.mover(cid, personagem, janela.pegar, [], moedas, op); concluir(janela.pegar ? "Moedas entregues." : "Moedas guardadas no inventário do grupo."); }}/>}
    {janela?.tipo === "consumir" && <JanelaDeConsumo item={janela.item} nome={nome(janela.item)} onFechar={() => setJanela(undefined)}
      onConfirmar={async (q, op) => { try { await api.consumir(cid, { item: janela.item.id, quantidade: q }, op); concluir(`${q}× ${nome(janela.item)} consumido.`); } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível consumir."); setJanela(undefined); dados.ler(); } }}/>}
  </>;
}

/** Pegar ou guardar moedas: um personagem, uma quantidade por moeda ativa; uma confirmação, uma operação. */
function JanelaDeMoedas({ pegar, grupo, ativas, onConfirmar, onFechar }: { pegar: boolean; grupo: Grupo; ativas: readonly ChaveMoeda[]; onConfirmar: (personagem: string, moedas: Carteira, operacao: string) => Promise<void>; onFechar: () => void }) {
  const [quem, setQuem] = useState(grupo.personagens.length === 1 ? grupo.personagens[0].id : ""), [valores, setValores] = useState<Carteira>({}), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const origem = pegar ? grupo.coins : grupo.personagens.find(p => p.id === quem)?.coins ?? {};
  const moedas = MOEDAS.filter(m => ativas.includes(m.chave)), total = moedas.reduce((n, m) => n + (valores[m.chave] ?? 0), 0);
  const operacao = useRef({ chave: "", id: "" });
  const confirmar = async () => {
    const chave = JSON.stringify([quem, valores]);
    if (operacao.current.chave !== chave) operacao.current = { chave, id: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try { await onConfirmar(quem, valores, operacao.current.id); } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível concluir. Nada foi alterado."); } finally { setOcupado(false); }
  };
  return <Modal titulo={pegar ? "Pegar moedas do grupo" : "Guardar moedas no grupo"} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!quem || total === 0 || ocupado} onClick={() => void confirmar()}>{ocupado ? "Movendo…" : pegar ? "Pegar moedas" : "Guardar moedas"}</button></>}>
    <label className="mov-campo">{pegar ? "Para o personagem" : "Do personagem"}<select value={quem} onChange={e => { setQuem(e.target.value); setValores({}); }}><option value="">Escolher…</option>
      {grupo.personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
    {quem && <div className="ficha-pilha" role="group" aria-label="Moedas">{moedas.map(m => { const max = origem[m.chave] ?? 0; return <div key={m.chave} className="row-between">
      <span>{m.nome} <small className="muted">({max} {max === 1 ? "disponível" : "disponíveis"})</small></span>
      <Passo valor={valores[m.chave] ?? 0} min={0} max={max} rotulo={`${m.nome} a ${pegar ? "pegar" : "guardar"}`} onChange={n => setValores(v => ({ ...v, [m.chave]: n }))}/></div>; })}</div>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}

function JanelaDeConsumo({ item, nome, onConfirmar, onFechar }: { item: ItemDeNpc; nome: string; onConfirmar: (quantidade: number, operacao: string) => Promise<void>; onFechar: () => void }) {
  const [q, setQ] = useState(1), [ocupado, setOcupado] = useState(false), operacao = useRef(crypto.randomUUID());
  return <Modal titulo={`Consumir ${nome}`} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={ocupado} onClick={() => { setOcupado(true); void onConfirmar(q, operacao.current).finally(() => setOcupado(false)); }}>{ocupado ? "Consumindo…" : "Consumir"}</button></>}>
    <p>O item sai do inventário do grupo. Efeitos (cura, por exemplo) são aplicados na ficha de quem usou.</p>
    {item.quantity > 1 && <div className="row-between"><span>Quantidade</span><Passo valor={q} min={1} max={item.quantity} rotulo={`Quantidade de ${nome}`} onChange={n => { setQ(n); operacao.current = crypto.randomUUID(); }}/></div>}
  </Modal>;
}

/** Montarias e veículos do Bestiário que existem em jogo: preço e PV do SRD 2014. */
const MODELOS = [
  { id: "riding-horse", nome: "Cavalo de montaria", detalhe: "75 PO · 13 PV" },
  { id: "draft-horse", nome: "Cavalo de tração", detalhe: "50 PO · 19 PV" },
  { id: "pony", nome: "Pônei", detalhe: "30 PO · 11 PV" },
  { id: "mule", nome: "Mula", detalhe: "8 PO · 11 PV" },
  { id: "warhorse", nome: "Cavalo de guerra", detalhe: "400 PO · 19 PV" },
] as const;

/** Cada montaria é um NPC com ficha de criatura própria (cópia do Bestiário): PV, condições e inventário são dela. */
function Montarias({ dados, mestre, onOpenContent }: { dados: ReturnType<typeof useInventarioDoGrupo>; mestre: boolean; onOpenContent: (s: TabSpec) => void }) {
  const grupo = dados.grupo!, codex = useCodexApi(), { items } = useConhecimento(), [adicionando, setAdicionando] = useState(false), [erro, setErro] = useState(""), [confirmacao, pedir] = useConfirmar();
  const salvar = async (ids: string[]) => { await dados.api!.montarias(dados.cid!, ids); avisarConhecimento(); dados.ler(); };
  const retirar = (m: { id: string; title: string }) => pedir({ titulo: "Retirar do grupo", texto: `Retirar ${m.title} das montarias do grupo? O NPC e a ficha continuam no Compêndio.`, acao: "Retirar",
    fazer: () => salvar(grupo.mounts.filter(x => x.id !== m.id).map(x => x.id)).catch(e => setErro(e instanceof Error ? e.message : "Não foi possível alterar.")) });
  if (!mestre && grupo.mounts.length === 0) return null;
  return <section className="ficha-bloco" aria-label="Montarias e veículos">
    {confirmacao}
    <div className="ficha-titulo"><h2>Montarias e veículos</h2>{mestre && <button type="button" className="ficha-botao" onClick={() => setAdicionando(true)}><Plus size={13} aria-hidden="true"/> Adicionar</button>}</div>
    {erro && <Aviso erro t={erro}/>}
    {grupo.mounts.length === 0 ? <p className="muted">Nenhuma montaria. Carroças e carruagens entram como itens; os animais, como criaturas com ficha própria.</p>
      : <ul className="arm-cartoes">{grupo.mounts.map(m => <li key={m.id} className="arm-cartao">
        <button type="button" className="arm-cartao-corpo" aria-label={`Abrir ${m.title}`} onClick={() => onOpenContent(registroSpec(m.id, m.title))}>
          <span className="arm-cartao-imagem"><RetratoQuadrado src={null} icone={PawPrint} tamanho={44}/></span>
          <span className="arm-cartao-texto"><strong>{m.title}</strong><small>Montaria</small></span>
        </button>
        {mestre && <MenuDeAcoes rotulo={`Ações de ${m.title}`} acoes={[{ rotulo: "Abrir ficha", icone: Info, acao: () => onOpenContent(registroSpec(m.id, m.title)) }, { rotulo: "Retirar do grupo", icone: Unlink, perigo: true, acao: () => retirar(m) }]}/>}
      </li>)}</ul>}
    {adicionando && <AdicionarMontaria npcs={items.filter(x => x.category === "npc" && !grupo.mounts.some(m => m.id === x.id)).map(x => ({ id: x.id, nome: x.title }))} onFechar={() => setAdicionando(false)}
      onExistente={async id => { await salvar([...grupo.mounts.map(x => x.id), id]); setAdicionando(false); }}
      onModelo={async (modeloId, nome) => {
        if (!codex?.definirFichaNpc || !dados.cid) throw Error("A ficha de criatura de NPC ainda não está disponível.");
        const base = await monstroPorId(modeloId);
        if (!base) throw Error("Criatura não encontrada no Bestiário.");
        const id = await codex.save(dados.cid, null, 0, { category: "npc", systemId: "dnd5e-2014", title: nome, description: [], fields: {}, sheet: [] });
        const definicao = { ...JSON.parse(JSON.stringify(base)), id: idDaCriaturaPropria(id), nome, idsAnteriores: undefined, formas: undefined };
        await codex.definirFichaNpc(dados.cid, id, 1, { tipo: "criatura", definicao, base: base.id, secoes: secoesDaDefinicao({ kind: "monster", id: definicao.id, nome, monstro: definicao }) }, { operacao: crypto.randomUUID() });
        await salvar([...grupo.mounts.map(x => x.id), id]);
        setAdicionando(false);
      }}/>}
  </section>;
}

function AdicionarMontaria({ npcs, onModelo, onExistente, onFechar }: { npcs: { id: string; nome: string }[]; onModelo: (modelo: string, nome: string) => Promise<void>; onExistente: (id: string) => Promise<void>; onFechar: () => void }) {
  const [modelo, setModelo] = useState<string>(MODELOS[0].id), [nome, setNome] = useState<string>(MODELOS[0].nome), [existente, setExistente] = useState(""), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const fazer = async (f: () => Promise<void>) => { setOcupado(true); setErro(""); try { await f(); } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível adicionar. Nada foi alterado."); } finally { setOcupado(false); } };
  return <Modal titulo="Adicionar montaria ou animal" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd"
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={ocupado || !nome.trim()} onClick={() => void fazer(() => onModelo(modelo, nome.trim().slice(0, 120)))}>{ocupado ? "Criando…" : "Criar montaria"}</button></>}>
    <p className="muted">Cria um NPC com a ficha do Bestiário (PV e condições próprios). Carroças e carruagens são itens: adicione-os aos itens do grupo.</p>
    <label className="mov-campo">Criatura<select value={modelo} onChange={e => { const m = MODELOS.find(x => x.id === e.target.value)!; setModelo(m.id); setNome(m.nome); }}>
      {MODELOS.map(m => <option key={m.id} value={m.id}>{m.nome} ({m.detalhe})</option>)}</select></label>
    <label className="mov-campo">Nome<input name="nome" autoComplete="off" value={nome} maxLength={120} onChange={e => setNome(e.target.value)}/></label>
    {npcs.length > 0 && <>
      <p className="muted">Ou vincule um NPC que já existe:</p>
      <div className="row"><select aria-label="NPC existente" value={existente} onChange={e => setExistente(e.target.value)}><option value="">Escolher…</option>{npcs.map(n => <option key={n.id} value={n.id}>{n.nome}</option>)}</select>
        <button type="button" className="btn-secondary" disabled={!existente || ocupado} onClick={() => void fazer(() => onExistente(existente))}>Vincular</button></div></>}
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
