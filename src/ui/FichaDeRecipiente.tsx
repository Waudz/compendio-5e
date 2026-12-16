// A ÚNICA ficha de recipiente do Compêndio (Encontros, Iniciativa, NPCs, Locais e Comércios), com a mesma estrutura das fichas de criatura:
// cabeçalho (retrato, nome, tipo e vínculo, Editar e três indicadores), abas Identidade e Inventário e rodapé contextual. Só o conteúdo rola.
import { Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Modal } from "./Modal";
import { NotasDoMestre } from "./NotasDoMestre";
import { CabecalhoFicha } from "../ficha/CabecalhoFicha";
import { Indicador } from "../dnd/elementos";
import { useCampaigns } from "../CampaignsContext";
import { useMoedasDaCampanha } from "../RegistrosContext";
import { formatarOuro, totalEmOuro, type Carteira } from "../moedas/moedas";
import "../ficha/ficha.css";

type Aba = "identidade" | "inventario" | "servicos";

export function FichaDeRecipiente({ nome, imagem, tipo, vinculo, descricao, detalhes, tipos, unidades, moedas, inventario, servicos, notas, onNotas, onFechar, acoes, rodape, largura = 940, abaInicial = "inventario", emPagina = false, embutido=false, compacto=false }: {
  emPagina?: boolean; embutido?:boolean; compacto?: boolean;
  nome: string; /** Imagem ou ícone (nó já resolvido). */ imagem: ReactNode; tipo: string; /** Encontro, NPC ou local a que pertence. */ vinculo?: ReactNode; descricao?: string;
  /** Requisitos ligados à descrição (ex.: CDs de descoberta e abertura). */ detalhes?: string;
  tipos: number; unidades: number; /** Sem valor: o dinheiro é de outro (o NPC do comércio) e o patrimônio não aparece aqui. */ moedas?: Carteira;
  servicos?: ReactNode;
  /** Inventário compartilhado do contexto (o mesmo componente dos personagens e NPCs). */ inventario: ReactNode;
  /** Notas privadas do mestre; sem esta propriedade a seção não aparece (o recipiente ainda não guarda notas). */ notas?: string; onNotas?: (t: string) => void;
  onFechar: () => void; /** Botão de edição, no cabeçalho. */ acoes?: ReactNode; /** Rodapé contextual (ex.: Distribuir tesouro). */ rodape?: ReactNode; largura?: number; abaInicial?: Aba;
}) {
  const [aba, setAba] = useState<Aba>(abaInicial), { ativas } = useMoedasDaCampanha(useCampaigns().active?.campaign.id);
  const abas: [Aba, string][] = [["identidade", "Identidade"], ["inventario", "Inventário"]];
  if(servicos)abas.push(['servicos','Serviços']);
  if (compacto) {
    const corpo = <div className="ficha-pilha arm-compacto">{acoes && <div className="row arm-acoes">{acoes}</div>}{inventario}</div>;
    return embutido ? corpo : <Modal pagina={emPagina} titulo={nome} onFechar={onFechar} largura={largura} acoes={rodape}>{corpo}</Modal>;
  }
  return <Modal pagina={emPagina} semVoltar={embutido} cabecalho={emPagina?<></>:undefined} titulo={emPagina?nome:"Ficha de recipiente"} rotulo={nome} onFechar={onFechar} largura={largura} sistema="sistema-dnd" acoes={rodape} alturaFixa>
    <div className="ficha ficha-jogo ficha-recipiente">
      <section className="ficha-cabecalho" aria-label="Resumo do recipiente">
        <CabecalhoFicha nome={nome} retrato={<span className="ficha-retrato">{imagem}</span>} acoes={acoes}
          linhas={<><p className="ficha-linha-origem">{tipo}</p>{vinculo && <p className="ficha-linha-origem muted">{vinculo}</p>}</>}/>
        <div className="ficha-numeros">
          <Indicador tipo="tipos" rotulo="Tipos de itens" valor={tipos}/>
          <Indicador tipo="unidades" rotulo="Unidades" valor={unidades}/>
          {moedas && <Indicador tipo="patrimonio" rotulo="Patrimônio" valor={formatarOuro(totalEmOuro(moedas, ativas))}/>}
        </div>
      </section>
      <nav className="ficha-subnav" role="tablist" aria-label={`Abas de ${nome}`}>
        {abas.map(([id, r]) => <button key={id} type="button" role="tab" id={`rec-aba-${id}`} aria-selected={aba === id} aria-controls={`rec-painel-${id}`} className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{r}</button>)}
      </nav>
      <div className="ficha-recip-conteudo">
        <div role="tabpanel" id="rec-painel-identidade" aria-labelledby="rec-aba-identidade" hidden={aba !== "identidade"} className="ficha-pilha">
          <section className="ficha-bloco" aria-label="Descrição">
            <div className="ficha-titulo"><h2>Descrição</h2></div>
            {descricao ? <p className="ficha-recip-descricao">{descricao}</p> : <p className="muted">Sem descrição.</p>}
            {detalhes && <p className="muted">{detalhes}</p>}
          </section>
          {notas !== undefined && <section className="ficha-bloco" aria-label="Notas do mestre">
            <div className="ficha-titulo"><h2>Notas do mestre</h2><Lock size={13} aria-hidden="true"/></div>
            <NotasDoMestre texto={notas} onSalvar={onNotas} semRotulo/>
          </section>}
        </div>
        <div role="tabpanel" id="rec-painel-inventario" aria-labelledby="rec-aba-inventario" hidden={aba !== "inventario"}>{inventario}</div>
        {servicos&&<div role="tabpanel" id="rec-painel-servicos" aria-labelledby="rec-aba-servicos" hidden={aba!=='servicos'}>{servicos}</div>}
      </div>
    </div>
  </Modal>;
}
