// Locais como um explorador de arquivos: a árvore vem dos vínculos reais "Localizado em"; o painel mostra o que há no local.
import { PedidoDeRegistro, EVENTO_REVER_REGISTRO, type DetalheRever } from "../ui/pedidoDeRegistro";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, List, MapPin, Pencil, Pin, Plus } from "lucide-react";
import { useEffect, useMemo, useState, useContext, useRef } from "react";
import { normalizar } from "../catalogue/nucleo/busca";
import { useCampaigns } from "../CampaignsContext";
import { useAbrirEmAba, OrigemAbaContext } from "../abrirEmAba";
import { Aviso } from "../Diario";
import { useModoJogador } from "../modoJogador";
import { ComercioEInventarioDoLocal } from "../npc/ComerciosPorOferta";
import { capacidadesDoLocal, iconeDoLocal } from "./campos";
import { useAcoesDeFixar, useFixados } from "./fixados";
import { useSecoesAbertas } from "../ui/secoesAbertas";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import { Explorador } from "../ui/Explorador";
import { definirTituloDaAba } from "../ui/tituloDaAba";
import { ehCelular } from "../ui/celular";
import type { TabSpec } from "../workspace";
import { useAcoesDoRegistro } from "./acoesDoRegistro";
import { BotaoDeVisibilidade } from "./BotaoDeVisibilidade";
import { EVENTO_CODEX, useCodexApi, type CodexLink } from "./conhecimento";
import { useGruposDeNpcs } from "./gruposDeNpcs";
import { registroSpec } from "./navegacao";
import { useLinhasCampanha, type LinhaCompendio } from "./consulta";
import { ListaCampanha } from "./ListaCampanha";
import { RegistroCompendioPagina } from "./Paginas";
import { EditorConhecimento } from "./RegistrosCampanha";
import { Modal } from "../ui/Modal";
import { CabecalhoFicha, CartaEmbutidaContext } from "../ficha/CabecalhoFicha";
import "../ficha/ficha.css";
import { ImagemRegistro } from "./VisaoRegistro";
import { avisarConhecimento } from "./conhecimento";

type Aba = "sobre" | "locais" | "personagens" | "organizacoes" | "documentos" | "outros" | "inventario";
type Estado = { sel: string; /** Por onde o local foi aberto: o atalho fixado não mexe na árvore geográfica. */ via?: "arvore" | "fixados"; todos?: boolean; aba: Aba; abertos: string[]; visao: "lista" | "grade" };
const memoria = new Map<string, Estado>();
const paisLidos = new Map<string, Map<string, string>>();

/** Local superior de cada local, lido dos vínculos que o servidor autoriza. Até a primeira leitura não há árvore provisória. */
export function usePais(cid: string | undefined, locais: LinhaCompendio[]) {
  const api = useCodexApi(), ids = JSON.stringify(locais.map(l => l.id).sort()), chave = `${cid}:${ids}`;
  const [pais, setPais] = useState<{ chave: string; mapa: Map<string, string> }>();
  const [revisao, revisar] = useState(0);
  useEffect(() => {
    const atualizar = () => revisar(n => n + 1);
    window.addEventListener(EVENTO_CODEX, atualizar);
    return () => window.removeEventListener(EVENTO_CODEX, atualizar);
  }, []);
  useEffect(() => {
    if (!api || !cid) return;
    const registros = JSON.parse(ids) as string[], visiveis = new Set(registros), mapa = new Map<string, string>();
    let vivo = true;
    void (async () => {
      for (let i = 0; vivo && i < registros.length; i += 8) await Promise.all(registros.slice(i, i + 8).map(async id => {
        const links = await api.links(cid, id).catch(() => [] as CodexLink[]);
        const acima = [...new Set(links.filter(l => l.outgoing && l.kind === "located" && l.category === "location" && visiveis.has(l.targetId)).map(l => l.targetId))];
        if (acima.length === 1) mapa.set(id, acima[0]);
      }));
      // vínculos antigos em ciclo não podem esconder um registro
      for (const id of registros) {
        const vistos = new Set<string>();
        for (let atual: string | undefined = id; atual && mapa.has(atual); atual = mapa.get(atual)) {
          if (vistos.has(atual)) { mapa.delete(atual); break; }
          vistos.add(atual);
        }
      }
      if (vivo) { paisLidos.set(chave, mapa); setPais({ chave, mapa }); }
    })();
    return () => { vivo = false; };
  }, [api, cid, ids, revisao, chave]);
  return pais?.chave === chave ? pais.mapa : paisLidos.get(chave);
}

export function LocaisExplorador({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  const { active } = useCampaigns(), previa = useModoJogador().ativa, data = useLinhasCampanha(), cid = active?.campaign.id;
  const mestre = active?.role === "mestre" && !previa;
  const pedido = useContext(PedidoDeRegistro), pedida = pedido?.explorador === "locais" ? pedido.spec.ref : "";
  const chave = `${cid}:${active?.role}:${previa}${pedida ? `:${pedida}` : ""}`;
  // a página de um local abre nele, mesmo que antes outro tenha sido escolhido ali
  useState(() => { const antes = pedida ? memoria.get(chave) : undefined; if (antes) memoria.set(chave, { ...antes, sel: pedida, todos: false }); });
  const [guardado, setGuardado] = useState<{ chave: string; e: Estado }>();
  const e = guardado?.chave === chave ? guardado.e : memoria.get(chave) ?? { sel: pedida, aba: "sobre" as Aba, abertos: [], visao: "lista" as const };
  const mudar = (p: Partial<Estado>) => { const n = { ...e, ...p }; memoria.set(chave, n); setGuardado({ chave, e: n }); };
  const [busca, setBusca] = useState(""), [criando, setCriando] = useState(false);
  const origem = useContext(OrigemAbaContext), reverPedida = useRef(() => {}); reverPedida.current = () => selecionar(pedida);
  useEffect(() => {
    const rever = (ev: Event) => { const d = (ev as CustomEvent<DetalheRever>).detail; if (pedida && d.origem === origem && d.ref === pedida) reverPedida.current(); };
    window.addEventListener(EVENTO_REVER_REGISTRO, rever); return () => window.removeEventListener(EVENTO_REVER_REGISTRO, rever);
  }, [origem, pedida]);
  const locais = useMemo(() => data.rows.filter(r => r.category === "location").sort((a, b) => a.title.localeCompare(b.title, "pt-BR")), [data.rows]);
  const pais = usePais(cid, locais), fx = useFixados("locais"), secoes = useSecoesAbertas("locais"), acoesDeFixar = useAcoesDeFixar();
  const porId = new Map(locais.map(l => [l.id, l]));
  const filhos = new Map<string, LinhaCompendio[]>();
  for (const l of locais) { const p = pais?.get(l.id) ?? ""; filhos.set(p, [...filhos.get(p) ?? [], l]); }
  const atual = porId.get(e.sel);
  const caminho: LinhaCompendio[] = [];
  for (let id = atual?.id; id && porId.has(id) && caminho.length < 20; id = pais?.get(id)) caminho.unshift(porId.get(id)!);
  // aberto por um atalho fixado, o local não abre os ancestrais na árvore geográfica
  const porFixado = e.via === "fixados";
  const abertos = new Set([...e.abertos, ...(porFixado ? [] : caminho.slice(0, -1).map(l => l.id))]);
  const nav = useAbrirEmAba();
  // a aba leva o nome do local aberto, ou "Locais" na lista completa
  useEffect(() => { if (!origem || previa) return; definirTituloDaAba(origem, atual?.title ?? "Locais"); return () => definirTituloDaAba(origem, null); }, [origem, previa, atual?.title]);
  // escolher um local (ou "Todos os locais") é navegar: entra no histórico da aba, e o Voltar volta ao local/lista de antes, dentro dos Locais
  const chaveDe = (alvo: string) => `${cid}:${active?.role}:${previa}${alvo ? `:${alvo}` : ""}`;
  const irPara = (id: string, p: Partial<Estado>) => {
    const n = { ...e, sel: id, aba: "sobre" as Aba, abertos: [...abertos], ...p };
    if (previa || id === e.sel) { mudar(n); return; }
    memoria.set(chaveDe(id), n); onOpenContent(id ? registroSpec(id) : { kind: "categoria", ref: "locais", title: "Locais" });
  };
  const selecionar = (id: string, via: "arvore" | "fixados" = "arvore") => irPara(id, { via, todos: false });
  const alternar = (id: string) => {
    if (!abertos.has(id)) { mudar({ abertos: [...abertos, id] }); return; }
    // recolher um ancestral da seleção leva a seleção até ele, senão o nível reabriria sozinho
    mudar({ abertos: [...abertos].filter(x => x !== id), ...(!porFixado && caminho.slice(0, -1).some(l => l.id === id) ? { sel: id, aba: "sobre" as Aba } : {}) });
  };

  /** Uma linha da árvore. Na seção Fixados o local é um atalho: a expansão é só dela e a seleção não toca na árvore geográfica. */
  const linha = (l: LinhaCompendio, nivel: number, plana = false, via: "arvore" | "fixados" = "arvore", prefixo = "", ordem?: { i: number; n: number }): JSX.Element => {
    const abaixo = plana ? [] : filhos.get(l.id) ?? [], chave = `fx:${prefixo}${l.id}`, fixo = via === "fixados";
    const aberto = fixo ? secoes.aberta(chave) : abertos.has(l.id), aqui = atual?.id === l.id && (fixo ? porFixado : !porFixado);
    const Icone = iconeDoLocal(l.entry?.fields?.type);
    return <li key={l.id} role="treeitem" aria-expanded={abaixo.length ? aberto : undefined} aria-selected={aqui}
      draggable={!!ordem} onDragStart={ordem ? (ev => { ev.dataTransfer.setData("text/plain", l.id); ev.dataTransfer.effectAllowed = "move"; }) : undefined} onDragOver={ordem ? (ev => ev.preventDefault()) : undefined}
      onDrop={ordem ? (ev => { ev.preventDefault(); ev.stopPropagation(); const de = ev.dataTransfer.getData("text/plain"); if (de) fx.reordenar(de, l.id); }) : undefined}>
      <div className={`arvore-linha${aqui ? " selecionada" : ""}`} style={{ paddingInlineStart: nivel * 14 }}>
        {abaixo.length ? <button type="button" className="arvore-seta" aria-label={`${aberto ? "Recolher" : "Expandir"} ${l.title}${fixo ? " nos fixados" : ""}`} onClick={() => fixo ? secoes.alternar(chave) : alternar(l.id)}>
          {aberto ? <ChevronDown size={14} aria-hidden="true"/> : <ChevronRight size={14} aria-hidden="true"/>}</button> : <span className="arvore-seta"/>}
        <button type="button" className="arvore-nome" aria-label={ordem ? `Fixado: ${l.title}` : undefined} onClick={ev => { if (!nav.aoClicar(ev, l.spec)) selecionar(l.id, via); }}
          onAuxClick={ev => nav.aoBotaoDoMeio(ev, l.spec)} onContextMenu={ev => nav.aoClicarDireito(ev, l.spec)}><Icone size={14} className="arvore-icone" aria-hidden="true"/><span>{l.title}</span>{!fixo && fx.ehFixo(l.id) && <Pin size={11} className="arvore-fixado" aria-label="Fixado"/>}</button>
        {ordem && ordem.n > 1 && <span className="fixado-ordem">
          <button type="button" aria-label={`Mover ${l.title} para cima`} disabled={ordem.i === 0} onClick={() => fx.mover(l.id, -1)}><ArrowUp size={12} aria-hidden="true"/></button>
          <button type="button" aria-label={`Mover ${l.title} para baixo`} disabled={ordem.i === ordem.n - 1} onClick={() => fx.mover(l.id, 1)}><ArrowDown size={12} aria-hidden="true"/></button></span>}
        <MenuDeAcoes rotulo={`Mais ações: ${l.title}`} acoes={acoesDeFixar(l.entry)}/>
      </div>
      {abaixo.length > 0 && aberto && <ul role="group">{abaixo.map(f => linha(f, nivel + 1, false, via, `${prefixo}${l.id}>`))}</ul>}
    </li>;
  };
  const alvo = normalizar(busca.trim()), fixos = fx.ordenar(locais), fixadosAbertos = secoes.aberta("fixados", true);
  const lateral = <>
    <button type="button" className={`arvore-todos${atual ? "" : " selecionada"}`} aria-current={atual ? undefined : "true"} onClick={() => irPara("", { todos: true })}><List size={14} aria-hidden="true"/> Todos os locais</button>
    {fixos.length > 0 && <section aria-label="Locais fixados" className="locais-fixados lat-secao">
      <ul className="lista-pastas"><li className="pasta"><div className="pasta-linha"><button type="button" className="pasta-seta" aria-label={`${fixadosAbertos ? "Recolher" : "Expandir"} Fixados`} aria-expanded={fixadosAbertos} onClick={() => secoes.alternar("fixados", true)}><ChevronRight size={14} aria-hidden="true" className={fixadosAbertos ? "aberta" : undefined}/></button>
        <button type="button" className="pasta-nome" onClick={() => secoes.alternar("fixados", true)}><Pin size={14} aria-hidden="true"/><span>Fixados</span><small className="pasta-qtd" aria-label={`${fixos.length} fixados`}>{fixos.length}</small></button></div></li></ul>
      {fixadosAbertos && <ul role="tree" aria-label="Atalhos fixados" className="arvore arvore-fixados">{fixos.map((l, i) => linha(l, 0, false, "fixados", "", { i, n: fixos.length }))}</ul>}
    </section>}
    {data.error && <Aviso erro t={data.error} onRetry={data.refresh}/>}
    {!data.loading && !data.error && locais.length === 0 && <p className="muted explorador-vazio-texto">Nenhum local cadastrado{mestre ? ". Use + para criar o primeiro." : " ainda."}</p>}
    <section className="lat-secao" aria-label="Hierarquia geográfica"><h2 className="explorador-grupo">Hierarquia geográfica</h2>
    {data.loading || (!pais && locais.length > 0) ? <p role="status" className="muted">Carregando locais…</p>
      : <ul role="tree" aria-label="Árvore de locais" className="arvore">{(alvo ? locais.filter(l => normalizar(l.title).includes(alvo)) : filhos.get("") ?? []).map(l => linha(l, 0, !!alvo))}</ul>}</section>
  </>;

  return <Explorador semIndiceNoCelular id="locais" testid="locais" titulo="Locais" busca={busca} onBusca={setBusca} rotuloBusca="Pesquisar qualquer local"
    aberto={!!atual || !!e.todos} onFechar={() => selecionar("")} lateral={lateral}
    criar={mestre ? <button type="button" className="icon" aria-label="Criar local" title="Criar local" disabled={!!data.error || data.loading} onClick={() => setCriando(true)}><Plus size={16} aria-hidden="true"/></button> : undefined}>
    {!atual ? <ListaCampanha category="locais" embutido abrirLocal={selecionar} complemento={ehCelular() ? id => { const acima = porId.get(pais?.get(id) ?? ""); return acima && `Em ${acima.title}`; } : undefined} onBack={() => {}} onOpenContent={onOpenContent}/>
      : <ConteudoDoLocal key={atual.id} local={atual} caminho={caminho} filhos={filhos.get(atual.id) ?? []} linhas={data.rows} visao={e.visao}
          onVisao={visao => mudar({ visao })} onSelecionar={selecionar} aba={e.aba} onAba={aba => mudar({ aba })} onOpenContent={onOpenContent} mestre={mestre}/>}
    {criando && <EditorConhecimento category="location" entry={null} onDone={id => { setCriando(false); data.refresh(); if (id) onOpenContent(registroSpec(id)); }}/>}
  </Explorador>;
}

/** A abertura por vínculo/aba usa a mesma ficha do explorador, inclusive no celular. */
export function LocalRegistroPagina({local,linhas,onOpenContent,mestre}:{local:LinhaCompendio;linhas:LinhaCompendio[];onOpenContent:(s:TabSpec)=>void;mestre:boolean}){
 const [aba,onAba]=useState<Aba>('sobre'),[visao,onVisao]=useState<'lista'|'grade'>('lista');
 return <ConteudoDoLocal local={local} caminho={[local]} filhos={[]} linhas={linhas} visao={visao} onVisao={onVisao} onSelecionar={id=>onOpenContent(id?registroSpec(id):{kind:'categoria',ref:'locais',title:'Locais'})} aba={aba} onAba={onAba} onOpenContent={onOpenContent} mestre={mestre}/>;
}
function ConteudoDoLocal({ local, caminho, filhos, linhas, onSelecionar, onOpenContent, mestre, aba, onAba }: {
  local: LinhaCompendio; caminho: LinhaCompendio[]; filhos: LinhaCompendio[]; linhas: LinhaCompendio[]; visao: "lista" | "grade";
  onVisao: (v: "lista" | "grade") => void; onSelecionar: (id: string) => void; aba: Aba; onAba: (a: Aba) => void; onOpenContent: (s: TabSpec) => void; mestre: boolean;
}) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const { janelas } = useAcoesDoRegistro(onOpenContent), acoesDeFixar = useAcoesDeFixar();
  const [links, setLinks] = useState<CodexLink[]>();
  const [editando, setEditando] = useState(false), refrescar = () => window.dispatchEvent(new Event(EVENTO_CODEX));
  const [criandoFilho, setCriandoFilho] = useState(false), [vinculando, setVinculando] = useState(false), [escolhido, setEscolhido] = useState(""), [erroFilho, setErroFilho] = useState("");
  /** O novo local fica dentro deste: o vínculo é o mesmo "Local superior" do cadastro. */
  const ligarAoPai = async (filho: string) => { if (!api || !cid) return false; try { await api.link(cid, filho, local.id, { kind: "located", label: "Local superior", inverse: "Contém" }); avisarConhecimento(); return true; } catch (e) { setErroFilho(e instanceof Error ? e.message : "Não foi possível vincular."); return false; } };
  const elegiveis = linhas.filter(r => r.category === "location" && r.id !== local.id && !caminho.some(c => c.id === r.id) && !filhos.some(c => c.id === r.id));
  useEffect(() => {
    let vivo = true;
    const ler = () => { if (api && cid) void api.links(cid, local.id).then(l => { if (vivo) setLinks(l); }, () => { if (vivo) setLinks([]); }); };
    ler(); window.addEventListener(EVENTO_CODEX, ler);
    return () => { vivo = false; window.removeEventListener(EVENTO_CODEX, ler); };
  }, [api, cid, local.id]);
  const cap = capacidadesDoLocal(local.entry?.fields?.type);
  // Sobre | Inventário: a aba do inventário só existe para o mestre, em locais com inventário ou comércio, e abre direto
  const temInventario = mestre && (cap.inventario || cap.comercio), abaAtual = temInventario && aba === "inventario" ? "inventario" : "sobre";
  const hero = !!local.entry?.imagePath, varB = typeof location !== "undefined" && /[?&]hero=b/.test(location.search);
  return <div className={"content cd-page local-conteudo" + (hero ? " com-hero" : "")}>
    <nav aria-label="Caminho dos locais" className="cd-niveis-caminho">
      <button type="button" className="btn-link" onClick={() => onSelecionar("")}>Locais</button>
      {caminho.map((l, i) => <span key={l.id}><ChevronRight size={13} aria-hidden="true"/>
        <button type="button" className="btn-link" aria-current={i === caminho.length - 1 ? "location" : undefined} onClick={() => onSelecionar(l.id)}>{l.title}</button></span>)}
    </nav>
    {/* a mesma identidade das fichas de personagem, NPC, criatura e recipiente */}
    {/* foto panorâmica em banner largo (21:9, altura limitada); sem imagem não há banner, só o título */}
    <div className={hero ? "local-topo" + (varB ? " var-b" : "") : undefined}>
    <div className={hero ? "local-hero" : undefined}>
    {hero && local.entry && <BannerDoLocal entry={local.entry}/>}
    <div className="ficha ficha-jogo local-ficha"><section className="ficha-cabecalho" aria-label="Resumo do local">
      <CabecalhoFicha nome={local.title} linhas={local.entry?.fields?.type ? <p className="ficha-linha-origem">{local.entry.fields.type}</p> : null}
        retrato={null}
        acoes={<>{mestre && local.entry && <><BotaoDeVisibilidade entry={local.entry}/><button type="button" className="ficha-botao" onClick={() => setEditando(true)}><Pencil size={13} aria-hidden="true"/> Editar</button></>}
          <MenuDeAcoes rotulo="Mais ações do local" acoes={[...(mestre ? [{ rotulo: "Criar local dentro deste", icone: Plus, acao: () => setCriandoFilho(true) }, { rotulo: "Vincular local existente", icone: MapPin, acao: () => setVinculando(true) }] : []), ...acoesDeFixar(local.entry)]}/></>}/>
    </section></div>
    </div>
    {hero && <ResumoDoLocal comNome={varB} local={local} pai={caminho.length > 1 ? caminho[caminho.length - 2] : undefined} links={links} fixado={acoesDeFixar(local.entry).some(a => /^Desafixar/i.test(a.rotulo))}/>}
    </div>
    {temInventario && <nav className="ficha-subnav abas-padrao" aria-label={`Páginas de ${local.title}`}>
      {([["sobre", "Sobre"], ["inventario", "Inventário"]] as const).map(([id, rotulo]) => <button key={id} type="button" aria-current={abaAtual === id ? "true" : undefined} className={abaAtual === id ? "active" : ""} onClick={() => onAba(id)}>{rotulo}</button>)}
    </nav>}
    {abaAtual === "sobre" && <CartaEmbutidaContext.Provider value={null}><div className="ficha-embutida"><RegistroCompendioPagina key={local.id} id={local.id} onOpenContent={onOpenContent}/></div></CartaEmbutidaContext.Provider>}
    {abaAtual === "inventario" && <ComercioEInventarioDoLocal key={local.id} registro={local.id} nome={local.title} tipo={local.entry?.fields?.type}/>}
    {editando && local.entry && <EditorConhecimento category="location" entry={local.entry} onDone={() => { setEditando(false); refrescar(); }}/>}
    {erroFilho && <Aviso erro t={erroFilho}/>}
    {criandoFilho && <EditorConhecimento category="location" entry={null} onDone={id => { setCriandoFilho(false); if (id) void ligarAoPai(id); }}/>}
    {vinculando && <Modal titulo={`Vincular local a ${local.title}`} onFechar={() => setVinculando(false)} acoes={<button type="button" className="btn-primary" disabled={!escolhido} onClick={() => void ligarAoPai(escolhido).then(ok => { if (ok) { setVinculando(false); setEscolhido(""); } })}>Vincular</button>}>
      <label>Local existente<select value={escolhido} onChange={e => setEscolhido(e.target.value)}><option value="">Escolher…</option>{elegiveis.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <p className="muted">O local escolhido passa a ficar dentro de {local.title}.</p></Modal>}
    {!links && <p role="status" className="muted">Carregando vínculos…</p>}
    {janelas}
  </div>;
}

/** Foto do local no topo: proporção da capa, nunca maior que 1200 px nem que o tamanho real da imagem (sem ampliar e borrar). */
function BannerDoLocal({ entry }: { entry: import("./conhecimento").Conhecimento }) {
  const [real, setReal] = useState<number>();
  return <div className="local-banner" style={{ width: real ?? 960 }}
    onLoadCapture={e => { const w = (e.target as HTMLImageElement).naturalWidth; if (w) setReal(Math.min(Math.max(w, 320), 1200)); }}>
    <ImagemRegistro entry={entry} tamanho={960} ampliar/>
  </div>;
}

/** Em tela larga, o espaço que sobra ao lado da foto vira um resumo do local (só no PC, nunca no painel lateral nem no celular). */
function ResumoDoLocal({ local, pai, links, fixado, comNome }: { comNome?: boolean; local: LinhaCompendio; pai?: LinhaCompendio; links?: CodexLink[]; fixado: boolean }) {
  const { grupos } = useGruposDeNpcs();
  const pessoas = new Set([...grupos.filter(g => g.record === local.id).flatMap(g => g.members), ...(links ?? []).filter(l => l.category === "npc" || l.category === "character").map(l => l.targetId)]).size;
  const locais = new Set((links ?? []).filter(l => l.kind === "located" && !l.outgoing && l.category === "location").map(l => l.targetId)).size;
  const itens: [string, string][] = [["Dentro de", pai?.title ?? ""], ["Personagens", pessoas ? String(pessoas) : ""], ["Locais", locais ? String(locais) : ""], ["Fixado", fixado ? "Sim" : ""]];
  const visiveis = itens.filter(([, v]) => v);
  if (!visiveis.length && !comNome) return null;
  return <aside className="local-resumo" aria-label="Resumo do local">{comNome ? <><h2 className="local-resumo-nome">{local.title}</h2>{local.entry?.fields?.type && <p className="local-resumo-tipo">{local.entry.fields.type}</p>}</> : <h2>Resumo</h2>}
    <dl>{visiveis.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></aside>;
}
