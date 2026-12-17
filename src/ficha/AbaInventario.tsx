// Aba "Inventário", na ordem aprovada: moedas, carga e sintonização juntas; itens em cartões (imagem quadrada, números de jogo à vista,
// ação principal discreta e reticências) ou em lista; histórico recolhido. Armas equipadas geram ataques em Habilidades e armaduras e
// escudos entram na CA pelo motor 2014: nada aqui soma bônus por conta própria. O que o jogador pode adicionar segue
// `catalogue/disponibilidade` (o banco aplica a mesma lista).
import { EVENTO_ABA_DA_FICHA, exemplaresNovos, marcarAdquiridos, marcarVistos, rolagemFeita, rolagemPedida } from "./recebidos";
import { CartaoDoExemplar } from "../itens/CartaoDoExemplar";
import { ImagemDoExemplar } from "../itens/ImagemDoExemplar";
import { JanelaDoExemplar } from "../itens/JanelaDoExemplar";
import { chaveDoExemplar, useAnfitriaoDoExemplar } from "../itens/PainelDoExemplar";
import { useAbrirEmAba } from "../abrirEmAba";
import { ehCelular } from "../ui/celular";
import { ItemPessoal, VincularAoCatalogo, type ItemPessoalPronto } from "../itens/ItemPessoal";
import { ITEM_PROPRIO, ehProprio, proprioConsumivel } from "../itens/proprio";
import { ehDoCompendio } from "../catalogue/itensDoCompendio";
import { empilha } from "../itens/exemplar";
import { LeitorDocumento, ImagemDoDocumento, useDocumentoDoExemplar } from "../documentos/Leitor";
import { comPersonalizacao, JanelaPersonalizar } from "../itens/PersonalizarExemplar";
import { descricaoSubstituta } from "../itens/personalizacao";
import { JanelaAdicionarItem, type ItemParaAdicionar } from "../itens/JanelaAdicionarItem";
import { avisarSucesso } from "../ui/aviso";
import { AquisicaoDeDocumento, useDocumentosParaAdicionar } from "../documentos/AquisicaoDeDocumento";
import type { Documento } from "../compendio/conhecimento";
import { lerEstadoJogo } from "./estadoJogo";
import { JanelaEntrega } from "../compendio/EntregarItem";
import { baseDoItem, ehItemMagico, nomeIdentificado } from "../itens/identificacao";
import {BookOpenText, ScanSearch, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, ChevronDown, Dices, FlaskConical, Hash, History, Info, Link2, RefreshCw, ShieldCheck, ShieldOff, Sparkles, Trash2, BookOpen, Pencil, ScrollText, Eye } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { itemDaCampanha, useVersaoCatalogo } from "../catalogue/campanha";
import { avisarConhecimento, useCodexApi } from "../compendio/conhecimento";
import { HistoricoDeMovimentacoes, useHistoricoDisponivel } from "../itens/HistoricoDeMovimentacoes";
import { avisarRegistros } from "../registrosStore";
import { jogadorPodeAdicionar } from "../catalogue/disponibilidade";
import { srdItem, exigeSintonia as exigeSintoniaDoItem } from "../catalogue/srd-2014-items";
import { searchCompendium } from "../rules/compendium-query";
import { addInventoryInstance, changeInventoryInstanceQuantity, type InventoryEntry } from "../rules/character-domain";
import { criadorRules } from "../criador/catalogo-criador";
import { CartaoMoedas } from "../moedas/CartaoMoedas";
import { MOEDAS, TODAS_AS_MOEDAS, type Carteira, type ChaveMoeda } from "../moedas/moedas";
import { MenuDeAcoes, type AcaoDeMenu } from "../ui/MenuDeAcoes";
import { TransferenciaDoMestre } from "./TransferenciaDoMestre";
import { BarraDeSelecao, MarcaDeSelecao, useSelecaoDe } from "../ui/SelecaoMultipla";
import { ExcluirItem, kg, nomeDaInstancia as nome, podeUsar, QuantidadeItem, RecuperarCargas, temCargas, TransferirItem, TransferirMoedas, UsarItem } from "./DialogosItem";
import { LIMITE_SINTONIA } from "./inventarioAcoes";
import { Confirmar, type Confirmacao } from "../ui/Confirmar";
import { EditarAparencia, IdentificarItem, SintonizarItem } from "./JanelasMagicas";
import { descricaoDoItem, idDasRegras } from "../catalogue/srd-2014-items";
import { useBancoDeItens } from "../compendio/dadosDaCampanha";
import { useExemplares } from "../compendio/exemplares";
import { registroSpec } from "../compendio/navegacao";
import { capacidadeDeCarga, chaveDeCargas, definirCargasGastas, definirMoeda, pesoCarregado, podeEquipar, registrarMovimento } from "./estadoJogo";
import { novoId, type PropsAba } from "./tipos";
import { ordenarItens, useOrdemDoInventario } from "../itens/ordenacao";
import { CabecalhoDoInventario, FILTROS, filtrarItens, FiltrosDoInventario, type FiltroInv, type VistaInv } from "../itens/CabecalhoDoInventario";

export type { FiltroInv, VistaInv };

type Props = PropsAba & {
  /** Entra logo abaixo dos itens pessoais, antes do histórico. */
  antesDoHistorico?: ReactNode;
  vista: VistaInv; onVista: (v: VistaInv) => void; filtro: FiltroInv; onFiltro: (f: FiltroInv) => void;
  /** Moedas em uso na campanha; `null` enquanto a configuração carrega (nada de mostrar moedas que a mesa não usa). */
  moedas?: readonly ChaveMoeda[] | null; /** O mestre pode entregar qualquer item. */ mestre?: boolean;
  usarItem: (instancia: string, cura: number) => Promise<string | null>;
  usarEmOutro?: (instancia: string, cura: number, alvo: string) => Promise<string | null>;
  transferir?: (destino: string, instancia: string, quantidade: number) => Promise<string | null>;
  /** Ausente enquanto o banco não tiver a 0048: a janela abre, mas não envia. */
  transferirMoedas?: (destino: string, moeda: ChaveMoeda, quantidade: number) => Promise<string | null>;
  /** Identificação (0027) e sintonização de um exemplar; ausentes onde não há como gravá-las. */
  identificarExemplar?: (instancia: string) => Promise<string | null>;
  sintonizar?: (instancia: string, ativa: boolean) => Promise<string | null>;
  personagemId?: string; campaignId?: string;
};
type Janela = { tipo: "detalhes" | "usar" | "transferir" | "quantidade" | "excluir" | "cargas" | "identificar" | "sintonizar" | "aparencia" | "editar" | "vincular"; item: InventoryEntry; daJanela?: boolean } | null;

const PREFIXO_MOEDA = "moeda:";
export function AbaInventario({ draft, sheet, stats, estado, onChange, onOpenContent, vista, onVista, filtro: filtroGuardado, onFiltro, moedas = TODAS_AS_MOEDAS, mestre = false, usarItem, usarEmOutro, transferir, transferirMoedas, identificarExemplar, sintonizar, personagemId, campaignId, antesDoHistorico }: Props) {
  const novos = exemplaresNovos(draft, sheet.inventory), recente = novos.values().next().value as string | undefined;
  const [tocado, setTocado] = useState(0);
  useEffect(() => { const f = () => setTocado(n => n + 1); window.addEventListener(EVENTO_ABA_DA_FICHA, f); return () => window.removeEventListener(EVENTO_ABA_DA_FICHA, f); }, []);
  // aberta por um aviso: rola até o item (depois de a ficha restaurar a própria posição)
  useEffect(() => {
    if (!rolagemPedida()) return;
    const t = window.setTimeout(() => { const el = document.querySelector('.ficha-itens [data-novo="recente"]'); if (el) { el.scrollIntoView({ block: "center" }); rolagemFeita(); } }, 150);
    return () => window.clearTimeout(t);
  }, [recente, tocado]);
  const [texto, setTexto] = useState(""), [adicionando, setAdicionando] = useState(false), [janela, setJanela] = useState<Janela>(null), [moedasAbertas, setMoedasAbertas] = useState(false);
  const filtro: FiltroInv = FILTROS.some(([v]) => v === filtroGuardado) ? filtroGuardado : "todos";   // preferência antiga não vale mais
  const codex = useCodexApi(), [falha, setFalha] = useState("");
  const historicoNovo = useHistoricoDisponivel(), [historicoAberto, setHistoricoAberto] = useState(false);
  useVersaoCatalogo();
  const bancoDeItens = useBancoDeItens(), exemplares = useExemplares(), [documentoAberto, setDocumentoAberto] = useState<Documento>();
  const { descobertaDe } = exemplares;
  // só item mágico fica "não identificado": um documento entregue assim em versão anterior é tratado como objeto comum
  const oculto = (i: InventoryEntry) => exemplares.oculto(i) && !itemDaCampanha(i.itemId)?.documento;
  const documentos = useDocumentoDoExemplar(), paraAdicionar = useDocumentosParaAdicionar(mestre);
  const docDe = documentos.de;
  const nomeNaFicha = (i: InventoryEntry) => docDe(i)?.title ?? exemplares.nome(i) ?? nome(i);
  const exigeSintonia = (i: InventoryEntry) => !oculto(i) && exigeSintoniaDoItem(i);
  const sintonizados = sheet.inventory.filter(i => i.attuned);
  const [confirmar, setConfirmar] = useState<Confirmacao | null>(null);
  const moedasComSaldo = MOEDAS.filter(m => (moedas ?? TODAS_AS_MOEDAS).includes(m.chave) && (draft.currency?.[m.chave] ?? 0) > 0);
  const sel = useSelecaoDe([...sheet.inventory.map(i => i.id), ...(mestre ? moedasComSaldo.map(m => PREFIXO_MOEDA + m.chave) : [])]), [movendo, setMovendo] = useState<{ ids: string[]; maximo: boolean; moedas: Carteira }>();
  // transferir vários de uma vez é operação do mestre (uma só no servidor); o jogador transfere um item por vez
  const loteDoMestre = mestre && (!!codex?.transferirTudo || !!codex?.negociarEmLote) && !!personagemId && !!campaignId;
  const encerrar = (i: InventoryEntry) => sintonizar && setConfirmar({ titulo: "Encerrar sintonização", texto: `Encerrar a sintonização com ${nome(i)}?`, acao: "Encerrar sintonização",
    fazer: async () => { setFalha(""); const r = await sintonizar(i.id, false); if (r) setFalha(r); } });
  const peso = pesoCarregado(draft), capacidade = capacidadeDeCarga(sheet.abilities.str);
  const [ordem, setOrdem] = useOrdemDoInventario("ficha");
  const itens = ordenarItens(filtrarItens(sheet.inventory, { texto, filtro, nome: nomeNaFicha, documento: docDe }), ordem, { nome: nomeNaFicha, novo: i => novos.has(i.id) });
  const comSintonia = sheet.inventory.filter(i => exigeSintonia(i) || i.attuned);
  // o catálogo público inteiro, mágicos inclusive, está à disposição do jogador (o banco aplica a mesma lista desde a 0028)
  const permitido = (id: string) => mestre || ehDoCompendio(id) || jogadorPodeAdicionar(id);
  // a quantidade de um item que o banco ainda não libera ao jogador (entregue pelo mestre) só diminui
  const podeAumentar = (id: string) => mestre || (!ehDoCompendio(id) && permitido(id));
  // item genérico pede a base; item mágico dado pelo mestre passa pela entrega (que começa não identificada)
  const [personalizando, setPersonalizando] = useState<string>();
  const [entregando, setEntregando] = useState<string[]>([]);
  const identificar = (i: InventoryEntry) => {
    const identificarItem = codex?.identifyItem;
    if (!identificarItem || !campaignId) return;
    setConfirmar({ titulo: "Identificar item", texto: `Identificar "${nome(i)}"? Os personagens com este item passarão a ver o nome e as propriedades verdadeiros.`, acao: "Identificar", fazer: () => {
      setFalha("");
      identificarItem(campaignId, i.itemId).then(() => { avisarConhecimento(); avisarRegistros(); }, e => setFalha(e instanceof Error ? e.message : "Não foi possível identificar o item."));
    } });
  };
  // Item que ainda não chegou na sobreposição (recebido agora): busca de novo uma vez.
  const semDefinicao = sheet.inventory.filter(i => !srdItem(i.itemId)).map(i => i.itemId).join();
  useEffect(() => { if (semDefinicao) avisarConhecimento(); }, [semDefinicao]);

  const definirQuantidade = (i: InventoryEntry, n: number) => onChange(registrarMovimento(changeInventoryInstanceQuantity(draft, i.id, n - i.quantity), `${nome(i)}: quantidade de ${i.quantity} para ${n}`));
  const excluir = (i: InventoryEntry) => onChange(registrarMovimento(changeInventoryInstanceQuantity(draft, i.id, -i.quantity), `Removido: ${i.quantity > 1 ? `${i.quantity}× ` : ""}${nome(i)}`, new Date(), novos.has(i.id) ? i.itemId : undefined));
  const equipar = (i: InventoryEntry, equipped: boolean) => onChange(registrarMovimento({ ...draft, inventory: draft.inventory.map(x => (x.id === i.id ? { ...x, equipped } : x)) }, `${equipped ? "Equipado" : "Desequipado"}: ${nome(i)}`));
  const consumir = (i: InventoryEntry) => setConfirmar({ titulo: "Consumir", texto: `Consumir 1 de ${nome(i)}?`, acao: "Consumir",
    fazer: () => onChange(registrarMovimento(changeInventoryInstanceQuantity(draft, i.id, -1), `Usou ${nome(i)}`)) });
  // a seleção inteira vira UMA alteração da ficha; item mágico dado pelo mestre passa pela entrega (começa não identificado)
  const adicionarSelecionados = (selecionados: ItemParaAdicionar[]) => {
    let d = draft;
    const entregas: string[] = [], nomes: string[] = [];
    const anotar = (n: string, q: number) => { const t = q > 1 ? `${q}× ${n}` : n; nomes.push(t); return `Adicionado: ${t}`; };
    const proprio = (novo: ItemPessoalPronto) => {
      const { noCatalogo: _, ...dados } = novo;
      d = registrarMovimento(addInventoryInstance(d, { id: novoId(), itemId: ITEM_PROPRIO, equipped: false, origin: "acquired", ...dados }), anotar(novo.customName ?? "item", novo.quantity));
    };
    for (const { itemId, nome: rotulo, quantity, baseItemId: base, imageId, customName, description, pronto } of selecionados) {
      const dele = { ...(customName ? { customName } : {}), ...(description ? { description } : {}), ...(imageId ? { imageId } : {}) };
      if (pronto) { proprio({ ...pronto, quantity }); continue; }
      if (!permitido(itemId)) continue;
      // item da lista do Compêndio: vira um exemplar próprio, com os dados da lista; repetir soma no mesmo
      if (ehDoCompendio(itemId) && (customName || description)) {
        const def = srdItem(itemId)!;
        proprio({ customName: customName || def.nome, quantity, description: descricaoSubstituta(description) ?? descricaoDoItem(def),
          proprio: { categoria: def.categoria, ref: itemId, ...(def.peso != null ? { peso: def.peso } : {}), ...(def.custo ? { valor: { v: def.custo.v, u: def.custo.u } } : {}) } });
        continue;
      }
      if (ehDoCompendio(itemId)) {
        const def = srdItem(itemId)!, igual = d.inventory.find(i => i.itemId === ITEM_PROPRIO && i.proprio?.ref === itemId && i.customName === def.nome);
        if (igual) { d = registrarMovimento({ ...d, inventory: d.inventory.map(x => x.id === igual.id ? { ...x, quantity: x.quantity + quantity } : x) }, anotar(def.nome, quantity)); continue; }
        proprio({ customName: def.nome, quantity, description: descricaoDoItem(def),
          proprio: { categoria: def.categoria, ref: itemId, ...(def.peso != null ? { peso: def.peso } : {}), ...(def.custo ? { valor: { v: def.custo.v, u: def.custo.u } } : {}) } });
        continue;
      }
      if (mestre && bancoDeItens && personagemId && ehItemMagico(itemId) && !base) { entregas.push(itemId); continue; }
      const baseItemId = baseDoItem(itemId, base);
      d = registrarMovimento(addInventoryInstance(d, { id: novoId(), itemId, quantity, equipped: false, origin: "acquired", ...(baseItemId ? { baseItemId } : {}), ...dele }), anotar(customName || (baseItemId && nomeIdentificado(itemId, baseItemId)) || rotulo, quantity));
    }
    if (d !== draft) onChange(marcarAdquiridos(draft, d));
    if (nomes.length) avisarSucesso(`Adicionado: ${nomes.join(", ")}`);
    setEntregando(entregas);
    return true;
  };

  const permanentes = (i: InventoryEntry): AcaoDeMenu[] => [
    { rotulo: "Transferir", icone: ArrowLeftRight, acao: () => setJanela({ tipo: "transferir", item: i }), desabilitada: !transferir, motivo: "Disponível para personagens salvos na campanha" },
    { rotulo: "Descartar", icone: Trash2, perigo: true, acao: () => setJanela({ tipo: "excluir", item: i }) },
  ];
  // consultar o item tira o selo "Novo" (do jogador ou do mestre: o estado é o mesmo na ficha)
  // no computador, "detalhes" abre o item no painel lateral (a janela fica só no celular)
  const nav = useAbrirEmAba(), [noPainel, setNoPainel] = useState<string | null>(null), anfitriao = useAnfitriaoDoExemplar(noPainel && personagemId ? chaveDoExemplar(personagemId, noPainel) : "");
  useEffect(() => {
    if (janela?.tipo !== "detalhes" || !nav.disponivel || ehCelular() || !personagemId) return;
    setNoPainel(janela.item.id); nav.aoLado({ kind: "exemplar", ref: chaveDoExemplar(personagemId, janela.item.id), title: nome(janela.item) }); setJanela(null);
  }, [janela]);   // eslint-disable-line react-hooks/exhaustive-deps
  const idConsultado = janela?.tipo === "detalhes" ? janela.item.id : noPainel, consultado = idConsultado && novos.has(idConsultado) ? idConsultado : null;
  useEffect(() => { if (consultado) onChange(marcarVistos(draft, sheet.inventory, [consultado])); }, [consultado]);   // eslint-disable-line react-hooks/exhaustive-deps
  const visto = (i: InventoryEntry): AcaoDeMenu[] => novos.has(i.id) ? [{ rotulo: "Marcar como visto", icone: Eye, acao: () => onChange(marcarVistos(draft, sheet.inventory, [i.id])) }] : [];
  const acoes = (i: InventoryEntry): AcaoDeMenu[] => docDe(i) ? [...visto(i), { rotulo: "Ler", icone: BookOpenText, acao: () => setJanela({ tipo: "detalhes", item: i }) }, ...permanentes(i)] : [
    ...visto(i),
    { rotulo: "Ver detalhes", icone: Info, acao: () => setJanela({ tipo: "detalhes", item: i }) },
    ...(descobertaDe(i) ? [{ rotulo: "Abrir descoberta", icone: BookOpen, acao: () => onOpenContent(registroSpec(descobertaDe(i)!.entryId, descobertaDe(i)!.title)) }] : []),
    ...(oculto(i) && bancoDeItens && identificarExemplar ? [{ rotulo: "Identificar", icone: ScanSearch, acao: () => setJanela({ tipo: "identificar", item: i }) }] : []),
    ...(mestre && itemDaCampanha(i.itemId)?.identificaComo && (!bancoDeItens || itemDaCampanha(i.itemId)?.documento) ? [{ rotulo: itemDaCampanha(i.itemId)?.documento ? "Mostrar o objeto" : "Identificar item", icone: ScanSearch, acao: () => identificar(i) }] : []),
    ...(bancoDeItens && mestre && oculto(i) ? [{ rotulo: "Editar aparência", icone: Pencil, acao: () => setJanela({ tipo: "aparencia", item: i }) }] : []),
    ...(podeEquipar(idDasRegras(i)) ? [{ rotulo: i.equipped ? "Desequipar" : "Equipar", icone: i.equipped ? ShieldOff : ShieldCheck, acao: () => equipar(i, !i.equipped) }] : []),
    ...(podeUsar(i.itemId) ? [{ rotulo: "Usar", icone: Sparkles, acao: () => setJanela({ tipo: "usar", item: i }) }] : []),
    ...(ehProprio(i) && proprioConsumivel(i.proprio) ? [{ rotulo: "Consumir", icone: Sparkles, acao: () => consumir(i) }] : []),
    ...(ehProprio(i) ? [{ rotulo: "Editar item", icone: Pencil, acao: () => setJanela({ tipo: "editar", item: i }) }] : []),
    ...(mestre && !ehProprio(i) && !oculto(i) && !i.objectId && srdItem(i.itemId) ? [{ rotulo: "Personalizar exemplar", icone: Pencil, acao: () => setPersonalizando(i.id) }] : []),
    ...(ehProprio(i) && mestre ? [{ rotulo: "Vincular ao catálogo", icone: Link2, acao: () => setJanela({ tipo: "vincular", item: i }) }] : []),
    ...(!ehProprio(i) && !podeUsar(i.itemId) && srdItem(i.itemId)?.consumivel ? [{ rotulo: "Consumir", icone: Sparkles, acao: () => consumir(i) }] : []),
    ...(temCargas(i.itemId) ? [{ rotulo: srdItem(i.itemId)?.cargas ? "Cargas" : "Recuperar cargas", icone: RefreshCw, acao: () => setJanela({ tipo: "cargas", item: i }) }] : []),
    ...(i.attuned ? [{ rotulo: "Encerrar sintonização", icone: Link2, acao: () => void encerrar(i), desabilitada: !sintonizar, motivo: "Disponível depois da atualização 0027" }]
      : exigeSintonia(i) ? [{ rotulo: "Sintonizar", icone: Link2, acao: () => setJanela({ tipo: "sintonizar", item: i }), desabilitada: !sintonizar, motivo: "Disponível depois da atualização 0027" }] : []),
    ...(i.objectId ? [] : [{ rotulo: "Alterar quantidade", icone: Hash, acao: () => setJanela({ tipo: "quantidade", item: i }) }]),
    ...permanentes(i),
  ];
  // identificar ou sintonizar a partir dos detalhes volta a eles, já com o exemplar atualizado
  const voltarAosDetalhes = () => setJanela(j => (j && j.daJanela ? { tipo: "detalhes", item: j.item } : null));
  // na janela, os atalhos que só navegam ficam de fora
  const acoesDaJanela = (i: InventoryEntry) => acoes(i).filter(a => !["Marcar como visto", "Ver detalhes", "Ler", "Abrir descoberta", "Alterar quantidade"].includes(a.rotulo));
  // exemplar com estado próprio nunca empilha: a unidade nova entra separada
  const maisUm = (i: InventoryEntry) => empilha(i) ? definirQuantidade(i, i.quantity + 1)
    : onChange(marcarAdquiridos(draft, registrarMovimento(addInventoryInstance(draft, { id: novoId(), itemId: i.itemId, quantity: 1, equipped: false, origin: "acquired", ...(i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.imageId ? { imageId: i.imageId } : {}), ...(i.proprio ? { proprio: i.proprio, customName: i.customName, description: i.description } : {}) }), `Adicionado: ${nome(i)}`)));
  const quantidadeDe = (i: InventoryEntry) => i.objectId ? undefined : { menos: i.quantity > 1 ? () => definirQuantidade(i, i.quantity - 1) : undefined, mais: podeAumentar(i.itemId) ? () => maisUm(i) : undefined };
  const janelaDoItem = (it: InventoryEntry, onde: HTMLElement | undefined, fechar: () => void) => <JanelaDoExemplar anfitriao={onde} item={it} nome={nomeNaFicha(it)} acoes={acoesDaJanela(it).map(a => (a.rotulo === "Identificar" || a.rotulo === "Sintonizar" ? { ...a, acao: () => setJanela({ tipo: a.rotulo === "Identificar" ? "identificar" : "sintonizar", item: it, daJanela: true }) } : a))} onFechar={fechar}
        quantidade={quantidadeDe(it)} documento={docDe(it) && <LeitorDocumento doc={docDe(it)!}/>}
        notas={(() => { const c = lerEstadoJogo(draft).concedidos.filter(x => x.itemInstancia === it.id); return c.length ? <p>Concede enquanto estiver no inventário: {c.map(x => x.nome).join(", ")}.</p> : null; })()}/>;
  // o item da janela é sempre o atual (a quantidade pode ter mudado enquanto ela estava aberta)
  const doDialogo = janela ? sheet.inventory.find(i => i.id === janela.item.id) ?? janela.item : null;

  return <div className="ficha-pilha">
    {falha && <p role="alert" className="notice err">{falha}</p>}
    <section className="ficha-bloco ficha-moedas-carga" aria-label="Moedas e carga">
      <div className="ficha-moedas-area" role="region" aria-label="Moedas">
        <div className="ficha-titulo"><h2>Moedas</h2>
          <button type="button" className="ficha-acao-discreta" aria-label="Transferir moedas" title="Transferir moedas" disabled={!moedas} onClick={() => setMoedasAbertas(true)}><ArrowLeftRight size={15} aria-hidden="true"/></button></div>
        {moedas ? <CartaoMoedas carteira={draft.currency} ativas={moedas} onDefinir={(chave, n) => onChange(definirMoeda(draft, chave, n))}/> : <p className="muted" role="status">Carregando as moedas da campanha…</p>}
      </div>
      <div className="ficha-carga" role="region" aria-label="Carga">
        <p><span className="ficha-carga-rotulo">Carga</span> <strong data-testid="carga">{kg(peso)} de {kg(capacidade)}</strong></p>
        <div className="ficha-barra" role="meter" aria-label="Carga" aria-valuemin={0} aria-valuemax={capacidade} aria-valuenow={Math.min(peso, capacidade)}><span style={{ width: `${Math.min(100, capacidade ? (peso / capacidade) * 100 : 0)}%` }} className={peso > capacidade ? "excesso" : ""}/></div>
        {peso > capacidade && <p role="note" className="notice err">Carga acima da capacidade.</p>}
        {stats.ambiguousArmor && <p role="note" className="notice err">Há mais de uma armadura equipada; revise o equipamento.</p>}
        {stats.stealthDisadvantage && <p role="note" className="muted">Armadura equipada: desvantagem em testes de Furtividade.</p>}
        {stats.armorWithoutProficiency && <p role="note" className="notice err">Armadura equipada sem proficiência: desvantagem em testes, salvaguardas e ataques com Força ou Destreza, e não dá para conjurar magias.</p>}
      </div>
      {comSintonia.length > 0 && <details className="ficha-recolhivel ficha-sintonia">
        <summary><Link2 size={14} aria-hidden="true"/> <span>Sintonização</span> <span className="ficha-sintonia-contador"><span aria-hidden="true">{Array.from({ length: LIMITE_SINTONIA }, (_, i) => <span key={i} className={"ficha-ponto" + (i < sintonizados.length ? " cheio" : "")}/>)}</span> {sintonizados.length}/{LIMITE_SINTONIA}</span> <ChevronDown size={14} aria-hidden="true"/></summary>
        <p className="muted">{sintonizar ? "Só os itens sintonizados concedem os benefícios que exigem sintonização; aplique-os na mesa." : "Sintonizar fica disponível depois da atualização 0027 do banco."}</p>
        <ul className="ficha-linhas">{comSintonia.map(i => <li key={i.id}>
          <button type="button" className="link" aria-label={`Detalhes de ${nomeNaFicha(i)} na sintonização`} onClick={() => setJanela({ tipo: "detalhes", item: i })}>{nomeNaFicha(i)}</button>
          <small className="muted">{i.attuned ? "sintonizado" : "requer sintonização"}</small>
          {i.attuned && sintonizar && <button type="button" className="btn-link" aria-label={`Encerrar sintonização de ${nomeNaFicha(i)}`} onClick={() => void encerrar(i)}>Encerrar</button>}
        </li>)}</ul>
      </details>}
    </section>

    <section className="ficha-bloco" aria-label="Inventário do personagem">
      <CabecalhoDoInventario onAdicionar={() => setAdicionando(true)} vista={vista} onVista={onVista} ordem={ordem} onOrdem={setOrdem}
        extra={novos.size > 0 && <MenuDeAcoes titulo="Inventário" rotulo="Ações do inventário" acoes={[{ rotulo: "Marcar todos como vistos", icone: Eye, acao: () => onChange(marcarVistos(draft, sheet.inventory, novos)) }]}/>}/>
      <FiltrosDoInventario documento={docDe} itens={sheet.inventory} texto={texto} onTexto={setTexto} filtro={filtro} onFiltro={onFiltro}/>
      {(sheet.inventory.length > 0 || (mestre && moedasComSaldo.length > 0)) && <BarraDeSelecao selecao={sel} acoes={<>
        {loteDoMestre && <button type="button" className="btn-primary" onClick={() => setMovendo({ ids: sel.marcados.filter(x => !x.startsWith(PREFIXO_MOEDA)), maximo: sel.todos, moedas: Object.fromEntries(moedasComSaldo.filter(m => sel.marcado(PREFIXO_MOEDA + m.chave)).map(m => [m.chave, draft.currency?.[m.chave] ?? 0])) })}><ArrowLeftRight size={14} aria-hidden="true"/> Transferir</button>}
        <button type="button" className="btn-secondary danger" onClick={() => setConfirmar({ titulo: "Descartar itens", texto: `Descartar os itens selecionados? Eles saem do inventário.`, acao: "Descartar", fazer: () => { const ids = new Set(sel.marcados.filter(x => !x.startsWith(PREFIXO_MOEDA))); onChange(registrarMovimento(sheet.inventory.filter(i => ids.has(i.id)).reduce((d, i) => { const sem = changeInventoryInstanceQuantity(d, i.id, -i.quantity); return novos.has(i.id) ? registrarMovimento(sem, `Removido: ${nome(i)}`, new Date(), i.itemId) : sem; }, draft), `Descartados: ${ids.size} ${ids.size === 1 ? "item" : "itens"}`)); sel.limpar(); } })}>Descartar</button>
      </>}/>}
      {mestre && sel.ativa && moedasComSaldo.length > 0 && <ul className="ficha-moedas-selecao" aria-label="Moedas a transferir">{moedasComSaldo.map(m => <li key={m.chave}><label><MarcaDeSelecao marcado={sel.marcado(PREFIXO_MOEDA + m.chave)} onAlternar={() => sel.alternar(PREFIXO_MOEDA + m.chave)} rotulo={`Selecionar moedas: ${m.sigla}`}/> {(draft.currency?.[m.chave] ?? 0).toLocaleString("pt-BR")} {m.sigla}</label></li>)}</ul>}
      {sheet.inventory.length === 0 ? <p className="muted">Inventário vazio.</p> : itens.length === 0 ? <p className="muted" role="status">Nenhum item com esse filtro.</p> :
        <ul className={"ficha-itens " + vista}>{itens.map(i => {
          const doc = docDe(i), capa = exemplares.imagem(i), rotulo = nomeNaFicha(i), abrir = () => setJanela({ tipo: "detalhes", item: i });
          return <CartaoDoExemplar key={i.id} item={i} nome={rotulo} quantidade={doc || i.objectId ? undefined : { max: podeAumentar(i.itemId) ? 9999 : i.quantity, onAjustar: d => definirQuantidade(i, Math.max(1, i.quantity + d)), onZerar: () => setJanela({ tipo: "excluir", item: i }) }} novo={novos.has(i.id) ? (i.id === recente ? "recente" : "sim") : undefined} documento={doc?.type} acoes={acoes(i)} onAbrir={abrir} selecao={sel.ativa ? { marcado: sel.marcado(i.id), onAlternar: () => sel.alternar(i.id) } : undefined}
            imagem={doc ? <ImagemDoDocumento doc={doc} tamanho={64}/> : capa === undefined || i.proprio ? <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId} proprio={i.proprio} nome={rotulo}/> : capa === null ? <span className="item-imagem"><ScrollText aria-hidden="true"/></span> : capa}
            acaoRapida={doc ? <button type="button" className="item-acao" aria-label={`Ler ${rotulo}`} onClick={abrir}>Ler</button>
              : <AcaoPrincipal item={i} nome={rotulo} onEquipar={() => equipar(i, !i.equipped)} onUsar={() => setJanela({ tipo: "usar", item: i })} onIdentificar={oculto(i) && bancoDeItens && identificarExemplar ? () => setJanela({ tipo: "identificar", item: i }) : undefined}
                onSintonizar={exigeSintonia(i) && !i.attuned && sintonizar ? () => setJanela({ tipo: "sintonizar", item: i }) : undefined}/>}/>;
        })}</ul>}
    </section>

    {antesDoHistorico}
    {historicoNovo && campaignId && personagemId ? <section className="ficha-bloco">
      <details className="ficha-recolhivel" onToggle={e => setHistoricoAberto((e.currentTarget as HTMLDetailsElement).open)}><summary><History size={14} aria-hidden="true"/> <span>Histórico de movimentações</span> <ChevronDown size={14} aria-hidden="true"/></summary>
        {historicoAberto && <HistoricoDeMovimentacoes cid={campaignId} alvo={personagemId}/>}</details>
    </section>
    : estado.historico.length > 0 && <section className="ficha-bloco" aria-label="Histórico de movimentações">
      <details className="ficha-recolhivel"><summary><History size={14} aria-hidden="true"/> <span>Histórico de movimentações ({estado.historico.length})</span> <ChevronDown size={14} aria-hidden="true"/></summary>
        <ol className="ficha-historico">{estado.historico.map((m, i) => { const texto = m.itemId ? m.texto.replace("{item}", srdItem(m.itemId)?.nome ?? "item") : m.texto, Icone = iconeDoMovimento(texto);
          return <li key={m.em + i}><span className="ficha-historico-icone" aria-hidden="true"><Icone size={14}/></span><span>{texto}</span><time dateTime={m.em || undefined} title={m.em ? new Date(m.em).toLocaleString("pt-BR") : undefined}>{quando(m.em)}</time></li>; })}</ol></details>
    </section>}
    {confirmar && <Confirmar {...confirmar} onFechar={() => setConfirmar(null)}/>}
    {movendo && personagemId && campaignId && (codex?.transferirTudo || codex?.negociarEmLote) && <TransferenciaDoMestre origemId={personagemId} origemNome={draft.name.trim() || "Este personagem"} carteira={draft.currency ?? {}} campaignId={campaignId} moedasMarcadas={movendo.moedas}
      linhas={sheet.inventory.filter(i => movendo.ids.includes(i.id)).map(i => ({ chave: i.id, nome: nomeNaFicha(i), imagem: <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId}/>, disponivel: i.quantity, quantidade: movendo.maximo ? i.quantity : 1 }))}
      onConfirmar={async (lote, operacao) => { await (codex.transferirTudo ? codex.transferirTudo(campaignId, lote, operacao) : codex.negociarEmLote!(campaignId, { de: lote.de, para: lote.para, pagar: false, linhas: lote.linhas.map(x => ({ ...x, preco: null })) }, operacao)); avisarSucesso("Transferência concluída."); avisarConhecimento(); avisarRegistros(); setMovendo(undefined); sel.limpar(); }}
      onFechar={() => setMovendo(undefined)}/>}

    {sheet.inventory.filter(i => i.id === personalizando).map(i => <JanelaPersonalizar key={i.id} item={i} onFechar={() => setPersonalizando(undefined)}
      onSalvar={v => { onChange({ ...draft, inventory: draft.inventory.map(x => x.id === i.id ? comPersonalizacao(x, v) : x) }); setPersonalizando(undefined); }}/>)}
    {adicionando && <JanelaAdicionarItem permitido={permitido} moedas={moedas ?? TODAS_AS_MOEDAS}
      extras={searchCompendium(criadorRules, { kind: "item" }).map(l => ({ id: l.ref.id, nome: l.name }))} documentos={personagemId ? paraAdicionar : []}
      onAdicionar={adicionarSelecionados} onDocumento={setDocumentoAberto} onFechar={() => setAdicionando(false)}/>}
    {documentoAberto && personagemId && <AquisicaoDeDocumento doc={documentoAberto} destino={{ id: personagemId, nome: draft.name.trim() || "este personagem" }} mestre={mestre} onFechar={() => setDocumentoAberto(undefined)}/>}
    {entregando.length > 0 && !adicionando && personagemId && <JanelaEntrega key={entregando[0]} definitionId={entregando[0]} nome={srdItem(entregando[0])?.nome ?? entregando[0]} destinoInicial={{ id: personagemId, nome: draft.name.trim() || "este personagem" }} onFechar={() => setEntregando(l => l.slice(1))}/>}
    {moedasAbertas && moedas && <TransferirMoedas onTransferir={transferirMoedas} carteira={draft.currency} ativas={moedas} campaignId={campaignId} personagemId={personagemId} onFechar={() => setMoedasAbertas(false)}/>}
    {noPainel && anfitriao && sheet.inventory.some(i => i.id === noPainel) && janelaDoItem(sheet.inventory.find(i => i.id === noPainel)!, anfitriao, () => setNoPainel(null))}
    {janela && doDialogo && <>
      {janela.tipo === "identificar" && identificarExemplar && <IdentificarItem nome={nome(doDialogo)} onIdentificar={() => identificarExemplar(doDialogo.id)} onFechar={voltarAosDetalhes}/>}
      {janela.tipo === "sintonizar" && sintonizar && <SintonizarItem nome={nome(doDialogo)} ativos={sintonizados.length} onSintonizar={() => sintonizar(doDialogo.id, true)} onFechar={voltarAosDetalhes}/>}
      {janela.tipo === "editar" && <ItemPessoal inicial={doDialogo} moedas={moedas ?? TODAS_AS_MOEDAS} onFechar={() => setJanela(null)} onSalvar={novo => { onChange({ ...draft, inventory: draft.inventory.map(x => x.id === doDialogo.id ? { ...x, ...novo } : x) }); setJanela(null); }}/>}
      {janela.tipo === "vincular" && <VincularAoCatalogo item={doDialogo} campaignId={campaignId} onFechar={() => setJanela(null)} onVincular={v => { onChange(registrarMovimento({ ...draft, inventory: draft.inventory.map(x => x.id === v.id ? v : x) }, `Vinculado ao catálogo: ${nome(doDialogo)}`)); setJanela(null); avisarSucesso("Item vinculado ao catálogo."); }}/>}
      {janela.tipo === "aparencia" && <EditarAparencia item={doDialogo} onFechar={() => setJanela(null)}/>}
      {janela.tipo === "cargas" && <RecuperarCargas item={doDialogo} gasto={draft.spentResources[chaveDeCargas(doDialogo.id)] ?? 0} onGasto={n => onChange(definirCargasGastas(draft, doDialogo.id, n))} onFechar={() => setJanela(null)}/>}
      {janela.tipo === "detalhes" && sheet.inventory.some(i => i.id === doDialogo.id) && janelaDoItem(doDialogo, undefined, () => setJanela(null))}
      {janela.tipo === "usar" && <UsarItem item={doDialogo} nomeProprio={draft.name.trim() || "este personagem"} campaignId={campaignId} personagemId={personagemId} vida={draft.currentHp} maximo={sheet.maxHp} onUsar={cura => usarItem(doDialogo.id, cura)} onUsarEm={usarEmOutro && ((cura, alvo) => usarEmOutro(doDialogo.id, cura, alvo))} onFechar={() => setJanela(null)}/>}
      {janela.tipo === "transferir" && transferir && <TransferirItem item={doDialogo} campaignId={campaignId} personagemId={personagemId} onTransferir={(destino, q) => transferir(destino, doDialogo.id, q)} onFechar={() => setJanela(null)}/>}
      {janela.tipo === "quantidade" && <QuantidadeItem item={doDialogo} podeAumentar={podeAumentar(doDialogo.itemId)} onDefinir={n => definirQuantidade(doDialogo, n)} onFechar={() => setJanela(null)}/>}
      {janela.tipo === "excluir" && <ExcluirItem item={doDialogo} restrito={!permitido(doDialogo.itemId)} onExcluir={() => excluir(doDialogo)} onFechar={() => setJanela(null)}/>}
    </>}
  </div>;
}


/** A ação do dia a dia de cada item, discreta no rodapé do cartão. */
function AcaoPrincipal({ item, nome, onEquipar, onUsar, onIdentificar, onSintonizar }: { item: InventoryEntry; nome: string; onEquipar: () => void; onUsar: () => void; onIdentificar?: () => void; onSintonizar?: () => void }) {
  if (podeEquipar(idDasRegras(item))) return <button type="button" className={"item-acao" + (item.equipped ? " ativa" : "")} aria-pressed={item.equipped} aria-label={item.equipped ? `Equipado: ${nome}` : `Equipar ${nome}`} onClick={onEquipar}>{item.equipped ? <><Check size={13} aria-hidden="true"/> Equipado</> : "Equipar"}</button>;
  if (onIdentificar) return <button type="button" className="item-acao" aria-label={`Identificar ${nome}`} onClick={onIdentificar}>Identificar</button>;
  if (onSintonizar) return <button type="button" className="item-acao" aria-label={`Sintonizar ${nome}`} onClick={onSintonizar}>Sintonizar</button>;
  if (podeUsar(item.itemId)) return <button type="button" className="item-acao" aria-label={`Usar ${nome}`} onClick={onUsar}>Usar</button>;
  return <span/>;
}

const iconeDoMovimento = (t: string) => (/^(Recebeu|Adicionado|\+)/.test(t) ? ArrowDownLeft : /^(Enviou|Removido)/.test(t) ? ArrowUpRight : /^Usou/.test(t) ? FlaskConical : /descanso/i.test(t) ? RefreshCw : /equipado/i.test(t) ? ShieldCheck : Dices);
/** Hora para hoje; data e hora para os outros dias. */
function quando(em: string): string {
  const d = new Date(em); if (!em || Number.isNaN(d.getTime())) return "";
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${hora}`;
}

