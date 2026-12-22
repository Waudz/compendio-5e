/** Janela própria de adição de itens (personagem, NPC, local, recipiente e loot): catálogo navegável sem digitar, com os mesmos
 *  filtros e ordenações do Compêndio, seleção múltipla que sobrevive à pesquisa e revisão antes de confirmar. Nada é gravado até
 *  "Adicionar (N)"; se a gravação falhar, a seleção continua. */
import { ArrowLeft, Pencil, Plus, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useCampaigns } from "../CampaignsContext";
import { itemDaCampanha, itensDaCampanha, useVersaoCatalogo } from "../catalogue/campanha";
import { consultar, indexar, normalizar } from "../catalogue/nucleo/busca";
import { categoriaItens } from "../catalogue/sistemas/dnd5e-2014/categorias";
import { formatarValor, itensDoCatalogo, srdItem } from "../catalogue/srd-2014-items";
import { avisarConhecimento, useCodexApi, type Documento } from "../compendio/conhecimento";
import { rotuloDoTipo } from "../compendio/tiposDescoberta";
import { ImagemDoDocumento, LeitorDocumento } from "../documentos/Leitor";
import { TODAS_AS_MOEDAS, type ChaveMoeda } from "../moedas/moedas";
import { Modal } from "../ui/Modal";
import { combinaComABusca } from "./buscaDeItens";
import { kg } from "./exemplar";
import { FichaDoExemplar } from "./FichaDoExemplar";
import { baseDoItem, precisaDeBase } from "./identificacao";
import { ImagemDoExemplar } from "./ImagemDoExemplar";
import { ItemPessoal, type ItemPessoalPronto } from "./ItemPessoal";
import { Passo, SeletorDeMoeda } from "./Movimentacao";
import { personalizacaoDaVariacao } from "./personalizacao";
import { PersonalizarExemplar } from "./PersonalizarExemplar";
import { linhasDoItem } from "./PesquisaDeItens";
import { SeletorBase } from "./SeletorBase";
import { salvarNoCatalogo } from "./salvarNoCatalogo";
import "./janela-adicao.css";

const variacoesDoItem = (id: string) => id.startsWith("unid-") || itemDaCampanha(id)?.mascara ? undefined : itemDaCampanha(id)?.variacoes;

export type ItemParaAdicionar = { /** Só com `comPreco`: preço unitário no comércio (null = sem preço). */ preco?: { v: number; u: ChaveMoeda } | null; itemId: string; nome: string; quantity: number; baseItemId?: string; imageId?: string; cd?: number; customName?: string; description?: string; /** Item criado na própria janela, para o inventário do personagem. */ pronto?: ItemPessoalPronto };
type Selecionado = ItemParaAdicionar & { chave: string; variacao?: string; precoTexto?: string; precoMoeda?: ChaveMoeda };
/** Preço de comércio: o do catálogo até o mestre mudar; vazio = sem preço. */
const precoPadrao = (itemId: string): { v: string; u: ChaveMoeda } => { const c = srdItem(itemId)?.custo; return c && Number.isInteger(c.v) && c.v > 0 ? { v: String(c.v), u: c.u as ChaveMoeda } : { v: "", u: "gp" }; };
const lerPreco = (texto: string, u: ChaveMoeda): { v: number; u: ChaveMoeda } | null | undefined => (!texto.trim() ? null : /^\d{1,9}$/.test(texto.trim()) ? { v: Number(texto), u } : undefined);

const PAGINA = 30;
const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR");

export function JanelaAdicionarItem({ titulo = "Adicionar item", nomeDoCampo = "Adicionar item do catálogo", documentos = [], extras = [], permitido = () => true, permiteCD = false, comPreco = false, personalizavel = true, moedas, onAdicionar, onDocumento, onFechar,
  rotuloConfirmar = n => `Adicionar (${n})`, topo, outrosSelecionados = 0, inicial }: {
  titulo?: string; nomeDoCampo?: string; documentos?: Documento[]; /** Itens fora do catálogo de itens (equipamento de origem). */ extras?: { id: string; nome: string }[];
  permitido?: (id: string) => boolean; permiteCD?: boolean; /** Comércio: a revisão mostra o preço de cada item, editável. */ comPreco?: boolean; /** Onde o destino guarda nome e descrição do exemplar. */ personalizavel?: boolean; /** Inventário do personagem: "Criar item personalizado" cria um item dele. */ moedas?: readonly ChaveMoeda[];
  onAdicionar: (itens: ItemParaAdicionar[]) => boolean | Promise<boolean>; onDocumento?: (d: Documento) => void; onFechar: () => void;
  /** "Distribuir itens": o botão final segue para a escolha dos destinatários, com moedas escolhidas acima da lista. */
  rotuloConfirmar?: (total: number) => string; topo?: ReactNode; /** Seleções fora da lista (moedas) que também liberam a confirmação. */ outrosSelecionados?: number;
  /** Seleção ao reabrir a janela (voltar da etapa seguinte). */ inicial?: ItemParaAdicionar[];
}) {
  const { active } = useCampaigns();
  const api = useCodexApi();
  const versao = useVersaoCatalogo();
  const [texto, setTexto] = useState(""), [filtros, setFiltros] = useState<Record<string, string | boolean>>({}), [ordem, setOrdem] = useState(""), [abertos, setAbertos] = useState(false), [limite, setLimite] = useState(PAGINA);
  const [itens, setItens] = useState<Selecionado[]>(() => (inicial ?? []).map(i => ({ ...i, chave: i.customName || i.description || i.imageId ? crypto.randomUUID() : i.itemId }))), [revisando, setRevisando] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(false);
  const [proprio, setProprio] = useState<string>(), [consulta, setConsulta] = useState<{ item?: { id: string; nome: string }; doc?: Documento }>();

  // criações e substituições da campanha primeiro; aparências não identificadas não são entradas de catálogo
  const indice = useMemo(() => {
    const daMesa = itensDaCampanha().filter(x => !x.mascara).map(x => x.item);
    return indexar(categoriaItens, [...daMesa, ...itensDoCatalogo().filter(i => !daMesa.some(m => m.id === i.id))]);
  }, [versao]);
  const termo = normalizar(texto.trim());
  const soDocumentos = filtros.categoria === "documentos";
  const resultados = useMemo(() => {
    if (soDocumentos) return [];
    const lista = consultar(indice, { filtros, ordenar: ordem || undefined }).filter(i => permitido(i.id) && (!termo || combinaComABusca(i, termo) || (personalizavel && variacoesDoItem(i.id)?.some(v => normalizar(v.nome).includes(termo))))).map(i => ({ id: i.id, nome: i.nome }));
    const filtrando = Object.values(filtros).some(v => v !== "" && v !== false);
    if (!filtrando) lista.push(...extras.filter(e => permitido(e.id) && !indice.itens.some(c => c.id === e.id) && (!termo || combinaComABusca(e, termo))));
    if (!ordem) lista.sort((a, b) => (termo ? Number(normalizar(b.nome).startsWith(termo)) - Number(normalizar(a.nome).startsWith(termo)) : 0) || porNome(a, b));
    return lista;
  }, [indice, filtros, ordem, termo, extras, permitido, soDocumentos]);
  const docs = soDocumentos || (termo && !filtros.categoria) ? documentos.filter(d => normalizar(d.title).includes(termo)) : [];

  const incluir = (itemId: string, nome: string, variacao?: import("./personalizacao").VariacaoDeItem) => {
    const chave = variacao ? itemId + ":" + variacao.id : itemId;
    setItens(atuais => atuais.some(i => i.chave === chave) ? atuais : [...atuais, { chave, itemId, nome, quantity: 1, baseItemId: baseDoItem(itemId), variacao: variacao?.id, ...(variacao ? personalizacaoDaVariacao(variacao, nome) : {}) }]);
  };
  const ajustar = (chave: string, campos: Partial<Selecionado>) => setItens(atuais => atuais.map(i => i.chave === chave ? { ...i, ...campos } : i));
  const retirar = (chave: string) => setItens(atuais => atuais.filter(i => i.chave !== chave));
  const precoDe = (i: Selecionado) => { const p = precoPadrao(i.itemId); return { v: i.precoTexto ?? p.v, u: i.precoMoeda ?? p.u }; };
  const precoInvalido = comPreco && itens.some(i => { const p = precoDe(i); return lerPreco(p.v, p.u) === undefined; });
  const faltaBase = itens.filter(i => !i.pronto && precisaDeBase(i.itemId, i.baseItemId));
  const confirmar = async () => {
    setOcupado(true);
    setErro(false);
    // as definições do catálogo só nascem aqui; se o inventário não gravar, são removidas
    const criadas: { desfazer: () => unknown }[] = [];
    let ok = false;
    try {
      const prontos: ItemParaAdicionar[] = [];
      for (const { chave, variacao, precoTexto, precoMoeda, ...i } of itens) {
        const preco = comPreco ? lerPreco(precoDe({ chave, variacao, precoTexto, precoMoeda, ...i }).v, precoDe({ chave, variacao, precoTexto, precoMoeda, ...i }).u) : undefined;
        if (!i.pronto?.noCatalogo) { prontos.push(comPreco ? { ...i, preco } : i); continue; }
        const d = await salvarNoCatalogo(api!, active!.campaign.id, i.pronto);
        criadas.push(d);
        prontos.push({ itemId: d.id, nome: d.nome, quantity: i.quantity, cd: i.cd, ...(comPreco ? { preco } : {}) });
      }
      ok = await onAdicionar(prontos);
    } catch { /* tratado abaixo */ }
    if (ok) { if (criadas.length) avisarConhecimento(); onFechar(); return; }
    await Promise.all(criadas.map(c => c.desfazer()));
    setErro(true);
    setOcupado(false);
  };

  const podeCriarDaMesa = active?.role === "mestre" && !!api?.saveDefinition && !!api.removeDefinition;
  const criar = () => setProprio(texto.trim());
  const filtrar = (id: string, valor: string | boolean) => {
    setFiltros(v => {
      const f = { ...v, [id]: valor };
      if (id === "categoria") for (const d of categoriaItens.filtros) if (valor && d.categorias && !d.categorias.includes(String(valor))) delete f[d.id];
      return f;
    });
    setLimite(PAGINA);
  };
  const categoria = categoriaItens.filtros.find(f => f.id === "categoria");
  const escolhida = String(filtros.categoria ?? "");
  const outros = categoriaItens.filtros.filter(f => f.id !== "categoria" && (!f.categorias || (escolhida && f.categorias.includes(escolhida))));
  const ativos = outros.filter(f => filtros[f.id]).length;

  const quantidade = (i: Selecionado) => <Passo valor={i.quantity} min={1} max={9999} rotulo={`Quantidade de ${i.nome}`} onChange={q => ajustar(i.chave, { quantity: q })}/>;
  const total = itens.length, liberados = total + outrosSelecionados;

  return <><Modal titulo={titulo} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={960} alturaFixa
    acoes={<div className="adicao-rodape">
      <span role="status">{liberados} {liberados === 1 ? "selecionado" : "selecionados"}</span>
      {revisando ? <button type="button" className="btn-secondary" onClick={() => setRevisando(false)}><ArrowLeft size={14} aria-hidden="true"/> Voltar ao catálogo</button>
        : <button type="button" className="btn-secondary" disabled={!total} onClick={() => setRevisando(true)}>Revisar</button>}
      <button type="button" className="btn-primary" disabled={ocupado || !liberados || faltaBase.length > 0 || precoInvalido} onClick={() => void confirmar()}>{rotuloConfirmar(liberados)}</button>
    </div>}>
    <fieldset disabled={ocupado} className="adicao">
      {erro && <p role="alert" className="notice err">Não foi possível salvar os itens. A seleção continua disponível.</p>}
      {topo}
      {!revisando && faltaBase.length > 0 && <p className="muted">Escolha a base de {faltaBase.map(i => i.nome).join(", ")} em Revisar.</p>}
      <div className="adicao-catalogo" hidden={revisando}>
        <div className="adicao-busca">
          <input type="search" aria-label={nomeDoCampo} placeholder="Pesquisar no catálogo" autoFocus={!window.matchMedia?.("(max-width:700px)").matches} value={texto} onChange={e => { setTexto(e.target.value); setLimite(PAGINA); }}/>
          <select aria-label="Categoria" value={escolhida} onChange={e => filtrar("categoria", e.target.value)}>
            <option value="">Todas as categorias</option>
            {categoria?.tipo === "selecao" && categoria.opcoes.map(o => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
            {documentos.length > 0 && <option value="documentos">Documentos</option>}
          </select>
          <button type="button" className="btn-secondary" aria-expanded={abertos} onClick={() => setAbertos(a => !a)}><SlidersHorizontal size={14} aria-hidden="true"/> Filtros{ativos ? ` (${ativos})` : ""}</button>
          <select aria-label="Ordenar" value={ordem} onChange={e => setOrdem(e.target.value)}><option value="">Ordem padrão</option>{categoriaItens.ordenacoes.map(o => <option key={o.id} value={o.id}>{o.rotulo}</option>)}</select>
        </div>
        {abertos && <div className="adicao-filtros" role="group" aria-label="Filtros">{outros.map(f => f.tipo === "selecao"
          ? <label key={f.id}>{f.rotulo}<select aria-label={"Filtrar por " + f.rotulo.toLocaleLowerCase("pt-BR")} value={String(filtros[f.id] ?? "")} onChange={e => filtrar(f.id, e.target.value)}><option value="">Todos</option>{f.opcoes.map(o => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></label>
          : f.tipo === "numero" ? <label key={f.id}>{f.rotulo}<input type="number" inputMode="decimal" min={0} step="any" value={String(filtros[f.id] ?? "")} onChange={e => filtrar(f.id, e.target.value)}/></label>
          : <label key={f.id} className="check"><input type="checkbox" checked={!!filtros[f.id]} onChange={e => filtrar(f.id, e.target.checked)}/>{f.rotulo}</label>)}
          {ativos > 0 && <button type="button" className="btn-link" onClick={() => setFiltros(escolhida ? { categoria: escolhida } : {})}>Limpar filtros</button>}</div>}
        <ul className="adicao-lista" aria-label="Resultados da pesquisa de itens">
          {docs.map(d => <li key={d.entryId}>
            <button type="button" className="adicao-abrir" aria-label={`Consultar ${d.title}`} onClick={() => (onDocumento ? onDocumento(d) : setConsulta({ doc: d }))}><ImagemDoDocumento doc={d} tamanho={40}/>
              <span><strong>{d.title}</strong><small>Documento · {rotuloDoTipo(d.type)}</small><small>{d.owner ? `Com ${d.owner}` : "Sem proprietário"}</small></span></button>
            {onDocumento && <button type="button" className="btn-secondary adicao-mais" aria-label={`Adicionar ${d.title}`} onClick={() => onDocumento(d)}><Plus size={14} aria-hidden="true"/> Adicionar</button>}
          </li>)}
          {resultados.slice(0, limite).map(i => {
            const sel = itens.find(x => x.chave === i.id), custo = srdItem(i.id)?.custo;
            return <li key={i.id} className={sel ? "marcado" : ""}>
              <button type="button" className="adicao-abrir" aria-label={`Consultar ${i.nome}`} onClick={() => setConsulta({ item: i })}><ImagemDoExemplar itemId={i.id}/>
                <span><strong>{i.nome}</strong>{linhasDoItem(i.id).map(l => <small key={l}>{l}</small>)}{custo && <small>{formatarValor(custo)}</small>}</span></button>
              {sel ? <span className="adicao-qtd">{quantidade(sel)}<button type="button" className="adicao-retirar" aria-label={`Retirar ${i.nome} da seleção`} onClick={() => retirar(i.id)}><X size={14} aria-hidden="true"/></button></span>
                : <button type="button" className="btn-secondary adicao-mais" aria-label={`Adicionar ${i.nome}`} onClick={() => incluir(i.id, i.nome)}><Plus size={14} aria-hidden="true"/> Adicionar</button>}
              {personalizavel && variacoesDoItem(i.id)?.map(v => {
                const chave = i.id + ":" + v.id, escolhida = itens.find(x => x.chave === chave);
                return <div key={v.id} className="row"><span>{v.nome}</span>{escolhida ? <>{quantidade(escolhida)}<button type="button" className="btn-link" onClick={() => retirar(chave)}>Retirar {v.nome}</button></> : <button type="button" className="btn-secondary" onClick={() => incluir(i.id, i.nome, v)}>Adicionar {v.nome}</button>}</div>;
              })}
            </li>;
          })}
          {resultados.length > limite && <li className="adicao-resto"><button type="button" className="btn-link" onClick={() => setLimite(l => l + PAGINA)}>Mostrar mais ({resultados.length - limite})</button></li>}
          {!resultados.length && !docs.length && <li className="muted" role="status">Nenhum item encontrado.</li>}
        </ul>
        {(moedas || podeCriarDaMesa) && <button type="button" className="btn-link adicao-criar" onClick={criar}><Pencil size={14} aria-hidden="true"/> Criar item personalizado</button>}
      </div>
      {revisando && comPreco && <p className="muted">O preço e a variação valem só para este comércio; o catálogo não muda.</p>}
      {revisando && <ul className="adicao-lista" aria-label="Itens selecionados">
        {itens.map(i => <li key={i.chave} className="adicao-revisao">
          <span className="adicao-abrir"><ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId} imageId={i.imageId} proprio={i.pronto?.proprio} nome={i.nome}/><span><strong>{i.customName ?? i.nome}</strong>{i.customName && <small>{i.nome}</small>}{i.pronto?.proprio?.peso != null && <small>{kg(i.pronto.proprio.peso)}</small>}</span></span>
          <span className="adicao-qtd">{quantidade(i)}
            {permiteCD && <label className="loot-config-cd">CD<input type="number" min={1} max={40} aria-label={`CD de ${i.nome}`} value={i.cd ?? ""} onChange={e => { const cd = e.target.valueAsNumber; ajustar(i.chave, { cd: Number.isInteger(cd) && cd >= 1 && cd <= 40 ? cd : undefined }); }}/></label>}
            <button type="button" className="adicao-retirar" aria-label={`Retirar ${i.nome} da seleção`} onClick={() => { retirar(i.chave); if (total === 1) setRevisando(false); }}><X size={14} aria-hidden="true"/></button></span>
          {comPreco && <span className="adicao-preco row"><label>Preço unitário<input type="number" inputMode="numeric" min={0} aria-label={`Preço de ${i.nome}`} placeholder="Sem preço" value={precoDe(i).v} onChange={e => ajustar(i.chave, { precoTexto: e.target.value, precoMoeda: precoDe(i).u })}/></label>
            <label>Moeda<SeletorDeMoeda valor={precoDe(i).u} rotulo={`Moeda de ${i.nome}`} onChange={m => ajustar(i.chave, { precoMoeda: m, precoTexto: precoDe(i).v })}/></label></span>}
          {!i.pronto && precisaDeBase(i.itemId) && <SeletorBase itemId={i.itemId} valor={i.baseItemId ?? ""} rotulo={`Base de ${i.nome}`} onChange={baseItemId => ajustar(i.chave, { baseItemId })}/>}
          {personalizavel && !i.pronto && !!variacoesDoItem(i.itemId)?.length && <label>Variação<select value={i.variacao ?? ""} onChange={e => {
            const v = variacoesDoItem(i.itemId)?.find(x => x.id === e.target.value);
            ajustar(i.chave, { variacao: v?.id, ...(v ? personalizacaoDaVariacao(v, i.nome) : { customName: undefined, description: undefined, imageId: undefined }) });
          }}><option value="">Original</option>{variacoesDoItem(i.itemId)?.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}</select></label>}
          {personalizavel && !i.pronto && <PersonalizarExemplar key={(i.baseItemId ?? "") + ":" + (i.variacao ?? "")} itemId={i.itemId} baseItemId={i.baseItemId} rotulo={i.nome} valor={{ customName: i.customName, description: i.description, imageId: i.imageId }}
            onChange={v => ajustar(i.chave, { customName: v.customName, description: v.description, imageId: v.imageId })}/>}
        </li>)}
      </ul>}
    </fieldset>
  </Modal>
    {consulta?.item && <Modal titulo={consulta.item.nome} onFechar={() => setConsulta(undefined)} sistema="sistema-dnd" largura={560}
      acoes={<button type="button" className="btn-primary" onClick={() => { incluir(consulta.item!.id, consulta.item!.nome); setConsulta(undefined); }}><Plus size={14} aria-hidden="true"/> Selecionar</button>}>
      <div className="janela-exemplar"><FichaDoExemplar item={{ id: "consulta", itemId: consulta.item.id, quantity: 1 }} imagem={<ImagemDoExemplar itemId={consulta.item.id}/>}/></div>
    </Modal>}
    {consulta?.doc && <Modal titulo={consulta.doc.title} onFechar={() => setConsulta(undefined)} sistema="sistema-dnd" largura={560}><LeitorDocumento doc={consulta.doc}/></Modal>}
    {proprio !== undefined && <ItemPessoal rapido nomeSugerido={proprio} moedas={moedas ?? TODAS_AS_MOEDAS} rotuloSalvar="Selecionar" catalogo={podeCriarDaMesa ? (moedas ? "opcional" : "obrigatorio") : undefined} onFechar={() => setProprio(undefined)}
      onSalvar={pronto => { const chave = crypto.randomUUID(); setItens(a => [...a, { chave, itemId: chave, nome: pronto.customName ?? "Item", quantity: pronto.quantity, pronto }]); setProprio(undefined); }}/>}
  </>;
}
