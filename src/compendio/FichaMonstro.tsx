/** Ficha técnica de criatura, na mesma família visual da ficha de personagem: cabeçalho compacto, indicadores, cartões de
 *  atributo e abas internas. Só apresentação: os dados e traduções são os da definição. */


import { useContext, useState, type ReactNode } from "react";
import { AtaquesDaCriatura, AtributosEmFaixa } from "./TopoDaCriatura";
import { AbasExtrasContext } from "../ficha/abasExtras";
import { AcoesDoRegistroContext } from "../ficha/acoesDoRegistro";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import "../ficha/ficha.css";
import { Pencil } from "lucide-react";
import { CabecalhoFicha, CartaEmbutidaContext, TAMANHO_RETRATO_FICHA } from "../ficha/CabecalhoFicha";
import { Indicador, IndicadorPV } from "../dnd/elementos";
import { deslocamentoComExaustao, pvMaximoComExaustao, type ModTemporario } from "../ficha/estadoJogo";
import { sinal } from "../ficha/tipos";
import { AjusteDePv } from "../ui/AjusteDePv";
import { Condicoes } from "../ui/Condicoes";
import { Exaustao } from "../ui/Exaustao";
import { ModificadoresTemporarios } from "../ui/ModificadoresTemporarios";
import type { AcaoCriatura } from "../vitais/criatura";
import { useGestoAbas } from "../ficha/gestoAbas";

import { RetratoDeCriatura } from "../RetratoCombate";
import type { Monstro } from "../catalogue/sistemas/dnd5e-2014/esquemas";
import { formatarDeslocamento, formatarModificador, formatarND, formatarXP, metros, modificadorDe } from "../catalogue/sistemas/dnd5e-2014/formatar";
import { FichaDoMonstro, FonteDoMonstro, HabilidadesDoMonstro, conjuraNoBloco, linhaDeTipo } from "./DetalheMonstro";

export type AbaExtra = { id: "identidade"; rotulo: string; conteudo: ReactNode; /** NPC: "Sobre" vem antes da ficha, como na página de NPC sem ficha. */ primeira?: boolean };
type Aba = string;

/** Pede a aba da próxima abertura de uma ficha (ex.: "Tesouro", quando a ficha foi aberta pelo tesouro da criatura). */
export const pedirAbaDaFicha = (memoria: string, aba: string) => { try { sessionStorage.setItem(`compendio5e:ficha-criatura:${memoria}`, aba); } catch { /* só não lembra */ } };
export function FichaMonstro({ monstro: m, nome, alcunha, retrato, personalizado, memoria, terceira, voltar, acoes, onAbrirMagia, onEditarFicha, inventario, instancia, abaInicial, nota, onAgir }: {
  /** Controles de combate: só existem para a criatura em jogo (encontro ou Iniciativa), nunca para o monstro do catálogo. */ onAgir?: (a: AcaoCriatura) => void;
  /** Aba aberta na primeira vez (quando não há uma lembrada). */ abaInicial?: string;
  /** Editar a ficha técnica; recebe a aba aberta, para o editor abrir na seção correspondente. */ onEditarFicha?: (aba: string) => void;
  /** Origem dos dados (ex.: "Personalizado nesta campanha."). */ nota?: string;
  /** Aba Inventário, para NPCs com ficha. */ inventario?: ReactNode;
  monstro: Monstro;
  /** Nome exibido (ex.: o do NPC); por padrão, o da criatura. */
  nome?: string; /** Alcunha do NPC: a identidade do NPC não é trocada pelo nome da criatura-base. */ alcunha?: string; retrato?: ReactNode; personalizado: boolean;
  /** Usuário/campanha/definição: lembra a aba nesta sessão. */
  memoria: string; terceira?: AbaExtra; /** Dados desta instância em jogo: substituem PV, iniciativa e mostram condições. */ instancia?: { pv?: number; temp?: number; iniciativa?: number; condicoes?: string[]; situacao?: string; exaustao?: number; modificadores?: ModTemporario[]; /** Só o que o NPC guarda entre combates: PV, temporários e condições. */ soVitais?: boolean }; voltar?: ReactNode; acoes?: ReactNode; onAbrirMagia?: (id: string) => void;
}) {
  const extras = useContext(AbasExtrasContext), registro = useContext(AcoesDoRegistroContext);
  const abas: [Aba, string][] = [...(terceira?.primeira ? [[terceira.id, terceira.rotulo] as [Aba, string]] : []), ["ficha", "Ficha"], ...(conjuraNoBloco(m) ? [["magias", "Magias"] as [Aba, string]] : []), ...(inventario ? [["inventario", "Inventário"] as [Aba, string]] : []), ...(terceira && !terceira.primeira ? [[terceira.id, terceira.rotulo] as [Aba, string]] : []), ...extras.map((e): [Aba, string] => [e.id, e.rotulo])];
  const [encaixe, setEncaixe] = useState<HTMLElement | null>(null);
  const chave = `compendio5e:ficha-criatura:${memoria}`;
  const [escolhida, setAba] = useState<Aba>(() => { try { const v = sessionStorage.getItem(chave); return abas.find(([a]) => a === v)?.[0] ?? abas.find(([a]) => a === abaInicial)?.[0] ?? (terceira?.primeira ? terceira.id : "ficha"); } catch { return abaInicial ?? (terceira?.primeira ? terceira.id : "ficha"); } });
  const aba: Aba = abas.some(([a]) => a === escolhida) ? escolhida : "ficha";   // a aba aberta pode deixar de existir
  const trocar = (a: Aba) => { setAba(a); try { sessionStorage.setItem(chave, a); } catch { /* só não lembra */ } };
  const gesto = useGestoAbas(abas.map(([a]) => a), aba, trocar);
  const titulo = nome ?? m.nome;
  // deslocamento: o principal é o valor do cartão; a linha de apoio traz só os demais
  const base = m.deslocamento.walk ? metros(m.deslocamento.walk) : "—";
  const outros = formatarDeslocamento(m.deslocamento, m.planar).split(", ").filter(d => d !== base).join(", ");
  // criatura em jogo: exaustão e modificadores temporários mudam só o que é exibido, como na ficha de personagem
  const exaustao = instancia?.exaustao ?? 0, mod = (alvo: ModTemporario["alvo"]) => (instancia?.modificadores ?? []).reduce((s, x) => s + (x.alvo === alvo ? x.valor : 0), 0);
  const temp = (alvo: ModTemporario["alvo"]) => (mod(alvo) !== 0 ? <small className="ficha-temp">{sinal(mod(alvo))} temp.</small> : null);
  const alterado = m.deslocamento.walk && (exaustao >= 2 || mod("speed") !== 0);
  const principal = alterado ? `${deslocamentoComExaustao(Math.max(0, Math.round(m.deslocamento.walk! * 3) / 10 + mod("speed")), exaustao).toLocaleString("pt-BR")} m` : base;
  const pvMax = pvMaximoComExaustao(m.pv, exaustao);
  const emJogo = !!onAgir && instancia?.pv !== undefined;
  const editar = registro && aba === terceira?.id ? registro.editar : onEditarFicha && (() => onEditarFicha(aba));
  return <div className="content ficha auth wide ficha-jogo ficha-criatura sistema-dnd" {...gesto}><div className="ficha-largura">
    {voltar}
    <section className="ficha-cabecalho" aria-label="Resumo da criatura">
      <CabecalhoFicha nome={titulo} onEditarRetrato={registro?.semRetrato ? undefined : registro?.editar} encaixe={registro ? undefined : setEncaixe}
        retrato={<span className="ficha-retrato">{retrato ?? <RetratoDeCriatura id={m.id} tipoCriatura={m.tipo} tamanho={TAMANHO_RETRATO_FICHA} ampliar={titulo}/>}</span>}
        linhas={<>{(nome ? alcunha : titulo !== m.nome ? m.nome : undefined) && <p className="identidade-alcunha"><em>{nome ? alcunha : m.nome}</em></p>}<p className="ficha-linha-origem">{linhaDeTipo(m)}</p>{nota && <p className="ficha-linha-origem">{nota}</p>}{!!(instancia?.situacao || (!emJogo && instancia?.condicoes?.length)) && <p className="ficha-linha-origem">{[instancia?.situacao, ...(emJogo ? [] : instancia?.condicoes ?? [])].filter(Boolean).join(" · ")}</p>}</>}
        acoes={registro
          // cabeçalho permanente: o Editar muda de ação conforme a aba, mas não de lugar, e o menu é o mesmo em todas
          ? <>{registro.partesDeEdicao?.length ? <MenuDeAcoes rotulo="Editar criatura" texto="Editar" icone={Pencil} acoes={registro.partesDeEdicao}/> : editar && <button type="button" className="ficha-botao" aria-label={aba === terceira?.id ? "Editar identidade" : "Editar ficha"} onClick={editar}><Pencil size={13} aria-hidden="true"/> Editar</button>}{registro.menu.length > 0 && <MenuDeAcoes rotulo={registro.rotulo ?? "Mais ações do NPC"} acoes={registro.menu}/>}</>
          : aba !== terceira?.id && aba !== "inventario" && !extras.some(e => e.id === aba) ? <>{onEditarFicha && <button type="button" className="ficha-botao" aria-label="Editar ficha" onClick={() => onEditarFicha(aba)}><Pencil size={13} aria-hidden="true"/> Editar</button>}{acoes}</> : acoes}/>
      <div className="ficha-numeros">
        <Indicador tipo="ca" rotulo="CA" valor={m.ca + mod("ac")} extra={temp("ac") ?? (m.caDetalhe ? <small className="muted">{m.caDetalhe}</small> : undefined)}/>
        {instancia?.pv !== undefined ? <IndicadorPV atual={Math.min(instancia.pv, pvMax)} maximo={pvMax} temporarios={instancia.temp ?? 0} morto={exaustao >= 6} detalhe={<small className="muted">{m.dadosVida}</small>}/> : <Indicador tipo="pv" rotulo="PV máximos" valor={m.pv} extra={<small className="muted">{m.dadosVida}</small>}/>}
        <Indicador tipo="iniciativa" rotulo="Iniciativa" valor={instancia?.iniciativa !== undefined ? instancia.iniciativa : formatarModificador(modificadorDe(m.atributos.dex))} extra={<>{instancia?.iniciativa !== undefined ? <small className="muted">no combate</small> : temp("initiative")}{exaustao >= 1 && <abbr className="ficha-desv" title="desvantagem">D</abbr>}</>}/>
        <Indicador tipo="percepcao" rotulo="Percepção passiva" valor={m.percepcaoPassiva + mod("passivePerception")} extra={temp("passivePerception")}/>
        <Indicador tipo="deslocamento" rotulo="Deslocamento" valor={principal} extra={<>{temp("speed")}{outros && outros !== base ? <small className="muted">{outros}</small> : null}</>}/>
        <Indicador tipo="proficiencia" rotulo="Nível de desafio" valor={formatarND(m.nd)} extra={<small className="muted">{formatarXP(m.xp)} XP</small>}/>
      </div>
      <AtributosEmFaixa monstro={m}/>
      <AtaquesDaCriatura monstro={m} desvantagem={exaustao >= 3}/>
      {emJogo && <div className="ficha-painel-jogo">
        <div className="ficha-controles">
          <AjusteDePv pv={instancia!.pv!} temp={instancia!.temp ?? 0} maximo={pvMax} comDefinir onAcao={a => onAgir!({ tipo: a.tipo, valor: a.valor })}/>
        </div>
        <div className="ficha-estados">
          {!instancia!.soVitais && <Exaustao nivel={exaustao} onNivel={nivel => onAgir!({ tipo: "exaustao", nivel })}/>}
          <Condicoes ativas={instancia!.condicoes ?? []} semExaustao onAlternar={(nome, ativa) => onAgir!({ tipo: "condicao", nome, ativa })}/>
        </div>
        {exaustao >= 6 && <p className="ficha-aviso" role="alert">Exaustão nível 6: a criatura morre.</p>}
        {exaustao >= 4 && exaustao < 6 && <p className="muted" role="note">PV máximo reduzido pela exaustão: {pvMax} de {m.pv}.</p>}
      </div>}
    </section>
    <nav className="ficha-subnav" aria-label="Seções da ficha">{abas.map(([a, rotulo]) => <button key={a} type="button" className={aba === a ? "active" : ""} aria-current={aba === a ? "true" : undefined} onClick={() => trocar(a)}>{rotulo}</button>)}</nav>
    <div className="ficha-conteudo" data-aba={aba} role="region" aria-label={`Detalhes de ${titulo}`}>
      {aba === "ficha" && <div className="ficha-pilha">{emJogo && !instancia!.soVitais && <ModificadoresTemporarios lista={instancia!.modificadores ?? []} onMudar={lista => onAgir!({ tipo: "modificadores", lista })}/>}<FichaDoMonstro monstro={m} semAtributos/><HabilidadesDoMonstro monstro={m} parte="resto" onAbrirMagia={onAbrirMagia}/><FonteDoMonstro monstro={m} personalizado={personalizado}/></div>}
      {aba === "magias" && <div className="ficha-pilha"><HabilidadesDoMonstro monstro={m} parte="magias" onAbrirMagia={onAbrirMagia}/></div>}
      {aba === "inventario" && inventario}
      {extras.find(e => e.id === aba)?.conteudo}
      {terceira && aba === terceira.id && <CartaEmbutidaContext.Provider value={encaixe}>{terceira.conteudo}</CartaEmbutidaContext.Provider>}
    </div>
  </div></div>;
}
