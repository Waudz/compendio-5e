import {RetratoDeCriatura} from './RetratoCombate';
import { Carregando, FalhaDeConsulta } from "./ui/Carregando";
// Ficha completa de uma criatura em jogo: o MESMO componente do Bestiário, com os dados reais da instância (PV, iniciativa, condições,
// CA e PV máximos ajustados) e, como abas da própria ficha, o Tesouro e as Notas. Não há janela intermediária.
import { useEffect, useState, type ReactNode } from "react";
import { useCampaigns } from "./CampaignsContext";
import { useAbrirEmAba } from "./abrirEmAba";
import { AbaBestiario } from "./compendio/AbaBestiario";
import { useConhecimento } from "./compendio/conhecimento";
import { monstroSpec } from "./compendio/navegacao";
import { useModoJogador } from "./modoJogador";
import { AcoesDoRegistroContext } from "./ficha/acoesDoRegistro";
import { BookOpen, ExternalLink, PanelRight } from "lucide-react";
import type { TabSpec } from "./workspace";
import { carregarDefinicao, useDefinicoes, type Definicao } from "./compendio/definicoes";
import { FichaMonstro, pedirAbaDaFicha } from "./compendio/FichaMonstro";
import { AbasExtrasContext, type AbaExtra } from "./ficha/abasExtras";
import type { ModTemporario } from "./ficha/estadoJogo";
import type { AcaoCriatura } from "./vitais/criatura";
import type { HabilidadesDaInstancia } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { comHabilidadesDaInstancia } from "./HabilidadesDaCriatura";
import { Modal } from "./ui/Modal";
import { NotasDoMestre as NotasDaCriatura } from "./ui/NotasDoMestre";

export type Instancia = { retrato?:string|null; pv?: number; pvMax?: number; temp?: number; ca?: number; notas?: string; iniciativa?: number; condicoes?: string[]; tesouro?: string[]; situacao?: string; exaustao?: number; modificadores?: ModTemporario[]; /** Ações e características próprias desta criatura (substituem as do Bestiário só aqui). */ habilidades?: HabilidadesDaInstancia };


export function FichaDaInstancia({ monstroId, nome, instancia, onFechar, onEditar, onNotas, tesouro, abrirNoTesouro, rodape, onAgir, aba, emPagina }: {
  /** Aba desta instância (permite abri-la sozinha ou no outro grupo). */ aba?: TabSpec; /** Desenha a ficha na própria aba, sem janela. */ emPagina?: boolean;
  /** Controles de combate da criatura em jogo (ausente na consulta ao catálogo). */ onAgir?: (a: AcaoCriatura) => void;
  /** Ações no rodapé da janela (por exemplo, "Adicionar" ao consultar a criatura de um seletor). */ rodape?: ReactNode;
  monstroId: string; nome: string; instancia: Instancia; onFechar: () => void; onEditar?: () => void; /** Grava as notas da criatura (o mestre edita na aba Notas). */ onNotas?: (texto: string) => void;
  /** Conteúdo da aba Tesouro (o mesmo do tesouro da criatura). */ tesouro?: ReactNode; /** Abre direto na aba Tesouro (a ação usada foi o tesouro); nas demais, abre na Ficha. */ abrirNoTesouro?: boolean;
}) {
  const definicoes = useDefinicoes(), { active } = useCampaigns(), previa = useModoJogador().ativa, abas = useAbrirEmAba(), { items } = useConhecimento();
  // Fora de uma janela de escolha (que tem ações no rodapé), a ficha abre no painel de consulta do computador; no celular, como página.
  const noPainel = !emPagina && abas.disponivel && !rodape;
  useEffect(()=>{if(noPainel){if(abrirNoTesouro&&tesouro)pedirAbaDaFicha(`instancia:${monstroId}:f`,"tesouro");abas.aoLado(aba??monstroSpec(monstroId,nome));onFechar();}},[noPainel,aba?.ref,monstroId]);
  const mestre = active?.role === "mestre" && !previa;
  const registro = items.find(x => x.category === "monster" && x.definitionId === monstroId && x.registered !== false);
  const abrir = (como: (s: ReturnType<typeof monstroSpec>) => void) => { como(monstroSpec(monstroId)); onFechar(); };
  const abrirInstancia = (como: (s: TabSpec) => void) => { como(aba!); onFechar(); };
  const menu = !abas.disponivel || !mestre ? [] : aba ? [
    ...(emPagina ? [] : [{ rotulo: "Abrir em aba própria", icone: ExternalLink, acao: () => abrirInstancia(abas.abrir) }]),
    { rotulo: "Abrir no painel lateral", icone: PanelRight, acao: () => abrirInstancia(abas.aoLado) },
    { rotulo: "Criatura-base no Bestiário", icone: BookOpen, acao: () => abrir(abas.navegar) },
  ] : [{ rotulo: "Abrir no Bestiário", icone: ExternalLink, acao: () => abrir(abas.navegar) }, { rotulo: "Abrir no painel lateral", icone: PanelRight, acao: () => abrir(abas.aoLado) }];
  const [dados, setDados] = useState<{ definicao?: Definicao; erro?: string }>();
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (definicoes.carregando) return;
    let vivo = true;
    void carregarDefinicao("monster", monstroId, definicoes.lista).then(
      definicao => { if (vivo) setDados({ definicao }); },
      () => { if (vivo) setDados({ erro: "Não foi possível carregar a ficha desta criatura." }); });
    return () => { vivo = false; };
  }, [monstroId, definicoes.carregando, definicoes.lista, tentativa]);
  const base = dados?.definicao?.kind === "monster" ? dados.definicao.monstro : undefined;
  const max = instancia.pvMax ?? base?.pv;
  const monstro = base && { ...comHabilidadesDaInstancia(base, instancia.habilidades), ...(max ? { pv: max } : {}), ...(instancia.ca !== undefined ? { ca: instancia.ca } : {}) };
  const extras: AbaExtra[] = [...(tesouro ? [{ id: "tesouro", rotulo: "Tesouro", conteudo: <div className="ficha-pilha">{tesouro}</div> }] : []),
    ...(instancia.notas || onNotas ? [{ id: "notas", rotulo: "Notas", conteudo: <div className="ficha-pilha"><NotasDaCriatura texto={instancia.notas ?? ""} onSalvar={onNotas}/></div> }] : [])];
  const ficha = monstro ? <AbasExtrasContext.Provider value={extras}><AcoesDoRegistroContext.Provider value={{ menu, rotulo: "Mais ações da criatura", semRetrato: true }}>
      <FichaMonstro retrato={instancia.retrato?<RetratoDeCriatura id={monstroId} src={instancia.retrato} tamanho={144}/>:undefined} monstro={monstro} nome={nome} personalizado memoria={`instancia:${monstroId}:${abrirNoTesouro ? "t" : "f"}`} abaInicial={abrirNoTesouro && tesouro ? "tesouro" : undefined}
        instancia={{ pv: instancia.pv ?? max, temp: instancia.temp, iniciativa: instancia.iniciativa, condicoes: instancia.condicoes, situacao: instancia.situacao, exaustao: instancia.exaustao, modificadores: instancia.modificadores }}
        onAgir={onAgir}
        onEditarFicha={onEditar ? () => onEditar() : undefined}
        terceira={mestre ? { id: "identidade", rotulo: "Identidade", conteudo: <AbaBestiario definitionId={monstroId} registro={registro} onOpenContent={s => abrir(() => abas.navegar(s))}/> } : undefined}/>
    </AcoesDoRegistroContext.Provider></AbasExtrasContext.Provider> : !dados ? <Carregando texto="Carregando ficha…" forma="ficha"/> : <FalhaDeConsulta texto={dados.erro ?? "Criatura-base não encontrada."} onTentar={dados.erro ? () => { setDados(undefined); setTentativa(n => n + 1); } : undefined}/>;
  if (emPagina) return <div className="sistema-dnd">{ficha}</div>;
  if(noPainel)return null;
  return <Modal titulo={nome} rotulo={`Ficha de ${nome}`} onFechar={onFechar} largura={1040} sistema="sistema-dnd" acoes={rodape} alturaFixa>
    {ficha}
  </Modal>;
}
