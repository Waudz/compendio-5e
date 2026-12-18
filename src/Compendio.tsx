import { CatalogoServicos } from './npc/ServicosComerciais';
import { TabelaDeLootDaCriatura } from "./TabelaDeLootDaCriatura";
import { raridadeVisivel } from "./itens/exemplar";
import { ImagemDoExemplar } from "./itens/ImagemDoExemplar";
import { Carregando } from "./ui/Carregando";
import { EditorDeCriatura, type SecaoDaCriatura } from "./compendio/EditorDeCriatura";
import { useAcoesDoRegistro } from "./compendio/acoesDoRegistro";
import { AcoesDoRegistroContext } from "./ficha/acoesDoRegistro";
import { avisarVida, tipoDeFicha } from "./npc/estado";
import { apresentarNome, alcunhaDoNpc, exibicaoDoNpc, nomeDoRegistro } from './rules/nome-exibicao';
import { AbaBestiario } from "./compendio/AbaBestiario";
import { PertencesNpc } from "./npc/PertencesNpc";
import { useNpcEmAbas } from "./npc/PaginaNpc";
import { FilePlus2 } from "lucide-react";
import { PersonagensPanel } from "./Personagens";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { FichaDoNpc } from "./npc/FichaDoNpc";
import {VoltarPaginaContext} from "./voltarPagina";
import { RetratoQuadrado } from "./RetratoCombate";
import { registrarTitulo } from "./registrosStore";
import { VoltarCompendio, RegistroCompendioPagina } from "./compendio/Paginas";
import { ehMagico, useVisibilidadeDeItens } from "./compendio/dadosDaCampanha";
import { ConhecimentoDoItem } from "./compendio/RegistrarComoDescoberta";
import { BotaoDeVisibilidade } from "./compendio/BotaoDeVisibilidade";
import { SeloDoRetrato } from "./compendio/SeloDoRetrato";
import { EyeOff, ExternalLink } from "lucide-react";
import { monstroSpec } from "./compendio/navegacao";
import { useFichasComNpcs } from "./npc/estado";
import { useFichas } from "./RegistrosContext";
import { useVitais } from "./vitais/loja";
import type { AcaoCriatura } from "./vitais/criatura";
import { iconeDeItem } from "./ui/iconesDeEntidade";
import { RegistrarDescoberta } from "./compendio/RegistrosCampanha";
import { Carta } from "./compendio/Carta";
import { FichaMonstro, type AbaExtra } from "./compendio/FichaMonstro";
import { imagemDoItem } from "./ficha/imagensCatalogo";
import type { ComponentProps, ReactNode } from "react";
import { VisaoRegistro, ImagemRegistro } from "./compendio/VisaoRegistro";
import { AcoesDefinicao, useAcoesDefinicao } from "./compendio/EditorDefinicao";
import { EntregarItem } from "./compendio/EntregarItem";
import { carregarDefinicao, useDefinicao, useDefinicoes, type Definicao } from "./compendio/definicoes";
import { PesquisaGlobal } from "./compendio/PesquisaGlobal";
import { ListaCampanha } from "./compendio/ListaCampanha";
import { useNotificacoes } from "./compendio/Notificacoes";
import { useAbrirEmAba, OrigemAbaContext } from "./abrirEmAba";
import { useConhecimento, type Conhecimento } from "./compendio/conhecimento";
import { useAuth } from "./AuthContext";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  Map as MapIcon,
  Flag,
  ScrollText,
  BookOpen,
  Sparkles,
  Backpack,
  Wand,
  ChevronRight,
  Swords,
  Skull,
  UserRound,
  Shield,
} from "lucide-react";
import "./compendio/compendio-categorias.css";
// Compêndio: ponto de entrada da seção (painel do catálogo) e da página de item (aba `item:<id>`, aberta pelo inventário do criador e pelos pacotes).
// O painel é o catálogo genérico de `src/compendio/` (itens, magias e monstros de D&D 5e 2014); a página de item reutiliza o mesmo detalhe.
import { Aviso } from "./Diario";
import { useCampaigns } from "./CampaignsContext";
import { useModoJogador } from "./modoJogador";
import { srdItem } from "./catalogue/srd-2014-items";
import { CompendioCatalogo } from "./compendio/CompendioCatalogo";
import { DetalheItem, itemSpec } from "./compendio/DetalheItem";
import type { TabSpec } from "./workspace";

export { itemSpec };

/** A campanha vem da lista validada de vínculos, nunca de um ID isolado em localStorage.
 * Este bloqueio de produto não substitui RLS dos dados privados da campanha. */
function useCatalogueCampaign(onOpenContent: (s: TabSpec) => void) {
  const { active, loading, error, refresh } = useCampaigns();
  if (active) return null;
  return (
    <div className="content">
      <h1>Compêndio</h1>
      {loading ? (
        <p role="status">Verificando sua campanha…</p>
      ) : error ? (
        <Aviso
          erro
          t="Não foi possível verificar sua campanha. Tente novamente para consultar o Compêndio."
          onRetry={() => void refresh()}
        />
      ) : (
        <>
          <p>Escolha ou entre em uma campanha para consultar o Compêndio.</p>
          <button type="button"
            className="btn-primary"
            onClick={() => onOpenContent({ kind: "secao", ref: "campanhas" })}
          >
            Escolher campanha
          </button>
        </>
      )}
    </div>
  );
}

export function CompendioPanel({
  onOpenContent,
}: {
  onOpenContent: (s: TabSpec) => void;
}) {
  const unavailable = useCatalogueCampaign(onOpenContent);
  const { active } = useCampaigns(),
    { user } = useAuth();
  return (
    unavailable ?? (
      <CompendioInicio
        key={`${user?.id}:${active?.campaign.id}`}
        onOpenContent={onOpenContent}
      />
    )
  );
}

export const grupos = {
  Campanha: [
    {
      id: "personagens",
      nome: "Personagens",
      descricao: "Aventureiros e NPCs",
      Icon: Users,
    },
    {
      id: "monstros",
      nome: "Bestiário",
      descricao: "Criaturas e monstros",
      Icon: Skull,
    },
    {
      id: "locais",
      nome: "Locais",
      descricao: "Cidades e regiões",
      Icon: MapIcon,
    },
    {
      id: "organizacoes",
      nome: "Organizações",
      descricao: "Facções e guildas",
      Icon: Flag,
    },
    {
      id: "descobertas",
      nome: "Documentos",
      descricao: "Mapas, documentos e artefatos",
      Icon: ScrollText,
    },
  ],
  Regras: [
    {id:"servicos",nome:"Serviços",descricao:"Hospedagem, refeições e consumo",Icon:BookOpen},
    {
      id: "racas",
      nome: "Raças",
      descricao: "Povos e características raciais",
      Icon: Users,
    },
    {
      id: "classes",
      nome: "Classes e subclasses",
      descricao: "Classes e progressão",
      Icon: Swords,
    },
    {
      id: "origens",
      nome: "Origens",
      descricao: "Antecedentes e proficiências",
      Icon: ScrollText,
    },
    {
      id: "talentos",
      nome: "Talentos e habilidades",
      descricao: "Características e capacidades",
      Icon: Sparkles,
    },
    {
      id: "magias",
      nome: "Magias",
      descricao: "Truques e círculos de magia",
      Icon: Wand,
    },
    {
      id: "itens",
      nome: "Itens",
      descricao: "Armas, armaduras e equipamentos",
      Icon: Backpack,
    },
    {
      id: "regras",
      nome: "Regras e condições",
      descricao: "Mecânicas e consultas rápidas",
      Icon: BookOpen,
    },
  ],
};
const sessoes = new WeakMap<
  object,
  Map<string, { grupo: keyof typeof grupos; query?:string }>
>();
function CompendioInicio({
  onOpenContent,
}: {
  onOpenContent: (s: TabSpec) => void;
}) {
  const { active } = useCampaigns(),
    { user, client } = useAuth();
  const navegacao = useMemo(() => {
    if (!client)
      return new Map<
        string,
        { grupo: keyof typeof grupos; query?:string }
      >();
    let n = sessoes.get(client);
    if (!n) {
      n = new Map();
      sessoes.set(client, n);
    }
    return n;
  }, [client]);
  const tabOrigin=useContext(OrigemAbaContext);
  const scope = `${user?.id}:${active?.campaign.id}:${tabOrigin}`;
  const inicial = navegacao.get(scope);
  const [grupo, setGrupo] = useState<keyof typeof grupos>(
    inicial?.grupo ?? "Campanha",
  );
  const links=useAbrirEmAba();
  const categoriaSpec=(id:string):TabSpec=>({kind:"categoria",ref:id,title:tituloCategoria(id)});
  const root=useRef<HTMLDivElement>(null);
  const [wide,setWide]=useState(false),[query,setQuery]=useState(inicial&&'query' in inicial?String(inicial.query??''):'');
  const notices=useNotificacoes();
  useEffect(()=>{const el=root.current;if(!el||typeof ResizeObserver==='undefined')return;const observer=new ResizeObserver(entries=>setWide((entries[0]?.contentRect.width??0)>=760));observer.observe(el);return()=>observer.disconnect();},[]);
  useEffect(()=>{navegacao.set(scope,{grupo,query});},[scope,grupo,query]);
  return <div className="content compendio-inicio cd-home" ref={root} data-wide={wide}>
   <h1>Compêndio</h1><PesquisaGlobal query={query} onQuery={setQuery} onOpenContent={onOpenContent}/>
   {!query.trim()&&<>{!wide&&<div className="ficha-subnav abas-padrao compendio-abas" role="group" aria-label="Áreas do Compêndio">{(['Campanha','Regras'] as const).map(g=><button key={g} type="button" className={grupo===g?'active':''} aria-pressed={grupo===g} onClick={()=>setGrupo(g)}>{g}</button>)}</div>}
   <div className="cd-home-groups">{(wide?['Campanha','Regras'] as const:[grupo]).map(g=><section key={g} aria-label={g}>{wide&&<h2>{g}</h2>}<div className="compendio-portais">{grupos[g].map(({id,nome,descricao,Icon})=><button type="button" key={id} className="compendio-portal" onClick={e=>{const s=categoriaSpec(id);if(!links.aoClicar(e,s))onOpenContent(s);}} onAuxClick={e=>links.aoBotaoDoMeio(e,categoriaSpec(id))} onContextMenu={e=>links.aoClicarDireito(e,categoriaSpec(id))}><span><strong>{nome}{id==='descobertas'&&notices.feed.discoveries>0&&<span className="cd-badge">{notices.feed.discoveries}<span className="sr-only"> {notices.feed.discoveries===1?'novidade':'novidades'}</span></span>}</strong>{' '}<small>{descricao}</small></span><Icon className="compendio-portal-arte" aria-hidden="true"/><ChevronRight size={18} aria-hidden="true"/></button>)}</div></section>)}</div></>}
  </div>;
}

/** Menu lateral "Regras": as consultas de regra em uma página (Itens e Magias já estão no menu). */
export const ehCategoriaDeRegra = (id: string) => id !== "itens" && id !== "magias" && grupos.Regras.some(c => c.id === id);
export function PaginaRegras({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  const unavailable = useCatalogueCampaign(onOpenContent);
  const links = useAbrirEmAba();
  if (unavailable) return unavailable;
  return <div className="content compendio-inicio cd-home">
    <h1>Regras</h1>
    <div className="compendio-portais">{grupos.Regras.filter(c => ehCategoriaDeRegra(c.id)).map(({ id, nome, descricao, Icon }) => {
      const spec: TabSpec = { kind: "categoria", ref: id, title: nome };
      return <button key={id} type="button" className="compendio-portal" onClick={e => { if (!links.aoClicar(e, spec)) onOpenContent(spec); }} onAuxClick={e => links.aoBotaoDoMeio(e, spec)} onContextMenu={e => links.aoClicarDireito(e, spec)}>
        <span><strong>{nome}</strong>{" "}<small>{descricao}</small></span><Icon className="compendio-portal-arte" aria-hidden="true"/><ChevronRight size={18} aria-hidden="true"/></button>;
    })}</div>
  </div>;
}
/** "Pesquisar" do menu: o campo de busca global, direto. */
export function PaginaPesquisa({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  const unavailable = useCatalogueCampaign(onOpenContent);
  const [query, setQuery] = useState(""), raiz = useRef<HTMLDivElement>(null);
  useEffect(() => { raiz.current?.querySelector("input")?.focus(); }, [!!unavailable]);
  return unavailable ?? <div className="content compendio-inicio cd-home" ref={raiz}><h1>Pesquisar</h1><PesquisaGlobal query={query} onQuery={setQuery} onOpenContent={onOpenContent}/>
    {!query.trim() && <button type="button" className="btn-link" onClick={() => onOpenContent({ kind: "secao", ref: "compendio" })}>Ver o Compêndio completo</button>}</div>;
}

/** Aba `item:<id>`: definição completa do item. Também é o destino de "Consultar no Compêndio" no inventário. */
export function ItemPagina({
  id,
  onOpenContent,
}: {
  id: string;
  onOpenContent: (s: TabSpec) => void;
}) {
  const unavailable = useCatalogueCampaign(onOpenContent);
  const { active } = useCampaigns(),
    { items, loading, error } = useConhecimento(),
    previa = useModoJogador().ativa;
  const definicoes = useDefinicoes(), visibilidade = useVisibilidadeDeItens();
  const definicao = useDefinicao("item", unavailable || id.startsWith("monstro:") ? undefined : id);
  useEffect(() => { if (definicao?.campanha) registrarTitulo(id, definicao.nome); }, [id, definicao?.nome]);
  if (unavailable) return unavailable;
  if (active?.role !== "mestre" || (previa && id.startsWith("monstro:"))) {
    if (id.startsWith("monstro:")) {
      const e = items.find(
        (x) =>
          x.category === "monster" &&
          x.definitionId === id.slice(8),
      );
      return (
        <div className="content">
          {e ? (
            <VisaoRegistro entry={e} mostrarPosse={false} links={[]} rows={[]} onOpenContent={onOpenContent} />
          ) : (
            <p>
              {loading
                ? "Verificando conhecimento…"
                : "Conteúdo não revelado nesta campanha."}
            </p>
          )}
        </div>
      );
    }
    if (!visibilidade.podeVer(id))
      return (
        <div className="content">
          <Aviso
            t={
              loading
                ? "Verificando conhecimento…"
                : (error ?? "Item não descoberto nesta campanha.")
            }
          />
        </div>
      );
  }
  if (id.startsWith("monstro:")) return <MonstroPagina id={id.slice(8)} onOpenContent={onOpenContent}/>;
  const efetiva = definicao?.kind === "item" ? definicao : undefined;
  const item = efetiva?.item ?? srdItem(id);
  if (!item && (definicoes.carregando || (id.startsWith("custom-") && definicoes.lista.some((d) => d.definitionId === id))))
    return <Carregando texto="Carregando item…"/>;
  if (!item)
    return (
      <div className="content">
        <h1>Item</h1>
        <Aviso
          erro
          t="Item não encontrado no catálogo desta revisão. O identificador pode ser antigo ou inválido."
        />
      </div>
    );
  return (
    <div className="content cd-page item-pagina" data-raridade={raridadeVisivel({ itemId: id })}><VoltarCompendio onOpenContent={onOpenContent}/>
      <Carta trilha="Item" nome={item.nome} linha={item.en} rotulo={`Detalhes de ${item.nome}`}
        imagem={imagemDoItem(id) ? <RetratoQuadrado src={imagemDoItem(id)} icone={iconeDeItem(item.nome, item.categoria)} tipo="avulso" tamanho={112} ampliar={item.nome}/> : <ImagemDoExemplar itemId={id} nome={item.nome}/>}
        acoes={active?.role === "mestre" && !previa ? <>{visibilidade.banco && visibilidade.mestre && ehMagico(item) && <ConhecimentoDoItem id={id} conhecido={visibilidade.conhecido(id)} onMudou={visibilidade.reler}/>}<RegistrarDescoberta category="item" id={id} onOpenContent={onOpenContent}/><EntregarItem definitionId={id} nome={item.nome}/>{efetiva && <AcoesDefinicao definicao={efetiva} onOpenContent={onOpenContent} noCabecalho/>}</> : undefined}>
        {efetiva?.campanha && <p className="muted">Personalizado nesta campanha.</p>}
        <DetalheItem item={item} descricao={efetiva?.descricao} personalizado={!!efetiva?.campanha} onOpenContent={onOpenContent} mostrarImagem={false}/>
      </Carta>
    </div>
  );
}

/** Ficha técnica de uma criatura: exclusiva do mestre. Os jogadores conhecem criaturas somente pela carta narrativa. */
export function MonstroPagina({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const {active}=useCampaigns(),knowledge=useConhecimento(),previa=useModoJogador().ativa;const master=active?.role==='mestre'&&!previa;
 const registro=knowledge.items.find(x=>x.systemId==='dnd5e-2014'&&x.category==='monster'&&x.definitionId===id&&x.registered!==false);
 // o cabeçalho usa o nome e a imagem que a campanha deu à criatura
 return <PaginaFichaTecnica definitionId={master?id:undefined} nome={registro?.title} retrato={registro?.imagePath?<ImagemRegistro entry={registro} tamanho={144} ampliar/>:undefined} memoria={`${active?.campaign.id}:${id}`} onOpenContent={onOpenContent}
  registro={registro} terceira={{id:'identidade',rotulo:'Sobre',conteudo:<AbaBestiario definitionId={id} registro={registro} onOpenContent={onOpenContent}/>}}/>;
}

/** PV do NPC com ficha de criatura: a mesma fonte e as mesmas regras da Iniciativa, guardados por NPC (nunca no Bestiário). */
function useVidaDoNpc(id:string|undefined){
 const fichas=useFichas(),{active}=useCampaigns(),comNpcs=useFichasComNpcs(fichas,!!id);
 const maximo=id?comNpcs.criaturas.get(id)?.pv:undefined;
 const vit=useVitais(maximo!==undefined?comNpcs.api:null,id&&maximo!==undefined?[id]:[],active?.campaign.id??null);
 const loja=vit.loja,vital=id?vit.ver(id):undefined;
 // mudar o PV máximo na ficha relê na hora
 useEffect(()=>{if(loja&&id&&maximo!==undefined)void loja.ler([id]);},[loja,id,maximo]);
 if(!id||!loja||!vital)return {};
 return {avisoDeVida:vit.erro,instancia:{pv:vital.pv,temp:vital.temp,condicoes:vital.condicoes,soVitais:true},
  onAgir:(a:AcaoCriatura)=>{if(maximo===undefined)return;
   if(a.tipo==='condicao')loja.enviar(id,a);
   else if(a.tipo==='dano'||a.tipo==='temporarios')loja.enviar(id,{tipo:a.tipo,valor:a.valor});
   else if(a.tipo==='cura'||a.tipo==='definir')loja.enviar(id,{tipo:a.tipo,valor:a.valor,maximo});}};
}

/** Ficha de combate de um NPC: o mesmo modelo de criatura, com a identidade narrativa do próprio NPC. */
export function NpcFichaPagina({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const {active}=useCampaigns(),knowledge=useConhecimento(),previa=useModoJogador().ativa;const master=active?.role==='mestre'&&!previa,emAbas=useNpcEmAbas();
 const npc=knowledge.items.find(x=>x.id===id&&x.category==='npc');
 const [fichando,setFichando]=useState<'editar'|'gerenciar'|null>(null);
 const vida=useVidaDoNpc(master&&npc?.combatDefinitionId&&!npc.characterSheet?id:undefined);
 if(!knowledge.loading&&npc&&(!npc.combatDefinitionId||(master&&!emAbas)))return <RegistroCompendioPagina id={id} onOpenContent={onOpenContent}/>;
 return <PaginaFichaTecnica {...vida} alcunha={npc?apresentarNome(npc.title,alcunhaDoNpc(npc.fields),exibicaoDoNpc(npc.fields)).alcunha:undefined} definitionId={master?npc?.combatDefinitionId:undefined} nome={npc?nomeDoRegistro(npc):undefined} retrato={npc?<ImagemRegistro entry={npc} tamanho={144} ampliar/>:undefined} carregando={knowledge.loading}
  memoria={`${active?.campaign.id}:npc:${id}`} onOpenContent={onOpenContent} semAcoes
  onEditarFicha={master&&npc?()=>setFichando('editar'):undefined} donoDaFicha={master&&npc&&tipoDeFicha(npc)==='criatura'?npc:undefined}
  inventario={master&&npc?<PertencesNpc key={npc.id} entry={npc} onOpenContent={onOpenContent}/>:undefined}
  menu={master&&npc?<MenuDeAcoes rotulo="Mais ações da ficha" acoes={[{rotulo:'Gerenciar ficha',icone:FilePlus2,acao:()=>setFichando('gerenciar')}]}/>:undefined}
  sobre={fichando&&npc?<FichaDoNpc entry={npc} iniciarEditando={fichando==='editar'} onFechar={()=>setFichando(null)} onOpenContent={onOpenContent}/>:undefined}
  terceira={{id:'identidade',rotulo:'Sobre',primeira:true,conteudo:<div className="ficha-embutida"><RegistroCompendioPagina id={id} onOpenContent={onOpenContent} semFicha/></div>}}/>;
}

function PaginaFichaTecnica({instancia,onAgir,avisoDeVida,alcunha,definitionId,nome,retrato,memoria,terceira,carregando=false,semAcoes=false,onOpenContent,onEditarFicha,menu,sobre,inventario,registro,donoDaFicha}:{/** PV do NPC em jogo (os mesmos da Iniciativa). */instancia?:ComponentProps<typeof FichaMonstro>['instancia'];onAgir?:ComponentProps<typeof FichaMonstro>['onAgir'];avisoDeVida?:string|null;/** NPC com ficha própria: edita identidade e ficha no mesmo editor do Bestiário. */donoDaFicha?:Conhecimento;registro?:Conhecimento;alcunha?:string|null;onEditarFicha?:()=>void;menu?:ReactNode;sobre?:ReactNode;inventario?:ReactNode;definitionId?:string;nome?:string;retrato?:ReactNode;memoria:string;terceira:AbaExtra;carregando?:boolean;semAcoes?:boolean;onOpenContent:(s:TabSpec)=>void}){
 const {active}=useCampaigns(),voltar=useContext(VoltarPaginaContext),definicoes=useDefinicoes(),previa=useModoJogador().ativa;
 const [data,setData]=useState<{id:string;definicao?:Definicao;error?:string}>();
 useEffect(()=>{let alive=true;if(definitionId&&!definicoes.carregando)void carregarDefinicao('monster',definitionId,definicoes.lista).then(definicao=>{if(alive){setData({id:definitionId,definicao});if(definicao&&!nome)registrarTitulo(definitionId,definicao.nome);}},()=>{if(alive)setData({id:definitionId,error:'Não foi possível carregar a criatura.'});});return()=>{alive=false;};},[definitionId,definicoes.lista,definicoes.carregando]);
 if(active&&(active.role!=='mestre'||previa))return <div className="content cd-page"><VoltarCompendio onOpenContent={onOpenContent}/><Aviso t="A ficha técnica é exclusiva do mestre. Consulte o que seu grupo conhece em Bestiário."/></div>;
 const atual=data&&data.id===definitionId?data:undefined,efetiva=atual?.definicao?.kind==='monster'?atual.definicao:undefined;
 if(!efetiva)return <div className="content cd-page">{voltar&&<VoltarCompendio onOpenContent={onOpenContent} label="Voltar"/>}{atual?<Aviso erro t={atual.error??'Criatura não encontrada.'}/>:<Carregando texto={carregando?'Carregando registro…':'Carregando criatura…'}/>}</div>;
 const ficha={instancia,onAgir,voltar:avisoDeVida?<p role="alert" className="notice err">{avisoDeVida}</p>:undefined,alcunha:alcunha??undefined,inventario,monstro:efetiva.monstro,nome,retrato,personalizado:!!efetiva.campanha,memoria,terceira,onAbrirMagia:(ref:string)=>onOpenContent({kind:'magia',ref})};
 if(!semAcoes)return <FichaDoCatalogo key={memoria} efetiva={efetiva} registro={registro} ficha={ficha} onOpenContent={onOpenContent}/>;
 if(donoDaFicha)return <FichaDeNpcComEditor key={memoria} efetiva={efetiva} npc={donoDaFicha} ficha={ficha} menu={menu} sobre={sobre}/>;
 return <><FichaMonstro key={memoria} {...ficha} onEditarFicha={onEditarFicha} acoes={menu}/>{sobre}</>;
}

const partesDaCriatura=(abrir:(s:SecaoDaCriatura)=>void):AcaoDeMenu[]=>[{rotulo:'Sobre',icone:UserRound,acao:()=>abrir('identidade')},{rotulo:'Estatísticas',icone:Shield,acao:()=>abrir('estatisticas')},{rotulo:'Habilidades',icone:Swords,acao:()=>abrir('habilidades')}];
/** NPC com ficha de criatura própria: o Editar do cabeçalho e o das seções abrem o editor único, como no Bestiário. */
function FichaDeNpcComEditor({efetiva,npc,ficha,menu,sobre}:{efetiva:Definicao;npc:Conhecimento;ficha:ComponentProps<typeof FichaMonstro>;menu?:ReactNode;sobre?:ReactNode}){
 const [secao,setSecao]=useState<SecaoDaCriatura>(),acoes=useContext(AcoesDoRegistroContext);
 // "Editar identidade" no menu repetiria o Editar
 const unicas=acoes?{...acoes,editar:()=>setSecao('identidade'),partesDeEdicao:partesDaCriatura(setSecao),menu:acoes.menu.filter(a=>a.rotulo!=='Editar identidade')}:null;
 return <><AcoesDoRegistroContext.Provider value={unicas}>
   <FichaMonstro {...ficha} acoes={menu} onEditarFicha={aba=>setSecao(aba==='habilidades'||aba==='magias'?'habilidades':'estatisticas')}/>
  </AcoesDoRegistroContext.Provider>
  {sobre}
  {secao&&<EditorDeCriatura definicao={efetiva} registro={npc} inicial={secao} onFechar={()=>setSecao(undefined)} onFichaSalva={avisarVida}/>}</>;
}

/** Criatura do Bestiário: um só Editar (o editor por seções) e um só menu, iguais em todas as abas. */
function FichaDoCatalogo({efetiva,registro,ficha,onOpenContent}:{efetiva:Definicao;registro?:Conhecimento;ficha:ComponentProps<typeof FichaMonstro>;onOpenContent:(s:TabSpec)=>void}){
 const [secao,setSecao]=useState<SecaoDaCriatura>();
 const catalogo=useAcoesDefinicao(efetiva,onOpenContent),daCampanha=useAcoesDoRegistro(onOpenContent);
 const doRegistro=daCampanha.acoesDe({titulo:registro?.title??efetiva.nome,criatura:efetiva.id,entry:registro});
 const editarRegistro=doRegistro.find(a=>a.rotulo==='Editar')?.acao;
 // sem registro ainda, o olho cria um ao abrir o conhecimento (é a mesma ação do menu)
 const gerenciar=doRegistro.find(a=>a.rotulo==='Mostrar aos jogadores'||a.rotulo==='Ocultar dos jogadores')?.acao;
 const olho=registro?<BotaoDeVisibilidade entry={registro}/>:gerenciar?<button type="button" className="ficha-botao" aria-label="Mostrar aos jogadores" title="Oculto dos jogadores. Mostrar aos jogadores" onClick={gerenciar}><EyeOff size={16} aria-hidden="true"/></button>:undefined;
 const abrirEm=useAbrirEmAba(),alvoDaPagina=monstroSpec(efetiva.id,efetiva.nome);
 // o mesmo menu do cartão da criatura: abrir, ações do registro e do catálogo
 const menu=[{rotulo:'Abrir em nova guia',icone:ExternalLink,acao:()=>abrirEm.abrir(alvoDaPagina)},{rotulo:'Abrir no painel lateral',icone:ExternalLink,acao:()=>abrirEm.aoLado(alvoDaPagina)},...[...doRegistro.filter(a=>a.rotulo!=='Editar'),...catalogo.acoes.filter(a=>a.rotulo!=='Editar nesta campanha')].map((a,i)=>i===0?{...a,separa:true}:a)];
 return <><AcoesDoRegistroContext.Provider value={{editar:catalogo.disponivel?()=>setSecao('identidade'):editarRegistro,partesDeEdicao:catalogo.disponivel?partesDaCriatura(setSecao):undefined,menu,rotulo:'Mais ações da criatura',olho,marcaDoRetrato:registro?<SeloDoRetrato entry={registro}/>:undefined}}>
   <FichaMonstro {...ficha} inventario={ficha.inventario??<TabelaDeLootDaCriatura monstroId={efetiva.id} nome={efetiva.nome}/>} nota={catalogo.personalizado} onEditarFicha={catalogo.disponivel?aba=>setSecao(aba==='habilidades'||aba==='magias'?'habilidades':'estatisticas'):undefined}/>
  </AcoesDoRegistroContext.Provider>
  {daCampanha.falha&&<p role="alert" className="notice err">{daCampanha.falha}</p>}
  {catalogo.janelas}{daCampanha.janelas}
  {secao&&<EditorDeCriatura definicao={efetiva} registro={registro} inicial={secao} onFechar={()=>setSecao(undefined)}/>}</>;
}

/** Categorias são destinos do mesmo histórico, não páginas escondidas dentro do índice. */
export function CategoriaCompendio({id,onOpenContent}:{id:string;onOpenContent:(s:TabSpec)=>void}){
 const {active}=useCampaigns(),back=useContext(VoltarPaginaContext);
 const gate=useCatalogueCampaign(onOpenContent);if(gate)return gate;
 const definition=Object.values(grupos).flat().find(c=>c.id===id);
 if(!definition)return <div className="content"><Aviso t="Categoria indisponível."/></div>;
 const voltar=()=>back?back():onOpenContent({kind:"secao",ref:"compendio"});
 // mestre, jogador e "Ver como jogador" usam a mesma página de Personagens, com vínculos e explorador lateral
 if(id==='servicos')return <div className="content"><CatalogoServicos/></div>;
 if(id==='personagens')return <PersonagensPanel onOpenContent={onOpenContent}/>;
 return ['personagens','locais','organizacoes','descobertas'].includes(id)||(id==='monstros'&&active?.role!=='mestre')
  ?<ListaCampanha category={id} onBack={voltar} onOpenContent={onOpenContent}/>
  :<CompendioCatalogo categoriaInicial={id} onVoltar={voltar} onOpenContent={onOpenContent}/>;
}

export const tituloCategoria=(id:string)=>Object.values(grupos).flat().find(c=>c.id===id)?.nome??"Compêndio";
