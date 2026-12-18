import {ArmazenamentoPagina,RecipientePreparadoPagina} from './npc/ArmazenamentoPagina';
import {ComercioPorOfertaPagina} from './npc/ComerciosPorOferta';
import { createContext, useContext } from "react";
import { SoOConteudo } from "./ui/pedidoDeRegistro";
import { RegistroNoExplorador } from "./compendio/RegistroNoExplorador";
import { CriaturaPagina } from "./CriaturaPagina";
import { FalhaDePagina } from "./FalhaDePagina";
import { RegistroCompendioPagina, IdentidadePagina, RegraPagina } from "./compendio/Paginas";
import { CategoriaCompendio, MonstroPagina, NpcFichaPagina, PaginaRegras, PaginaPesquisa } from "./Compendio";
import {Eye,  BookOpen } from "lucide-react";
import { AccountPanel, AboutPanel } from "./AccountPanel";
import { PaginaDeComponentes } from "./PaginaDeComponentes";
import type { NavMode } from "./navigation";
import { CampaignsPanel } from "./CampaignPanels";
import { CampaignHome } from "./CampaignHome";
import { ConfiguracoesCampanha } from "./ConfiguracoesCampanha";
import { AnotacoesPanel } from "./Anotacoes";
import { DiarioPanel, RegistroPagina } from "./Diario";
import { MinhaFicha } from "./ficha/MinhaFicha";
import { PersonagensPanel } from "./Personagens";
import { FichaRoteada } from "./FichaRoteada";
import { CompendioPanel, ItemPagina } from "./Compendio";
import { MagiaPagina } from "./compendio/MagiaPagina";
import { CriadorGuiado } from "./criador/CriadorGuiado";
import { EncontrosPanel, IniciativaPanel } from "./Iniciativa";
import { desktopSections } from "./workspace";
import {  useCampaigns } from "./CampaignsContext";
import {useModoJogador} from "./modoJogador";
import { PaginaDoExemplar } from "./itens/PainelDoExemplar";
import { type Kind, type TabSpec, defaultTitle } from "./workspace";

/** Conteúdo provisório de uma aba. Os dados reais entram nas próximas etapas. */
function ConteudoPanel({ kind, entity: id, onOpen, onOpenContent }: {
  kind: Kind; entity: string;
  onOpen: (s: TabSpec, mode?: NavMode) => void;   // abertura administrativa/de menu (modo explícito; padrão: reutilizar a aba)
  onOpenContent: (s: TabSpec) => void;            // link interno: navega na página atual; nova aba/grupo é uma ação explícita
}) {
  const {ativa} = useModoJogador(), soConteudo = useContext(SoOConteudo);
  // A prévia representa um jogador genérico, sem ficha própria nem notas pessoais.
  if (ativa && !['registro','identidade','categoria','regra','item','magia','monstro','campanha','documento'].includes(kind) && !(kind === 'secao' && ['compendio','personagens','campanhas','configuracoes','regras','pesquisa','diario'].includes(id)))
    return <div className="content"><h1>Visão de jogador</h1><p>Esta área é pessoal ou administrativa. Volte ao modo mestre para acessá-la.</p></div>;
  if(kind==='recipiente')return id.includes('__')?<RecipientePreparadoPagina id={id}/>:<ArmazenamentoPagina id={id}/>;
  if(kind==='exemplar')return <PaginaDoExemplar id={id}/>;
  if(kind==='comercio')return <ComercioPorOfertaPagina id={id}/>;
  if (kind === "categoria") return <CategoriaCompendio id={id} onOpenContent={onOpenContent}/>;
  if (kind === "nova") return <NovaAba onOpen={onOpenContent}/>;
  if (kind === "registro" || kind === "identidade") {
    const pagina = kind === "registro" ? <RegistroCompendioPagina id={id} onOpenContent={onOpenContent}/> : <IdentidadePagina id={id} onOpenContent={onOpenContent}/>;
    return soConteudo ? pagina : <RegistroNoExplorador spec={{ kind, ref: id }} onOpenContent={onOpenContent} pagina={pagina}/>;
  }
  if (kind === "monstro") return <MonstroPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "criatura") return <CriaturaPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "npc") return <NpcFichaPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "regra") return <RegraPagina refId={id} onOpenContent={onOpenContent}/>;
  if (kind === "conta" && id === "componentes") return <PaginaDeComponentes/>;
  if (kind === "conta" && id === "sobre") return <div className="content"><AboutPanel/></div>;
  if (kind === "conta") return <div className="content"><AccountPanel onOpenContent={onOpenContent}/></div>;
  if (kind === "campanha") return <div className="content"><CampaignHome id={id} onOpen={onOpen} onOpenContent={onOpenContent}/></div>;
  if (kind === "secao" && id === "configuracoes") return <ConfiguracoesCampanha/>;
  if (kind === "secao" && id === "campanhas") return <div className="content"><CampaignsPanel onOpen={onOpen}/></div>;
  if (kind === "secao" && (id === "planejamento" || id.startsWith("planejamento:"))) return <AnotacoesPanel onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "diario") return <DiarioPanel onOpenContent={onOpenContent}/>;
  if (kind === "documento") return <RegistroPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "ficha") return <FichaRoteada id={id} onOpenContent={onOpenContent}/>;
  if (kind === "item") return <ItemPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "magia") return <MagiaPagina id={id} onOpenContent={onOpenContent}/>;
  if (kind === "criador") return <CriadorGuiado id={id} onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "compendio") return <CompendioPanel onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "regras") return <PaginaRegras onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "pesquisa") return <PaginaPesquisa onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "meus-personagens") return <MinhaFicha onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "personagens") return <PersonagensPanel onOpenContent={onOpenContent}/>;
  if (kind === "secao" && id === "iniciativa") return <IniciativaPanel/>;
  if (kind === "secao" && id === "encontros") return <EncontrosPanel/>;
  const title = defaultTitle({ kind, ref: id });
  return <div className="content">
    <div className="eyebrow">COMPÊNDIO</div>
    <h1>{title}</h1>
    <p>Este módulo ainda não foi desenvolvido e <strong>não faz parte da Alpha</strong>.</p>
    <div className="placeholder"><BookOpen size={30}/><strong>{title}</strong><span>Em desenvolvimento: nenhuma funcionalidade disponível aqui ainda.{id === "enciclopedia" ? " Para registros da campanha use o Diário; para suas próprias notas, Anotações." : id === "documentos" ? " Suas notas e planejamentos ficam em Anotações; os registros da campanha, no Diário." : ""}</span></div>
  </div>;
}

const IndicadorJaMostrado = createContext(false);
export function Panel(props: Parameters<typeof ConteudoPanel>[0]) {
  const {ativa,alternar}=useModoJogador(), jaMostrado = useContext(IndicadorJaMostrado);
  return <IndicadorJaMostrado.Provider value={true}>{ativa && !jaMostrado && <p className="previa-global-indicador" role="status"><Eye size={14} aria-hidden="true"/> <span>Visão de jogador · somente leitura</span> <button type="button" className="btn-secondary" onClick={alternar}>Voltar ao modo mestre</button></p>}<FalhaDePagina key={props.kind + ":" + (props.entity ?? "")}><ConteudoPanel {...props}/></FalhaDePagina></IndicadorJaMostrado.Provider>;
}

function NovaAba({onOpen}:{onOpen:(s:TabSpec)=>void}) {
 const {active}=useCampaigns();
 return <section className="content new-tab"><h1>Nova aba</h1><p>Escolha uma ferramenta para começar.</p><div className="new-tab-tools">{desktopSections(active?.role??null).map(s=><button type="button" className="btn-secondary" key={s.page} onClick={()=>onOpen({kind:"secao",ref:s.page})}><s.icon size={20}/>{s.title}</button>)}</div></section>;
}
