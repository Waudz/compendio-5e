import { avisarAtencao } from "../ui/aviso";
import { carregarNarrativa, type Narrativa } from "../catalogue/sistemas/dnd5e-2014/narrativas";
import { ehConhecimento, secoesDaCriatura, TOPICOS } from "./conhecimentoDaCriatura";
import { SecaoDeExibicao } from './SecaoDeExibicao';
import { esquecerRetratoDaFicha } from "../npc/retrato";
import { caminhoDaMiniatura, LADO_MAXIMO_MINIATURA_NA_TELA } from "../imagem/reduzir";
import { useFichas } from "../RegistrosContext";
import { nivelDe, niveisDe, presetDe, rotuloDoNivel, type Nivel } from "./niveis";
import { CAMPOS_EM_TOPICOS, gruposDeChaves } from "./chaves";
import { JanelaDeConhecimento } from "./GerenciarConhecimento";
import { RodapeFormulario } from "../ui/RodapeFormulario";
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { capacidadesDoLocal } from "./campos";
import { ComerciosPorOferta, useOfertasDoRegistro } from "../npc/ComerciosPorOferta";
import { ComboboxRegistro } from "../ui/ComboboxRegistro";
import { SeletorRetrato } from "../ui/SeletorRetrato";
import { Eye, Flag, Image as ImageIcon, MapPin, UserRound } from "lucide-react";
import {VITALIDADES,avisarVida,useBancoDeNpcs,type EstadoVitalidade} from "../npc/estado";
import {novaOperacao} from "../vitais/vitais";
import { Modal } from "../ui/Modal";
import { EditorEnquadramento } from "../imagem/EditorEnquadramento";
import { ENQUADRAMENTO_PADRAO, juntar, type Enquadramento } from "../imagem/enquadramento";
import { CAMPOS, type Campo } from "./campos";
import { nomeAparentePadrao, useBancoDeItens } from "./dadosDaCampanha";
import { itemComImagem, SeletorDeCapa, useCapaPadrao } from "./imagensDaCampanha";
import { imagemDoMonstro } from "../ficha/imagensCatalogo";
import { secoesDoItem } from "./ficha";
import { itemSchema, type SrdItem } from "../catalogue/item-schema";
import { avisarRegistros } from "../registrosStore";
import { ehFisico, ehObjetoMagico, ehPapel, idDeObjeto, normalizarTipo, papeisDoTipo, rotuloDoPapel, tipoDaDescoberta, TIPOS_DOCUMENTO, TIPO_PADRAO, ehDocumento, rotuloDoTipo, type Papel } from "./tiposDescoberta";
import { useUnsavedGuard } from "../unsaved";
import { avisarGrupos, useGruposDeNpcs } from "./gruposDeNpcs";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { InterruptorDeVisibilidade, Marca } from "../ui/Visibilidade";
import { OrigemAbaContext } from "../abrirEmAba";
import { ScrollText, ExternalLink, Maximize2 } from "lucide-react";
import { VisualizadorImagem } from "../imagem/VisualizadorImagem";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { paraBlocos, deBlocos } from "../registros";
import { RetratoQuadrado } from "../RetratoCombate";
import { carregarDefinicao, secoesDaDefinicao, useDefinicao, useDefinicoes } from "./definicoes";
import { registroSpec } from "./navegacao";
import { CampoRico, semReferencias, useCitaveis } from "./referencias";
import { EditorLazy } from "../EditorLazy";
import { temConteudo } from "../ConteudoLeve";
import type { BlocoTexto } from "../inicio";
import { useIdentidades, useLinhasCampanha } from "./consulta";
import { useVinculos, ListaVinculos, NovoVinculoBotao } from "./Vinculos";
import { ESTABELECIMENTOS, podeConterLocal, RELACOES, VAGAS, opcoesDeRelacao, montarRelacao, PERSONALIZADA, COM_CARGO, type Vaga } from "./relacoes";
import { OpcoesDeRelacao } from "./OpcoesDeRelacao";
import type { TabSpec } from "../workspace";
import {
  validarImagemConhecimento,
  useConhecimento,
  useCodexApi,
  useBancoDeIdentidade,
  useBancoDoCompendio,
  avisarConhecimento,
  type Conhecimento,
  type CodexApi,
  type CodexCategoria,
  type EdicaoConhecimento,
  type EdicaoVinculos,
  type ExtraDeDescoberta,
  type CodexLink,
  type VisibilidadeDoGrupo,
} from "./conhecimento";

/** Imagens dos registros já baixadas nesta sessão: o nome do arquivo é o hash do conteúdo, então o endereço nunca fica velho.
 *  Sem isto, cada tela que mostra a mesma foto (Início, Locais, lista, página) baixava o arquivo inteiro de novo. */
const enderecosDeImagens = new Map<string, Promise<string>>();
const semMiniatura = new Set<string>();
/** Também fica no aparelho entre sessões (Cache Storage): o nome é o hash/UUID do conteúdo, então nunca envelhece. Cada foto desce uma vez por aparelho. */
async function blobDaImagem(api: { image(path: string): Promise<Blob> }, path: string): Promise<Blob> {
  const cache = typeof caches === "undefined" ? null : await caches.open("compendio-imagens-v1").catch(() => null);
  const chave = new Request("https://imagens.local/" + path);
  const guardada = await cache?.match(chave).catch(() => undefined);
  if (guardada) return guardada.blob();
  const b = await api.image(path);
  void cache?.put(chave, new Response(b, { headers: { "content-type": b.type } })).catch(() => undefined);
  return b;
}
function enderecoDaImagem(api: { image(path: string): Promise<Blob> }, path: string): Promise<string> {
  let p = enderecosDeImagens.get(path);
  if (!p) { p = blobDaImagem(api, path).then(b => URL.createObjectURL(b)); p.catch(() => { if (enderecosDeImagens.get(path) === p) enderecosDeImagens.delete(path); }); enderecosDeImagens.set(path, p); }
  return p;
}
/** Cartões e listas (sem ampliar) pedem a miniatura; imagens antigas não têm e caem na grande, sem repetir o pedido. */
const ladoCurtoDaMiniatura = new Map<string, Promise<number>>();
function ladoCurto(url: string): Promise<number> {
  return new Promise(r => { const i = new Image(); i.onload = () => r(Math.min(i.naturalWidth, i.naturalHeight)); i.onerror = () => r(Infinity); i.src = url; });
}
/** `necessario`: lado, em pixels do aparelho, que o cartão mostra. Foto horizontal tem a miniatura com o lado curto menor que 400 px; quando o cartão (que
 *  corta em quadrado) a esticaria, ela fica mole: aí vale a versão grande. Miniatura que serve continua sendo usada (poupa dados). */
async function enderecoParaTela(api: { image(path: string): Promise<Blob> }, path: string, miniatura: boolean, necessario = 0): Promise<string> {
  const mini = caminhoDaMiniatura(path);
  if (miniatura && mini !== path && !semMiniatura.has(path)) {
    try {
      const url = await enderecoDaImagem(api, mini);
      if (necessario <= 0) return url;
      let curto = ladoCurtoDaMiniatura.get(mini);
      if (!curto) { curto = ladoCurto(url); ladoCurtoDaMiniatura.set(mini, curto); }
      if ((await curto) * 1.15 >= necessario) return url;
    } catch { semMiniatura.add(path); }
  }
  return enderecoDaImagem(api, path);
}
export function ImagemConhecida({ path, framing, tamanho=160, ampliar }: { path: string; framing?:Enquadramento; tamanho?:number; ampliar?: string }) {
  const api = useCodexApi();
  const [image, setImage] = useState<{ path: string; url: string }>();
  useEffect(() => {
    let alive = true;
    if (api) void enderecoParaTela(api, path, !ampliar && tamanho <= LADO_MAXIMO_MINIATURA_NA_TELA, Math.round(tamanho * 0.8 * Math.min(2, window.devicePixelRatio || 1))).then(url => { if (alive) setImage({ path, url }); }, () => {});
    return () => { alive = false; };
  }, [api, path, ampliar, tamanho]);
  return (
    <RetratoQuadrado
      src={image?.path === path ? juntar(image.url,framing??ENQUADRAMENTO_PADRAO) : null}
      tamanho={tamanho}
      ampliar={ampliar}
    />
  );
}

/** O mapa inteiro, sem corte nem texto por cima; toque para ampliar (zoom, arrastar e tela cheia). */
export function MapaGrande({ path, titulo }: { path: string; titulo: string }) {
  const api = useCodexApi();
  const [image, setImage] = useState<{ path: string; url: string }>();
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    let alive = true;
    if (api) void enderecoDaImagem(api, path).then(url => { if (alive) setImage({ path, url }); }, () => {});
    return () => { alive = false; };
  }, [api, path]);
  const url = image?.path === path ? image.url : null;
  if (!url) return <div className="cd-mapa-imagem cd-mapa-carregando" aria-busy="true"/>;
  return <>
    <button type="button" className="cd-mapa-imagem" aria-label={`Ampliar mapa ${titulo}`} onClick={() => setAberta(true)}>
      <img src={url} alt={`Mapa: ${titulo}`} decoding="async"/>
    </button>
    <button type="button" className="btn-secondary cd-mapa-ampliar" onClick={() => setAberta(true)}><Maximize2 size={16} aria-hidden/> Ampliar</button>
    {aberta && <VisualizadorImagem src={url} titulo={titulo} onFechar={() => setAberta(false)}/>}
  </>;
}

/** Conteúdo atual de um registro, para regravar sem perder nada. */
export const edicaoDe = (e: Conhecimento): EdicaoConhecimento => ({
  category: e.category, systemId: e.systemId, definitionId: e.definitionId, instanceId: e.instanceId, title: e.title,
  description: e.description ?? [], secret: e.secret, fields: e.fields ?? {}, sheet: e.sheet, framing: e.framing, imagePath: e.imagePath, registered: e.registered,
});

/** Página da campanha ligada a uma definição. Cria o registro SECRETO se preciso; não concede item nem revela nada. */
export async function garantirRegistro(api: CodexApi, campaignId: string, items: readonly Conhecimento[], category: "monster" | "item", definitionId: string, registered = true): Promise<string> {
  const entry = items.find((x) => x.category === category && x.systemId === "dnd5e-2014" && x.definitionId === definitionId);
  if (entry) {
    if (registered && entry.registered === false) await api.save(campaignId, entry.id, entry.version, { ...edicaoDe(entry), registered: true });
    return entry.id;
  }
  // Falha aqui interrompe: sem as definições da campanha, a página poderia nascer com o conteúdo original.
  const daMesa = (await api.definitions?.(campaignId)) ?? [];
  const definition = await carregarDefinicao(category, definitionId, daMesa);
  if (!definition) throw Error("Definição não encontrada nesta campanha.");
  return api.save(campaignId, null, 0, {
    category, systemId: "dnd5e-2014", definitionId, title: definition.nome.slice(0, 120), description: [], fields: {},
    sheet: secoesDaDefinicao(definition), registered,
  });
}

export function RegistrarDescoberta({ category, id, onOpenContent }: { category: "monster" | "item"; id: string; onOpenContent: (s: TabSpec) => void }) {
  const { active } = useCampaigns(),
    { api, items, error, loading, refresh } = useConhecimento();
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState("");
  if (active?.role !== "mestre") return null;
  const entry = items.find((x) => x.category === category && x.definitionId === id);
  const registered = !!entry && entry.registered !== false;
  const open = () => {
    if (!api || busy) return;
    if (registered) return onOpenContent(registroSpec(entry!.id, entry!.title));
    setBusy(true);
    setFailure("");
    garantirRegistro(api, active.campaign.id, items, category, id).then(
      (eid) => { setBusy(false); refresh(); onOpenContent(registroSpec(eid)); },
      (e) => { setBusy(false); setFailure(e instanceof Error ? e.message : "Não foi possível registrar."); },
    );
  };
  // itens não se registram mais como Descoberta: só se abre o registro que já existe
  if (category === "item" && !registered) return null;
  return (
    <div className="cd-registrar">
      <button type="button" className="btn-secondary" disabled={!!error || loading || busy} title={error} onClick={open}>
        {registered ? <ExternalLink size={15} aria-hidden="true" /> : <ScrollText size={15} aria-hidden="true" />}{" "}
        {registered ? "Abrir registro da campanha" : "Registrar na campanha"}
      </button>
      {failure && <Aviso erro t={failure} />}
    </div>
  );
}

/** Registro iniciado a partir de um item: do catálogo (cópia da campanha) ou de um exemplar que já está num inventário. */
export type InicialDeDescoberta = { title: string; tipo: string; modelo?: SrdItem; exemplar?: { holder: string; instance: string } };
const PAPEIS: readonly Papel[] = ['author', 'recipient', 'creator'];

/** Vínculo de um registro que ainda não foi salvo. */
const NOVO = "__novo__";
/** Ocupação e localização do NPC ficam numa linha própria do formulário. */
/** Campos do NPC que o mestre mostra ou esconde com o olho, direto na edição. */
const CHAVES_DO_OLHO = ["name", "knownName", "nickname", "race", "occupation", "birthplace", "residence", "history", "description", "image", "rumor", "vitalStatus"];
/** Locais e organizações: as mesmas chaves que a janela "Gerenciar conhecimento" libera campo a campo. */
const CHAVES_DE_LOCAL = ["name", "knownName", "nickname", "type", "region", "image", "description", "history", "rumor"];
const CHAVES_DE_ORGANIZACAO = ["name", "knownName", "nickname", "type", "headquarters", "image", "description", "history", "rumor"];
/** Criatura: os mesmos interruptores por campo; o nível e a ficha técnica seguem como estão. */
/** Textos do Sobre da criatura além da descrição: um editor por tópico, gravado na campanha (o catálogo não muda). */
const TEXTOS_DA_CRIATURA = TOPICOS.filter(t => t.texto && t.campo);
const CHAVES_DA_CRIATURA = ["name", "knownName", "nickname", "rumor", "description", "sheet:con-descricao", ...TEXTOS_DA_CRIATURA.map(t => "sheet:" + t.k)];
export function EditorConhecimento({
  entry,
  category,
  onDone,
  inicial,
  embutido = false,
  fotoInicial,
}: {
  /** Dentro do editor de criatura: o mesmo formulário, sem janela própria. */
  embutido?: boolean;
  inicial?: InicialDeDescoberta;
  /** Foto da galeria escolhida para este documento: já entra no formulário, e vale ao salvar. */
  fotoInicial?: File;
  entry: Conhecimento | null;
  category: CodexCategoria;
  onDone: (id?:string) => void;
}) {
  const { active } = useCampaigns(),
    api = useCodexApi(), fichas = useFichas();
  const carregada = useDefinicao(category, entry?.definitionId, entry?.systemId), semDefinicoes = useDefinicoes().indisponivel;
  const definition = semDefinicoes ? undefined : carregada;
  const [comercioNoCadastro, setComercioNoCadastro] = useState(false);
  const [registroParaComercio, setRegistroParaComercio] = useState("");
  // "salvar e escolher o que os jogadores veem": a janela de conhecimento abre depois de salvar, sem disputar a versão do registro
  const verDepois = useRef(false);
  // NPC: um olho por campo (o mesmo gesto da ficha do jogador). NPC novo nasce só com a função visível (o registro em si continua oculto);
  // no existente vale o estado atual. O que não é desta lista (níveis, imagem, nome, ficha…) segue na janela "Gerenciar conhecimento".
  // criatura: o formulário cuida de toda a visibilidade da aba Sobre, inclusive do nível (Desconhecido…Especializado) e de tudo o que ele liga
  const chavesDaCriatura = useMemo(() => category === "monster" && entry ? [...new Set([...CHAVES_DA_CRIATURA, ...gruposDeChaves(entry).flatMap(g => g.chaves.map(c => c.k))])] : CHAVES_DA_CRIATURA, [category, entry?.id, entry?.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const chavesDoOlho = category === "monster" ? chavesDaCriatura : category === "location" ? CHAVES_DE_LOCAL : category === "organization" ? CHAVES_DE_ORGANIZACAO : CHAVES_DO_OLHO;
  // criatura: todo tópico de conhecimento (sheet:…) é controlado aqui, mesmo os que só passam a existir ao salvar
  const donoDoOlho = (k: string) => chavesDoOlho.includes(k) || (category === "monster" && k.startsWith("sheet:"));
  const comOlhos = category === "npc" || category === "monster" || category === "location" || category === "organization", comAparece = comOlhos && category !== "monster";
  // um campo antigo já liberado (Habitat, Comportamento…) vale como o tópico correspondente
  const reveladasDe = (e: Conhecimento) => (e.revealed ?? []).map(k => category === "monster" ? CAMPOS_EM_TOPICOS.find(([campo, secao]) => campo === k && (e.sheet ?? []).some(s => "sheet:" + s.k === secao))?.[1] ?? k : k).filter(donoDoOlho);
  const [liberadas, setLiberadas] = useState<string[]>(entry ? reveladasDe(entry) : category === "npc" ? ["occupation"] : []);
  const liberadasIniciais = useRef(entry ? [...reveladasDe(entry)].sort().join() : "");
  const nivelInicial = useRef<Nivel>(entry ? nivelDe(entry) : "desconhecido");
  const [nivel, setNivel] = useState<Nivel>(nivelInicial.current);
  const criaturaOculta = category === "monster" && nivel === "desconhecido";
  // criatura: a descrição que o jogador vê é a mesma em dois lugares do registro; um olho só liga e desliga os dois
  const chavesDoOlhoDe = (k: string) => category === "monster" && k === "description" ? [k, "sheet:con-descricao"] : [k];
  const alternarOlho = (k: string) => setLiberadas(l => { const ks = chavesDoOlhoDe(k); return ks.some(x => l.includes(x)) ? l.filter(x => !ks.includes(x)) : [...l, ...ks.filter(x => !l.includes(x))]; });
  // NPC: "Aparece para os jogadores" (o registro conhecido ou oculto); ao ligar, o nome vem liberado e o resto se liga pelos olhos
  const apareceInicial = useRef(entry?.visible ?? false);
  const [aparece, setAparece] = useState(apareceInicial.current);
  const mudarAparece = (v: boolean) => { setAparece(v); if (v) setLiberadas(l => l.includes("name") ? l : [...l, "name"]); };
  const olho = (k: string, rotulo: string) => <Marca publico={!criaturaOculta && chavesDoOlhoDe(k).some(x => liberadas.includes(x))} campo={rotulo} onTrocar={() => alternarOlho(k)}/>;
  // NPC: vínculo principal (um só); quem o vê é decidido na visibilidade do próprio vínculo (vale para todos os membros)
  const gruposDeNpcs = useGruposDeNpcs(), [vinculoPrincipal, setVinculoPrincipal] = useState<string | null>(null);
  const vinculoAtual = (entry ? gruposDeNpcs.grupos.find(g => g.members.includes(entry.id))?.id : undefined) ?? "";
  const [registroParaSaber, setRegistroParaSaber] = useState("");
  const ofertasCadastro = useOfertasDoRegistro(registroParaComercio);
  const [comercioDisponivel, setComercioDisponivel] = useState(false);
  const campanha = active?.campaign.id, apiComercial = api?.comercioPorOfertas;
  useEffect(() => {
    if (!apiComercial || !campanha || entry || (category !== "npc" && category !== "location")) return;
    let atual = true;
    void apiComercial.listar(campanha, crypto.randomUUID()).then(lista => {
      if (atual) setComercioDisponivel(lista !== undefined);
    }, () => { if (atual) setComercioDisponivel(false); });
    return () => { atual = false; };
  }, [apiComercial, campanha, entry, category]);

  const [title, setTitle] = useState(entry?.title ?? inicial?.title.slice(0, 120) ?? ""),
    [text, setText] = useState(deBlocos(entry?.description ?? [])),
    [secret, setSecret] = useState(entry?.secret ?? "");
  const [blocos,setBlocos]=useState<BlocoTexto[]>(entry?.description ?? []),[editouBlocos,setEditouBlocos]=useState(false);
  // criatura sem texto do mestre: o formulário mostra o texto editorial que o jogador já vê; ao salvar vira texto do mestre
  const [textoBase, setTextoBase] = useState(deBlocos(entry?.description ?? []));
  const [editouTexto, setEditouTexto] = useState(false);
  // criatura: o texto editorial do catálogo (o que o Sobre já mostra) entra como ponto de partida dos editores
  const [narrativa, setNarrativa] = useState<Narrativa>();
  const definicaoDaCriatura = useDefinicao("monster", entry?.category === "monster" ? entry.definitionId : undefined);
  useEffect(() => {
    if (entry?.category !== "monster" || !entry.definitionId) return;
    let vivo = true;
    void carregarNarrativa(entry.definitionId).then(n => {
      if (!vivo) return;
      setNarrativa(n);
      if (n.descricao && !deBlocos(entry.description ?? []).trim() && !editouTexto) { setText(n.descricao); setTextoBase(n.descricao); }
    }, () => { if (vivo) setNarrativa({}); });
    return () => { vivo = false; };
  }, [entry?.id, entry?.category, entry?.definitionId]); // eslint-disable-line react-hooks/exhaustive-deps
  const criaturaEditavel = category === "monster" && !!entry;
  const sobrePronto = criaturaEditavel && (!entry.definitionId || narrativa !== undefined);
  // valor de partida de cada tópico: o que o Sobre mostra hoje (texto do mestre, senão o editorial)
  const baseSobre = useMemo<Record<string, string>>(() => {
    if (!criaturaEditavel) return {};
    const secoes = definicaoDaCriatura?.kind === "monster" ? secoesDaCriatura(definicaoDaCriatura.monstro, { narrativa: narrativa ?? {}, fields: entry.fields, atuais: entry.sheet }) : entry.sheet ?? [];
    return Object.fromEntries(TEXTOS_DA_CRIATURA.map(t => [t.campo!, entry.fields?.[t.campo!]?.trim() || secoes.find(x => x.k === t.k)?.v || ""]));
  }, [criaturaEditavel, definicaoDaCriatura, narrativa, entry?.fields, entry?.sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sobre, setSobre] = useState<Record<string, string>>({});
  const textosMudados = TEXTOS_DA_CRIATURA.filter(t => sobre[t.campo!] !== undefined && sobre[t.campo!]!.trim() !== (baseSobre[t.campo!] ?? "").trim());
  const citaveis=useCitaveis(entry?.id);
  const [estadoVital,setEstadoVital]=useState<EstadoVitalidade>(entry?.vitalStatus??"vivo");
  const bancoDeNpcs=useBancoDeNpcs();
  const mudouVital=!!entry&&category==="npc"&&estadoVital!==(entry.vitalStatus??"vivo");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const created = useRef<{ id: string; version: number }>();
  const [file, setFile] = useState<File | undefined>(() => entry?.fields?.type === "Mapa" ? undefined : fotoInicial),
    [removeImage, setRemoveImage] = useState(false);
  const [fields,setFields]=useState<Record<string,string>>(()=>{const f=entry?.fields??(inicial?{type:inicial.tipo}:{});/* NPC: "Nome conhecido" (antigo) vira o Nome público */return category==="npc"&&f.knownName?.trim()&&!f.publicName?.trim()?{...f,publicName:f.knownName}:f;});
  const [framing,setFraming]=useState<Enquadramento>(entry?.framing??ENQUADRAMENTO_PADRAO);
  const [crop,setCrop]=useState(false),[preview,setPreview]=useState<string>();
  useEffect(()=>{let alive=true,url:string|undefined;if(file){url=URL.createObjectURL(file);setPreview(url);}else if(entry?.imagePath&&api)void api.image(entry.imagePath).then(blob=>{url=URL.createObjectURL(blob);if(alive)setPreview(url);else URL.revokeObjectURL(url);},()=>{});return()=>{alive=false;if(url)URL.revokeObjectURL(url);};},[file,entry?.imagePath,api]);
  const origin = useContext(OrigemAbaContext);
  const dados = useLinhasCampanha(), vinculos = useVinculos(entry?.id ?? "", dados);
  // Naturalidade, residência, liderança e sede: texto livre ou um registro existente (o vínculo substitui o texto).
  const [ligacoes, setLigacoes] = useState<Record<string, string>>({});
  const vagas = (VAGAS[category] ?? []).filter((v) => CAMPOS[category]?.some((f) => f.id === v.campo && !f.long));
  const [referencias,setReferencias]=useState<NonNullable<EdicaoVinculos["referencias"]>>([]);
  const [removidos,setRemovidos]=useState<string[]>([]);
  const comCargos=useBancoDeIdentidade(),comRumor=useBancoDoCompendio();
  const [cargos,setCargos]=useState<Record<string,string>>({});
  // local e organização: o mestre decide, vínculo a vínculo, o que os jogadores veem (só os que já existem; os novos nascem com a escolha da criação)
  const [vinculoVisivel,setVinculoVisivel]=useState<Record<string,boolean>>({});
  const cargosMudados=Object.entries(cargos).filter(([lid,c])=>!removidos.includes(lid)&&c.trim()!==(vinculos.links.find(l=>l.id===lid)?.role??"")).map(([lid,role])=>({id:lid,role:role.trim()}));
  const [adicionados,setAdicionados]=useState<(EdicaoVinculos['adicionar'][number]&{linha:CodexLink})[]>([]);
  const linksDoRascunho=[...vinculos.links.filter(l=>!removidos.includes(l.id)),...adicionados.map(a=>a.linha)];
  const idDaPagina = entry?.id ?? NOVO;
  const [editandoVinculo,setEditandoVinculo]=useState<CodexLink>();
  const [tipoVinculo,setTipoVinculo]=useState('related:a');
  const [cargoVinculo,setCargoVinculo]=useState('');
  const [customVinculo,setCustomVinculo]=useState({ida:'',volta:''}),[lendoVinculo,setLendoVinculo]=useState(false),[gravada,setGravada]=useState<{id:string;ida:string;volta:string}>();
  const abrirVinculo=(l:CodexLink)=>{setEditandoVinculo(l);setTipoVinculo(l.kind==='custom'?'custom':l.kind+':'+(l.outgoing?'a':'b'));setCargoVinculo(cargos[l.id]??l.role??'');
    const rascunho=adicionados.find(a=>a.linha.id===l.id)?.relation,volta=rascunho?(l.outgoing?rascunho.inverse:rascunho.label):'';
    setCustomVinculo({ida:l.relation,volta});setGravada(undefined);
    // o servidor devolve só o lado desta página: o outro é lido no registro vinculado (mesmo vínculo)
    if(l.kind===PERSONALIZADA&&!rascunho&&dados.api&&active){
      setLendoVinculo(true);
      void dados.api.links(active.campaign.id,l.targetId).then(outros=>{const outro=outros.find(x=>x.id===l.id)?.relation??'';setCustomVinculo(c=>c.volta?c:{...c,volta:outro});setGravada({id:l.id,ida:l.relation,volta:outro});},
        ()=>setGravada(undefined)).finally(()=>setLendoVinculo(false));
    } else setLendoVinculo(false);
  };
  const opcoesVinculo=editandoVinculo?opcoesDeRelacao(category,editandoVinculo.category,{atual:fields.type,alvo:dados.rows.find(r=>r.id===editandoVinculo.targetId)?.entry?.fields?.type}):[];
  const salvarVinculo=()=>{const l=editandoVinculo;if(!l)return;
    const igual=tipoVinculo===PERSONALIZADA?l.kind===PERSONALIZADA&&gravada?.id===l.id&&customVinculo.ida.trim()===gravada.ida&&customVinculo.volta.trim()===gravada.volta:tipoVinculo===l.kind+':'+(l.outgoing?'a':'b');
    if(igual&& !l.id.startsWith('draft:')){setCargos(x=>({...x,[l.id]:cargoVinculo}));setEditandoVinculo(undefined);return;}
    const novo=montarRelacao(tipoVinculo,idDaPagina,l.targetId,customVinculo,{atual:category,alvo:l.category});if(!novo)return;
    const relation={kind:novo.kind,label:novo.label,inverse:novo.inverse,revealed:l.revealed===true,...(COM_CARGO.includes(novo.kind)&&cargoVinculo.trim()?{role:cargoVinculo.trim()}:{})};
    if(!l.id.startsWith('draft:'))setRemovidos(xs=>[...xs,l.id]);
    setAdicionados(xs=>[...xs.filter(a=>a.linha.id!==l.id),{source:novo.source,target:novo.target,relation,linha:{...l,id:'draft:'+crypto.randomUUID(),kind:novo.kind,relation:novo.source===idDaPagina?novo.label:novo.inverse,outgoing:novo.source===idDaPagina,role:relation.role}}]);
    setEditandoVinculo(undefined);
  };
  const [visGrupo, setVisGrupo] = useState<Record<string, VisibilidadeDoGrupo>>({});
  const grupoSelecionado = gruposDeNpcs.grupos.find(g => g.id === (vinculoPrincipal ?? vinculoAtual));
  const visibilidadeDoGrupo = grupoSelecionado ? visGrupo[grupoSelecionado.id] ?? grupoSelecionado.visibility : "mestre";
  const vinculosGuardados=vinculos.links.filter(l=>!removidos.includes(l.id));
  const vinculoLiberado=(l:CodexLink)=>vinculoVisivel[l.id]??!!l.revealed;
  const vinculosMudados=():Record<string,boolean>=>Object.fromEntries(vinculosGuardados.filter(l=>l.id in vinculoVisivel&&vinculoVisivel[l.id]!==!!l.revealed).map(l=>[l.id,vinculoVisivel[l.id]]));
  const vinculadosEm = (v: Vaga) => linksDoRascunho.filter((l) => l.kind === v.kind && l.outgoing === v.outgoing);
  const candidatos = (v: Vaga) => dados.rows.filter((r) => r.id !== entry?.id && r.category === "location"
    // naturalidade não aceita estabelecimentos; o local superior respeita a escala dos tipos
    && !(v.campo === "birthplace" && ESTABELECIMENTOS.includes(r.entry?.fields?.type ?? ""))
    && !(v.campo === "region" && !podeConterLocal(r.entry?.fields?.type, fields.type)));
  const removerVinculo = async (link: string, titulo: string) => {
    if (!(await confirmarApp(`Remover o vínculo com ${titulo} ao salvar? Os registros serão preservados.`, { titulo: 'Remover vínculo', acao: 'Remover', perigo: true }))) return;
    if(adicionados.some(a=>a.linha.id===link))setAdicionados(xs=>xs.filter(a=>a.linha.id!==link));
    else setRemovidos(xs=>[...xs,link]);
  };
  /** Criação rápida de NPC: só o nome (e o retrato); "Mais campos" abre o formulário completo, o mesmo. */
  const [rapido, setRapido] = useState(category === "npc" && !entry);
  const bancoDeItens = useBancoDeItens(), novaForma = category === "discovery" && bancoDeItens && !!api?.salvarDescoberta;
  const capaPadrao = useCapaPadrao(), identidades = useIdentidades();
  // '', outro tipo, 'item' (imagem do item de origem) ou 'nenhuma'
  /* sem imagem própria, a criatura mostra a do catálogo: não é preciso enviá-la de novo */
  const herdado = category === "monster" && entry?.definitionId ? imagemDoMonstro(entry.definitionId) : undefined;
  const doItem = entry?.coverItem ?? itemComImagem(inicial?.modelo?.id);
  const [capaEscolhida, setCapaEscolhida] = useState(entry?.coverType ?? (doItem && (entry?.coverItem || !entry) ? "item" : ""));
  const capaInicial = useRef(capaEscolhida).current;
  const [arquivoDaCapa, setArquivoDaCapa] = useState<File | undefined>(() => entry?.fields?.type === "Mapa" ? fotoInicial : undefined), [semCapaPropria, setSemCapaPropria] = useState(false);
  // autoria escolhida nesta edição: id, `null` (desfeita) ou ausente (inalterada)
  const [pessoas, setPessoas] = useState<Partial<Record<Papel, string | null>>>({});
  const [destino, setDestino] = useState(""), [semNome, setSemNome] = useState(true), [aparente, setAparente] = useState(""), [operacao] = useState(() => crypto.randomUUID());
  const ehDescoberta = category === "discovery" || category === "item";
  const tipo = ehDescoberta ? normalizarTipo(fields.type) ?? (entry ? tipoDaDescoberta(entry) : undefined) ?? TIPO_PADRAO : "";
  const ehMapa = tipo === "Mapa";
  // documentos usam o editor de blocos e não têm níveis de conhecimento
  const documento = category === "discovery" && ehDocumento(tipo);
  const escolha = capaEscolhida === "item" ? { coverItem: doItem } : { coverType: capaEscolhida || undefined };
  const capaResolvida = ehDescoberta ? capaPadrao.resolver({ tipo, ...escolha }) : null;
  const capa = capaResolvida && !("arquivo" in capaResolvida) ? "item" in capaResolvida ? capaResolvida.item : capaResolvida.padrao : null;
  const mudouRegistro =
    title !== (entry?.title ?? "") ||
      (documento ? editouBlocos : text !== textoBase) ||
      secret !== (entry?.secret ?? "") ||
      !!file ||
      cargosMudados.length>0 || removeImage || capaEscolhida!==capaInicial || !!arquivoDaCapa || semCapaPropria || Object.keys(pessoas).length>0 || !!destino || removidos.length>0 || adicionados.length>0 || Object.values(ligacoes).some(Boolean) || textosMudados.length>0 || (category==="monster"&&(nivel!==nivelInicial.current||[...liberadas].sort().join()!==liberadasIniciais.current)) || JSON.stringify(fields)!==JSON.stringify(entry?.fields??{}) || JSON.stringify(framing)!==JSON.stringify(entry?.framing??ENQUADRAMENTO_PADRAO);
  // depois de salvar, o formulário dá lugar à janela de conhecimento ou de comércio: nada dele fica pendente
  const releaseGuard=useUnsavedGuard(origin ?? "secao:compendio", !registroParaSaber && !registroParaComercio && (mudouVital || mudouRegistro));
  // os textos editados viram as seções que o jogador recebe (vazio: volta ao texto do catálogo na próxima atualização)
  const descricaoMudou = category === "monster" && !!entry && text !== textoBase;
  // as seções de conhecimento da criatura (o que o jogador pode receber) seguem os textos do formulário; o que o mestre não editou vem do catálogo
  const sheetComTextos = (atual: Conhecimento["sheet"]): Conhecimento["sheet"] => {
    if (category !== "monster") return atual;
    const editados = Object.fromEntries(textosMudados.map(t => [t.campo!, sobre[t.campo!]!.trim()]));
    const f: Record<string, string> = { ...(entry?.fields ?? {}), ...editados };
    for (const k of Object.keys(editados)) if (!editados[k]) delete f[k];
    const atuais = (atual ?? []).filter(x => ehConhecimento(x.k) && !(descricaoMudou && x.k === "con-descricao") && !textosMudados.some(t => t.k === x.k));
    if (descricaoMudou && semReferencias(text).trim()) atuais.push({ k: "con-descricao", l: "Descrição", v: semReferencias(text).trim() });
    const con = definicaoDaCriatura?.kind === "monster" && narrativa
      ? secoesDaCriatura(definicaoDaCriatura.monstro, { narrativa, fields: f, atuais })
      : [...atuais, ...textosMudados.filter(t => sobre[t.campo!]!.trim()).map(t => ({ k: t.k, l: t.l, v: sobre[t.campo!]!.trim() }))];
    return [...(atual ?? []).filter(x => !ehConhecimento(x.k)), ...con];
  };
  const sheetNova = category === "monster" && entry ? sheetComTextos(entry.sheet) : undefined;
  const sheetMudou = !!sheetNova && JSON.stringify(sheetNova) !== JSON.stringify(entry!.sheet ?? []);
  // nível: ao escolher, os interruptores passam a mostrar o padrão dele (voltar ao nível salvo recupera o que estava)
  const padraoDoNivel = (n: Nivel) => {
    if (!entry || !sheetNova) return [] as string[];
    const sintetica: Conhecimento = { ...entry, description: paraBlocos(text.trim() ? text : "x"), fields: { ...entry.fields, ...fields }, sheet: [...sheetNova, ...TEXTOS_DA_CRIATURA.filter(t => !sheetNova.some(x => x.k === t.k)).map(t => ({ k: t.k, l: t.l, v: "x" })), ...(sheetNova.some(x => x.k === "con-descricao") ? [] : [{ k: "con-descricao", l: "Descrição", v: "x" }])] };
    return presetDe(n, sintetica).filter(donoDoOlho);
  };
  const escolherNivel = (n: Nivel) => { setNivel(n); if (!entry) return; setLiberadas(l => n === nivelInicial.current ? reveladasDe(entry) : n === "desconhecido" ? l : padraoDoNivel(n)); };
  const save = async () => {
    if (!api || !active || busy) return;
    if(mudouVital&&estadoVital==="morto"&&!(await confirmarApp(`Confirmar a morte de ${title}? Isso altera o estado vital, sem excluir a ficha.`,{titulo:"Confirmar morte",acao:"Confirmar morte",perigo:true})))return;
    setBusy(true);
    setError("");
    try {
      if (novaForma) { await salvarDescoberta(); return; }
      const alteraVinculos=mudouVital||cargosMudados.length>0||removidos.length>0||adicionados.length>0||Object.values(ligacoes).some(Boolean);
      const atomica=alteraVinculos&&!!api.salvarEdicao&&!!await api.edicaoAtomica?.();
      // Criação sem a 0023: o registro é salvo e os vínculos pendentes são criados em seguida (cancelar antes não cria nada).
      if(alteraVinculos&&!atomica&&entry){
        // Sem a 0023, o estado vital sozinho usa a operação que já existe (0022): uma gravação, sem salvamento parcial.
        if(mudouVital&&!mudouRegistro&&api.gravarVida){
          await api.gravarVida(active.campaign.id,entry!.id,{estado:estadoVital},novaOperacao());
          releaseGuard();avisarConhecimento();avisarVida();onDone(entry!.id);return;
        }
        throw Error(mudouVital&&!removidos.length&&!adicionados.length&&!Object.values(ligacoes).some(Boolean)
          ?'Sem a atualização 0023, salve o estado vital sozinho, sem outras alterações no registro. Nada foi gravado; seu rascunho continua aberto.'
          :'Salvar vínculos junto da edição requer a atualização 0023, ainda não aplicada. Nada foi gravado; seu rascunho continua aberto.');
      }
      if (file) validarImagemConhecimento(file);
      let id = entry?.id ?? created.current?.id ?? null;
      let version = entry?.version ?? created.current?.version ?? 0;
      const data: EdicaoConhecimento = {
        category,
        systemId: entry?.systemId ?? "dnd5e-2014",
        definitionId: entry?.definitionId,
        instanceId: entry?.instanceId,
        title,
        description: paraBlocos(text),
        secret,
        fields: Object.fromEntries(Object.entries(!entry && ehDescoberta ? { ...fields, type: tipo } : category === "npc" ? { ...fields, knownName: fields.publicName ?? "" } : { ...fields, ...Object.fromEntries(textosMudados.map(t => [t.campo!, sobre[t.campo!]!.trim()])) }).filter(([k, v]) => v.trim() && !ligacoes[k])),
        framing,
        sheet: definition ? secoesDaDefinicao(definition) : (sheetNova ?? entry?.sheet),
        registered: entry?.registered,
        imagePath: removeImage ? undefined : entry?.imagePath,
      };
      // Uploads são novos objetos imutáveis; nunca sobrescrevem a imagem anterior.
      let imagePath=data.imagePath;
      if(file){
        if(!id){id=await api.save(active.campaign.id,null,0,data);version=1;created.current={id,version};}
        imagePath=await api.upload(active.campaign.id,id,file);
      }
      const semId=(x:string|null)=>(x===NOVO?null:x);
      const novos:EdicaoVinculos['adicionar'] = adicionados.map(({source,target,relation})=>({source:semId(source),target:semId(target),relation}));
      for(const v of vagas){
        const alvo=ligacoes[v.campo],r=RELACOES.find(x=>x.kind===v.kind)!;
        if(alvo&&!linksDoRascunho.some(l=>l.targetId===alvo&&l.kind===v.kind))novos.push({source:v.outgoing?null:alvo,target:v.outgoing?alvo:null,relation:{kind:r.kind,label:r.a,inverse:r.b}});
      }
      if(alteraVinculos&&!atomica){
        id=await api.save(active.campaign.id,id,version,{...data,imagePath});
        const falhas:string[]=[];
        for(const op of novos){
          try{
            const resolver=async(x:string|null)=>x===null?id!:x.startsWith('catalog:')?await garantirRegistro(api,active.campaign.id,dados.items,'item',x.slice('catalog:'.length),false):x;
            await api.link(active.campaign.id,await resolver(op.source),await resolver(op.target),op.relation);
          }catch{falhas.push(op.relation.label);}
        }
        if(falhas.length)avisarAtencao(`O registro foi salvo, mas ${falhas.length} vínculo(s) não puderam ser criados (${falhas.join(', ')}). Adicione-os pela página do registro.`);
      } else id=atomica?await api.salvarEdicao!(active.campaign.id,id,version,{...data,imagePath},{remover:removidos,adicionar:novos,...(cargosMudados.length?{cargos:cargosMudados}:{}),referencias:referencias.filter(r=>novos.some(n=>n.source===r.token||n.target===r.token)),...(mudouVital?{estado:{anterior:entry!.vitalStatus??"vivo",valor:estadoVital}}:{})}):await api.save(active.campaign.id,id,version,{...data,imagePath});
      if (removeImage && id && category === "npc" && entry?.characterSheet && fichas) await esquecerRetratoDaFicha(fichas, id);
      if (comOlhos && id && (nivel !== nivelInicial.current || sheetMudou || [...liberadas].sort().join() !== liberadasIniciais.current || (comAparece && aparece !== apareceInicial.current) || Object.keys(vinculosMudados()).length > 0)) {
        const atual = (await api.list(active.campaign.id)).find(x => x.id === id);
        if (atual) {
          const chaves = (atual.revealed ?? []).filter(k => !donoDoOlho(k));
          await api.reveal(active.campaign.id, id, atual.version, { visible: category === "monster" ? nivel !== "desconhecido" : comAparece ? aparece : atual.visible, revealed: [...chaves, ...liberadas], category: atual.category, links: vinculosMudados(), ...(category === "monster" ? { level: nivel } : {}), ...(sheetMudou ? { sheet: sheetComTextos(atual.sheet) } : {}) });
        }
      }
      if (category === "npc" && api.salvarGrupoDeNpcs) {
        for (const g of gruposDeNpcs.grupos) if (visGrupo[g.id] && visGrupo[g.id] !== g.visibility) { await api.salvarGrupoDeNpcs(active.campaign.id, g.id, g.name, visGrupo[g.id]); avisarGrupos(); }
      }
      if (category === "npc" && id && vinculoPrincipal !== null && vinculoPrincipal !== vinculoAtual && api.integrantesDoGrupo) {
        const origem = gruposDeNpcs.grupos.find(g => g.id === vinculoAtual), destino = gruposDeNpcs.grupos.find(g => g.id === vinculoPrincipal);
        if (destino) await api.integrantesDoGrupo(active.campaign.id, destino.id, [...destino.members.filter(x => x !== id), id]);
        else if (origem) await api.integrantesDoGrupo(active.campaign.id, origem.id, origem.members.filter(x => x !== id));
        avisarGrupos();
      }
      releaseGuard();
      avisarConhecimento();avisarVida();
      if (comercioNoCadastro && id && (category === "npc" || capacidadesDoLocal(fields.type).comercio)) setRegistroParaComercio(id); else if (verDepois.current && id) setRegistroParaSaber(id); else onDone(id??undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };
  const salvarDescoberta = async () => {
    if (!api?.salvarDescoberta || !active) return;
    if (file) validarImagemConhecimento(file);
    const campos = Object.fromEntries(Object.entries({ ...fields, type: entry && !fields.type ? "" : tipo }).filter(([k, v]) => v.trim() && !(PAPEIS as readonly string[]).includes(k) || (ehPapel(k) && v.trim() && !pessoas[k])));
    const data: EdicaoConhecimento = {
      category, systemId: entry?.systemId ?? "dnd5e-2014", title, description: documento ? (temConteudo(blocos) ? blocos : []) : paraBlocos(text), secret, fields: campos, framing,
      sheet: entry?.sheet, registered: entry?.registered, imagePath: removeImage ? undefined : entry?.imagePath,
    };
    // o objeto nasce junto com o registro físico; um exemplar já existente é apenas marcado
    let objeto: ExtraDeDescoberta["object"];
    if (ehFisico(tipo) && !entry?.objectDefinitionId && !inicial?.exemplar) {
      const definitionId = idDeObjeto(tipo), magico = tipo === "Item mágico" || tipo === "Artefato", modelo = inicial?.modelo;
      const { alias: _alias, ...base } = modelo ?? { categoria: magico ? "magico" : "equipamento", raridade: tipo === "Artefato" ? "artifact" : magico ? "uncommon" : "mundano" } as SrdItem;
      // um documento ou objeto comum entra no inventário pelo que é fisicamente: o título só aparece conforme o conhecimento
      const generico = modelo?.nome ?? (tipo === "Diário encontrado" ? "Diário" : tipo === "Objeto relevante" ? "Objeto" : tipo);
      const dados = itemSchema.parse({ ...base, id: definitionId, en: magico ? modelo?.en ?? title.trim() : modelo?.en ?? generico, nome: magico ? title.trim() : generico });
      objeto = { definitionId, ...(modelo ? { baseId: modelo.id } : {}), definition: dados, sheet: secoesDoItem(dados) };
    }
    if (arquivoDaCapa) validarImagemConhecimento(arquivoDaCapa);
    const extra: ExtraDeDescoberta = { coverType: capaEscolhida && capaEscolhida !== "item" ? capaEscolhida : null, coverItem: capaEscolhida === "item" ? doItem ?? null : null,
      coverPath: ehMapa && !semCapaPropria ? entry?.coverPath ?? null : null, ...(Object.keys(pessoas).length ? { people: pessoas } : {}), ...(objeto ? { object: objeto } : {}) };
    const final: ExtraDeDescoberta = { ...extra,
      ...(inicial?.exemplar ? { attach: inicial.exemplar } : {}),
      ...(destino && ehFisico(tipo) ? { give: { character: destino, operation: operacao, ...(semNome && ehObjetoMagico(tipo) ? { mask: { nome: aparente.trim() || nomeAparentePadrao(title) } } : {}) } } : {}) };
    let id = entry?.id ?? created.current?.id ?? null, version = entry?.version ?? created.current?.version ?? 0, imagePath = data.imagePath;
    if (file || (ehMapa && arquivoDaCapa)) {
      if (!id) { id = await api.salvarDescoberta(active.campaign.id, null, 0, data, extra); version = 1; created.current = { id, version }; }
      if (file) imagePath = await api.upload(active.campaign.id, id, file);
      if (ehMapa && arquivoDaCapa) final.coverPath = await api.upload(active.campaign.id, id, arquivoDaCapa);
    }
    id = await api.salvarDescoberta(active.campaign.id, id, version, { ...data, imagePath }, final);
    // vínculos antigos continuam preservados; só saem os que o mestre removeu aqui
    for (const link of removidos) await api.unlink(active.campaign.id, link);
    releaseGuard(); avisarConhecimento(); avisarRegistros(); if (comercioNoCadastro && id && (category === "npc" || capacidadesDoLocal(fields.type).comercio)) setRegistroParaComercio(id); else if (verDepois.current && id) setRegistroParaSaber(id); else onDone(id);
  };
  const campoDeAutoria = (papel: Papel) => {
    const opcoes = dados.rows.filter((r) => r.id !== entry?.id && (r.category === "npc" || r.category === "character")).map((r) => ({ id: r.id, title: r.title }));
    const atual = vinculos.links.find((l) => l.kind === papel && l.outgoing), novo = pessoas[papel];
    const escolhido = novo ? opcoes.find((o) => o.id === novo) ?? null : novo === undefined && atual ? { id: atual.targetId, title: atual.title } : null;
    const soltar = () => setPessoas((x) => { const y = { ...x }; if (atual) y[papel] = null; else delete y[papel]; return y; });
    return <div key={papel} className="vinculo-campo">
      <ComboboxRegistro rotulo={rotuloDoPapel(papel, tipo)} icone={UserRound} texto={fields[papel] ?? ""} escolhido={escolhido} opcoes={opcoes} maximo={200} grupo="Personagens cadastrados"
        onEscolher={(o) => { setPessoas((x) => { const y = { ...x }; if (o.id === atual?.targetId) delete y[papel]; else y[papel] = o.id; return y; }); setFields((x) => ({ ...x, [papel]: "" })); }}
        onTexto={(t) => { if (escolhido) soltar(); setFields((x) => ({ ...x, [papel]: t })); }}/>
    </div>;
  };
  const campoBase = (f: Campo) => {
    const value = fields[f.id] ?? "", set = (v: string) => setFields((x) => ({ ...x, [f.id]: v }));
    // o tipo sempre tem um valor válido e decide se há posse; um valor antigo é mostrado com o nome atual sem ser regravado
    if (f.id === "type" && ehDescoberta) { const rotulo = documento ? "Tipo de documento" : f.label; return <label key={f.id}>{rotulo}
      <select aria-label={rotulo} value={documento ? (TIPOS_DOCUMENTO.includes(tipo) ? tipo : "Documento") : tipo} onChange={(e) => set(e.target.value)}>
        {TIPOS_DOCUMENTO.map((o) => <option key={o} value={o}>{rotuloDoTipo(o)}</option>)}
        {/* registros de outros tipos, criados antes, continuam editáveis sem perder nada */}
        {entry && !ehDocumento(tipo) && <optgroup label="Registro anterior"><option value={tipo}>{tipo}</option></optgroup>}
      </select></label>; }
    if (f.long) return <CampoRico key={f.id} label={f.label} value={value} maxLength={4000} onChange={set} citaveis={citaveis} />;
    const vaga = vagas.find((v) => v.campo === f.id);
    if (vaga) {
      const atuais = vinculadosEm(vaga), atual = atuais[0];
      const opcoes = candidatos(vaga).map((r) => ({ id: r.id, title: r.title, detalhe: r.entry?.fields?.type }));
      const novoId = ligacoes[f.id], novoRegistro = novoId ? opcoes.find((o) => o.id === novoId) : undefined;
      const escolhido = novoRegistro ? { id: novoRegistro.id, title: novoRegistro.title } : atual ? { id: atual.targetId, title: atual.title } : null;
      // trocar, escrever ou apagar só altera o rascunho: o vínculo anterior sai quando o formulário for salvo
      const soltar = () => { if (!atual) return; if (adicionados.some((a) => a.linha.id === atual.id)) setAdicionados((xs) => xs.filter((a) => a.linha.id !== atual.id)); else setRemovidos((xs) => [...xs, atual.id]); };
      return (
        <div key={f.id} className="vinculo-campo">
          <ComboboxRegistro rotulo={f.label} placeholder={f.id === "birthplace" ? "Desconhecida" : undefined} texto={value} escolhido={escolhido} opcoes={opcoes} maximo={4000} grupo="Locais cadastrados"
            onEscolher={(o) => {
              if (o.id === escolhido?.id) return;
              soltar(); set("");
              const original = vinculos.links.find((l) => removidos.includes(l.id) && l.targetId === o.id && l.kind === vaga.kind && l.outgoing === vaga.outgoing);
              if (original) { setRemovidos((xs) => xs.filter((x) => x !== original.id)); setLigacoes((x) => ({ ...x, [f.id]: "" })); }
              else setLigacoes((x) => ({ ...x, [f.id]: o.id }));
            }}
            onTexto={(t) => { if (escolhido) { soltar(); setLigacoes((x) => ({ ...x, [f.id]: "" })); } set(t); }}/>
          {atuais.slice(novoRegistro ? 0 : 1).map((l) => <small key={l.id} className="muted">Também vinculado: {l.title}{" "}
            <button type="button" className="btn-link" disabled={busy} aria-label={`Remover vínculo com ${l.title}`} onClick={() => removerVinculo(l.id, l.title)}>remover</button></small>)}
        </div>
      );
    }
    const rotulo = (
      <label key={f.id}>
        {f.label}
        {f.opcoes ? (
          <select value={value} onChange={(e) => set(e.target.value)}>
            <option value="">Não definido</option>
            {[...new Set([...f.opcoes, ...(value ? [value] : [])])].map((o) => <option key={o}>{o}</option>)}
          </select>
        ) : (
          <input aria-label={f.label} value={value} maxLength={4000} onChange={(e) => set(e.target.value)} />
        )}
        {f.ajuda && (category !== "npc" || f.id === "publicName") && <small className="muted">{f.ajuda}</small>}
      </label>
    );
    return rotulo;
  };
  // NPC: o olho ao lado de cada campo que o mestre pode mostrar aos jogadores (inclusive os de vínculo e os textos longos)
  const campo = (f: Campo) => comOlhos && chavesDoOlho.includes(f.id) ? <div key={f.id} className="campo-visivel">{campoBase(f)}{olho(f.id, f.label)}</div> : campoBase(f);
  const [relacionadosAbertos, setRelacionadosAbertos] = useState(false);
  const relacionadosVisiveis = linksDoRascunho.filter((l) => !vagas.some((v) => v.kind === l.kind && v.outgoing === l.outgoing) && !(novaForma && l.outgoing && ehPapel(l.kind))).length;
  const temRelacionados = relacionadosVisiveis > 0;
  const campos = (CAMPOS[category] ?? []).filter((f) => !f.legado && !(f.autoria && novaForma) && (!f.sePreenchido || !!entry?.fields?.[f.id] || (documento && f.id === 'context')) && (!f.banco0026 || comRumor || !!entry?.fields?.[f.id]))
    // no documento, este campo descreve o objeto em si; o texto escrito nele é o Conteúdo
    .map((f) => documento && f.id === 'context' ? { ...f, label: 'Descrição', ajuda: 'Como o documento é: aparência, estado, onde estava. Não é o texto dele.' } : f);
  const remover = async () => {
    if (!entry || !api || !active || !(await confirmarApp("Remover este registro do Compêndio?", { titulo: "Remover registro", acao: "Remover", perigo: true }))) return;
    setBusy(true);
    void api.remove(active.campaign.id, entry.id, entry.version).then(
      () => onDone(),
      () => { setBusy(false); setError("Não foi possível remover. Recarregue para conferir a versão."); },
    );
  };
  if (registroParaComercio) return <Modal titulo={`Comércio de ${title}`} onFechar={() => onDone(registroParaComercio)}>
    <ComerciosPorOferta dados={ofertasCadastro}/>
    {ofertasCadastro.lista === undefined && !ofertasCadastro.erro && <p className="muted">Carregando as opções do comércio…</p>}
    <button type="button" className="btn-secondary" onClick={() => onDone(registroParaComercio)}>Concluir cadastro</button>
  </Modal>;
  const acoes = <RodapeFormulario ocupado={busy} podeSalvar={!!title.trim()} onSalvar={() => void save()} onCancelar={() => onDone()} onRemover={entry && !embutido ? remover : undefined}/>;
  const titulo = documento?(entry?"Editar documento":"Novo documento"):category==="npc"?(entry?"Editar NPC":"Novo NPC"):entry?"Editar registro":"Novo registro";
  const forma = <section className={"codex-editor cd-form"+(comAparece?" cd-form-npc":"")} aria-label={documento?"Editar documento":"Editar conhecimento"}>
    {!entry && (category === "npc" || (category === "location" && capacidadesDoLocal(fields.type).comercio)) && comercioDisponivel &&
      <label className="check"><input type="checkbox" checked={comercioNoCadastro} onChange={e => setComercioNoCadastro(e.target.checked)}/> Configurar comércio depois de salvar</label>}

      {comAparece && <div className="cd-aparece"><InterruptorDeVisibilidade publico={aparece} campo="" texto="Aparece para os jogadores" onTrocar={() => mudarAparece(!aparece)}/>
        <span className="cd-aparece-acoes">Campos: <button type="button" className="btn-link" onClick={() => setLiberadas([...chavesDoOlho])}>Mostrar tudo</button> · <button type="button" className="btn-link" onClick={() => setLiberadas([])}>Ocultar tudo</button></span></div>}
      {documento&&!entry&&<p className="muted">O documento nasce não liberado.</p>}
      <div className="cd-editor-topo">
      <div className="cd-editor-imagem">
        {comAparece&&<div className="cd-foto-visivel">{olho("image","Foto")}</div>}
        <SeletorRetrato rotulo={category==="organization"?"Símbolo":category==="npc"||category==="monster"?"Retrato":"Imagem"} icone={category==="location"?MapPin:category==="organization"?Flag:category==="npc"?UserRound:ImageIcon}
          rotuloDoArquivo="Escolher imagem privada (JPEG, PNG, WebP; até 5 MiB)" accept="image/jpeg,image/png,image/webp" desabilitado={busy}
          temImagem={!!preview&&!removeImage} mostrarPrevia
          imagem={preview&&!removeImage?<RetratoQuadrado src={juntar(preview,framing)} tamanho={160}/>:capa?<RetratoQuadrado src={capa} tamanho={160}/>:herdado?<RetratoQuadrado src={herdado} tipo="monstro" tamanho={160}/>:undefined}
          onArquivo={(f)=>{setFile(f);setRemoveImage(false);setFraming(ENQUADRAMENTO_PADRAO);}}
          onEnquadrar={preview&&!removeImage?()=>setCrop(true):undefined}
          onRemover={()=>{if(file){setFile(undefined);setFraming(entry?.framing??ENQUADRAMENTO_PADRAO);}else setRemoveImage(true);}}/>
        <small className="muted">{ehDescoberta && ehMapa ? "Esta é a imagem do mapa (privada). A capa vem das imagens padrão." : "JPEG, PNG ou WebP; até 5 MiB."}</small>
        {novaForma && <SeletorDeCapa tipo={tipo} escolhida={capaEscolhida} doItem={doItem}
          fotoPropria={!ehMapa && !!(file || (entry?.imagePath && !removeImage))} arquivo={(ehMapa ? arquivoDaCapa : file)?.name}
          onImagem={(f) => { if (ehMapa) { setArquivoDaCapa(f); setSemCapaPropria(false); } else { setFile(f); setRemoveImage(false); setFraming(ENQUADRAMENTO_PADRAO); } }}
          onEscolher={(t) => { setCapaEscolhida(t); setArquivoDaCapa(undefined); setSemCapaPropria(true); if (!ehMapa) { setFile(undefined); setRemoveImage(true); } }}/>}
        {novaForma && ehMapa && <div className="cd-capa-do-mapa">
          <label>Capa personalizada do mapa<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; setArquivoDaCapa(f); if (f) setSemCapaPropria(false); }}/></label>
          {entry?.coverPath && !semCapaPropria && !arquivoDaCapa && <p className="muted">Há uma capa personalizada. <button type="button" className="btn-link" onClick={() => setSemCapaPropria(true)}>Remover capa</button></p>}
        </div>}
      {crop&&preview&&<EditorEnquadramento titulo={category==="location"?"Enquadrar foto do local":"Enquadrar imagem"} src={preview} inicial={framing} proporcao={category==="location"?2:1} onCancelar={()=>setCrop(false)} onConfirmar={value=>{setFraming(value);setCrop(false);}}/>}
      </div>
      {category === "monster" && entry && <div className="cd-conhecimento-nivel conhecimento-janela">
        <div className="conhecimento-niveis" role="radiogroup" aria-label="Nível de conhecimento">{niveisDe("monster").map(n =>
          <label key={n}><input type="radio" name="nivel-conhecimento" checked={nivel === n} disabled={busy} onChange={() => escolherNivel(n)}/><span>{rotuloDoNivel(n, "monster")}</span></label>)}</div>
        {nivel !== "desconhecido" && <button type="button" className="btn-link" disabled={busy} onClick={() => setLiberadas(padraoDoNivel(nivel))}>Restaurar padrão do nível</button>}
      </div>}
      <div className="cd-editor-grade">
      {comOlhos ? <div className="campo-visivel"><label>
        Nome
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </label>{olho("name", "Nome")}</div> : <label>
        Nome
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </label>}
      <div className="cd-rapido-resto" hidden={rapido}>
      {category==="npc"?<>
        {["nickname","race","occupation","birthplace","residence","tier"].map(id=>campos.find(f=>f.id===id)).filter((f):f is Campo=>!!f).map(campo)}
        {campos.filter(f=>!f.long&&!["nickname","race","occupation","birthplace","residence","tier","publicName"].includes(f.id)).map(campo)}
        {entry&&bancoDeNpcs&&<div className="campo-visivel"><label>Estado<select value={estadoVital} onChange={e=>setEstadoVital(e.target.value as EstadoVitalidade)}>{VITALIDADES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>{olho("vitalStatus","Estado")}</div>}
        {campos.some(f=>f.id==="publicName")&&<SecaoDeExibicao titulo="Nome de exibição" emUso={!!fields.publicName?.trim()}>{campos.filter(f=>f.id==="publicName").map(campo)}</SecaoDeExibicao>}
      </>:campos.filter((f) => !f.long).map(campo)}
      </div>
      {category==="npc"&&!entry&&<button type="button" className="btn-link cd-rapido-alternar" aria-expanded={!rapido} onClick={() => setRapido(r => !r)}>{rapido ? "Mais campos" : "Menos campos"}</button>}
      {novaForma && papeisDoTipo(tipo).map(campoDeAutoria)}
      </div>
      </div>
      {category === "npc" && gruposDeNpcs.disponivel && <section className="cd-relations" aria-label="Vínculo principal">
          <div className="cd-vinculo-titulo"><h3>Vínculo principal</h3>{grupoSelecionado && <InterruptorDeVisibilidade publico={visibilidadeDoGrupo === "jogadores"} campo="o vínculo principal" onTrocar={() => setVisGrupo(x => ({ ...x, [grupoSelecionado.id]: visibilidadeDoGrupo === "jogadores" ? "mestre" : "jogadores" }))}/>}</div>
          <select aria-label="Vínculo principal" value={vinculoPrincipal ?? vinculoAtual} onChange={(e) => setVinculoPrincipal(e.target.value)}>
            <option value="">Sem vínculo</option>{gruposDeNpcs.grupos.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <small className="muted">Local ou organização a que pertence. O interruptor vale para todos os NPCs do vínculo.</small>
        </section>}
      {(category === "location" || category === "organization") && !novaForma && vinculosGuardados.length > 0 && <section className="cd-relations" aria-label="Visibilidade dos vínculos">
        <h3>Vínculos que os jogadores veem</h3>
        <ul className="cd-vinculos-visiveis">{vinculosGuardados.map(l => <li key={l.id}><span>{l.title}<small className="muted"> {[l.relation, l.role].filter(Boolean).join(" · ")}</small></span>
          <InterruptorDeVisibilidade publico={vinculoLiberado(l)} campo={`o vínculo com ${l.title}`} onTrocar={() => setVinculoVisivel(x => ({ ...x, [l.id]: !vinculoLiberado(l) }))}/></li>)}</ul>
      </section>}
      <div className="cd-rapido-resto" hidden={rapido}>
      {novaForma && ehFisico(tipo) && !entry && !inicial?.exemplar && <fieldset className="cd-entrega"><legend>Entrega (opcional)</legend>
        <label>Entregar a<select value={destino} onChange={(e) => setDestino(e.target.value)}><option value="">Entregar depois</option>{identidades.items.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
        {destino && ehObjetoMagico(tipo) && <label className="cd-check"><input type="checkbox" checked={semNome} onChange={(e) => setSemNome(e.target.checked)}/> Entregar como não identificado</label>}
        {destino && !ehObjetoMagico(tipo) && <p className="muted">Entra no inventário como objeto. Entregar a um personagem de jogador libera o documento.</p>}
        {destino && semNome && ehObjetoMagico(tipo) && <label>Nome aparente<input value={aparente} maxLength={120} placeholder={nomeAparentePadrao(title)} onChange={(e) => setAparente(e.target.value)}/></label>}
      </fieldset>}
      {documento && campos.filter((f) => f.id === "context").map(campo)}
      {documento ? <div className="campo-editor"><span className="campo-rotulo">Conteúdo</span>
        <EditorLazy inicial={blocos} rotulo="Conteúdo" citaveis={citaveis} onChange={(b) => { setBlocos(b); setEditouBlocos(true); }}/>
        </div> : <>
      {category === "monster" && entry && (sheetNova ?? []).filter(x => ["con-tipo", "con-tamanho", "con-tendencia"].includes(x.k)).map(x => <div key={x.k} className="campo-visivel"><div className="campo-leitura"><span className="campo-rotulo">{x.l}</span><span>{x.v}</span></div>{olho("sheet:" + x.k, x.l)}</div>)}
      {comOlhos ? <div className="campo-visivel"><CampoRico key={category === "monster" ? `descricao:${!!narrativa}` : undefined} label={novaForma ? "Conteúdo" : category === "monster" ? "Descrição" : "Descrição compartilhada"} value={text} maxLength={10000} onChange={(v) => { setEditouTexto(true); setText(v); }} citaveis={citaveis} />{olho("description", "Descrição")}</div>
        : <CampoRico label={novaForma ? "Conteúdo" : "Descrição compartilhada"} value={text} maxLength={10000} onChange={(v) => { setEditouTexto(true); setText(v); }} citaveis={citaveis} />}</>}
      {sobrePronto && TEXTOS_DA_CRIATURA.map(t => <div key={t.k + (definicaoDaCriatura ? "d" : "n")} className="campo-visivel"><CampoRico label={t.l} value={sobre[t.campo!] ?? baseSobre[t.campo!] ?? ""} maxLength={4000} onChange={v => setSobre(x => ({ ...x, [t.campo!]: v }))} citaveis={citaveis} />{olho("sheet:" + t.k, t.l)}</div>)}
      <div className="cd-editor-longos">{campos.filter((f) => f.long && !(documento && f.id === "context") && !(category === "npc" && f.id === "summary")).map(campo)}</div>
      {(!novaForma || linksDoRascunho.some((l) => !(l.outgoing && ehPapel(l.kind)))) && <section className="cd-relations" aria-label="Vínculos">
          {category === "npc" ? <button type="button" className="btn-link cd-relacionar-alguem" aria-expanded={relacionadosAbertos || temRelacionados} onClick={() => setRelacionadosAbertos(v => !v)}>{temRelacionados ? `Relacionados (${relacionadosVisiveis})` : relacionadosAbertos ? "Relacionados" : "+ Relacionar alguém"}</button> : <h3>Vínculos</h3>}
          {(category !== "npc" || relacionadosAbertos || temRelacionados) && <>
          
          {vinculos.error && <Aviso erro t={vinculos.error} />}
          {/* os que ocupam um campo próprio são removidos no próprio campo, acima; pessoas e locais de dentro vêm do vínculo principal do NPC e da hierarquia (nada é apagado) */}
          <ListaVinculos
            links={linksDoRascunho.map(l=>({...l,role:cargos[l.id]??l.role})).filter((l) => !(category !== "npc" && (l.category === "npc" || l.category === "character" || l.kind === "located")) && !vagas.some((v) => v.kind === l.kind && v.outgoing === l.outgoing) && !(novaForma && l.outgoing && ehPapel(l.kind)))}
            rows={dados.rows}
            onOpenContent={() => {}}
            semAbrir
            controles={{ busy, onEditar: abrirVinculo, onRemover: (l) => removerVinculo(l.id, l.title), ...(category === "npc" && entry ? { visivel: { de: vinculoLiberado, trocar: (l: CodexLink) => setVinculoVisivel(x => ({ ...x, [l.id]: !vinculoLiberado(l) })) } } : {}), ...(comCargos && entry ? { onCargo: (l: CodexLink, c: string) => setCargos((x) => ({ ...x, [l.id]: c })) } : {}) }}
          />
          {!novaForma && category !== "npc" && <small className="muted">Personagens e locais de dentro vêm do vínculo principal de cada NPC e da hierarquia do local; ficam guardados e aparecem na página.</small>}
          {editandoVinculo&&<div className="cd-vinculo-embutido cd-form" role="group" aria-label="Editar vínculo"><strong>{editandoVinculo.title}</strong><label>Tipo de relação<select value={tipoVinculo} onChange={e=>setTipoVinculo(e.target.value)}>{!opcoesVinculo.some(o=>o.valor===tipoVinculo)&&tipoVinculo!==PERSONALIZADA&&<option value={tipoVinculo}>{editandoVinculo.relation}</option>}<OpcoesDeRelacao opcoes={opcoesVinculo}/></select></label>{tipoVinculo===PERSONALIZADA&&<><label>Relação<input value={customVinculo.ida} onChange={e=>setCustomVinculo(c=>({...c,ida:e.target.value}))}/></label><label>Relação inversa<input value={customVinculo.volta} onChange={e=>setCustomVinculo(c=>({...c,volta:e.target.value}))}/></label></>}{comCargos&&COM_CARGO.includes(tipoVinculo.split(':')[0])&&<label>Cargo ou função<input maxLength={80} value={cargoVinculo} onChange={e=>setCargoVinculo(e.target.value)}/></label>}<div className="row"><button type="button" className="btn-primary" disabled={lendoVinculo} onClick={salvarVinculo}>Aplicar</button><button type="button" className="btn-secondary" onClick={()=>setEditandoVinculo(undefined)}>Cancelar</button></div></div>}
          {!novaForma && <NovoVinculoBotao id={idDaPagina} categoria={category} embutido vinculos={{...vinculos,links:linksDoRascunho}} onAdicionar={async(source,target,relation,chosen)=>{
            if(chosen.id.startsWith('catalog:')){
              const definitionId=chosen.id.slice('catalog:'.length);
              const definition=await carregarDefinicao('item',definitionId,await api?.definitions?.(active!.campaign.id));
              if(!definition)throw Error('Definição indisponível.');
              setReferencias(rs=>[...rs.filter(r=>r.token!==chosen.id),{token:chosen.id,data:{category:'item',systemId:'dnd5e-2014',definitionId,title:definition.nome,description:[],fields:{},sheet:secoesDaDefinicao(definition),registered:false}}]);
            }
            setAdicionados(xs=>[...xs,{source,target,relation,linha:{id:'draft:'+crypto.randomUUID(),targetId:chosen.id,title:chosen.title,category:(chosen.category==='catalog-item'?'item':chosen.category) as CodexLink['category'],kind:relation.kind,relation:source===idDaPagina?relation.label:relation.inverse,outgoing:source===idDaPagina,revealed:relation.revealed}}]);}} />}
      </>}
      </section>}
      {category === "npc" ? <details className="cd-so-mestre" open={!!secret.trim() || !!fields.summary?.trim()}><summary>Só mestre</summary>
        {campos.filter((f) => f.id === "summary").map((f) => ({ ...f, label: "Resumo curto" })).map(campo)}
        <CampoRico label="Notas do mestre" value={secret} maxLength={4000} onChange={setSecret} citaveis={citaveis} /></details>
      : <CampoRico label={documento ? "Anotações privadas do mestre" : "Notas do mestre"} value={secret} maxLength={4000} onChange={setSecret} citaveis={citaveis} />}
      {!documento && category !== "npc" && category !== "monster" && category !== "location" && category !== "organization" && <div className="cd-editor-saber"><strong>O que os jogadores veem</strong>
        <p className="muted">{entry ? `Hoje: ${rotuloDoNivel(nivelDe(entry), entry.category)}.` : "Um registro novo fica oculto dos jogadores até você liberar."} Escolha o nível e confira a prévia do jogador.</p>
        <button type="button" className="btn-secondary" disabled={busy || !title.trim()} onClick={() => { verDepois.current = true; void save().finally(() => { verDepois.current = false; }); }}><Eye size={14} aria-hidden="true"/> Escolher o que os jogadores veem (salva antes)</button></div>}
      </div>
      {documento && entry && <p className="muted">{entry.visible ? "Documento liberado: os jogadores veem." : "Documento não liberado: só você vê. Use Liberar documento na página dele."}</p>}
      {error && <Aviso erro t={error} />}
    </section>;
  if (registroParaSaber) return <JanelaDeConhecimento id={registroParaSaber} onFechar={() => onDone(registroParaSaber)}/>;
  if (embutido) return <>{forma}{acoes}</>;
  return <Modal titulo={titulo} onFechar={()=>onDone()} ocupado={busy} largura={940} acoes={acoes}>{forma}</Modal>;
}
