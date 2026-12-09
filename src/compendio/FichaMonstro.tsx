/** Ficha técnica de criatura, na mesma família visual da ficha de personagem: cabeçalho compacto, indicadores, cartões de
 *  atributo e abas internas. Só apresentação: os dados e traduções são os da definição. */
import { useContext, useState, type ReactNode } from "react";
import { AbasExtrasContext } from "../ficha/abasExtras";
import { AcoesDoRegistroContext } from "../ficha/acoesDoRegistro";
import { MenuDeAcoes } from "../ui/MenuDeAcoes";
import "../ficha/ficha.css";
import { Pencil } from "lucide-react";
import { CabecalhoFicha, CartaEmbutidaContext, TAMANHO_RETRATO_FICHA } from "../ficha/CabecalhoFicha";
import { Indicador } from "../dnd/elementos";
import { useGestoAbas } from "../ficha/gestoAbas";
import { imagemDoMonstro } from "../ficha/imagensCatalogo";
import { RetratoQuadrado } from "../RetratoCombate";
import type { Monstro } from "../catalogue/sistemas/dnd5e-2014/esquemas";
import { formatarDeslocamento, formatarModificador, formatarND, formatarXP, metros, modificadorDe } from "../catalogue/sistemas/dnd5e-2014/formatar";
import { FichaDoMonstro, FonteDoMonstro, HabilidadesDoMonstro, conjuraNoBloco, linhaDeTipo } from "./DetalheMonstro";

export type AbaExtra = { id: "bestiario" | "identidade"; rotulo: string; conteudo: ReactNode };
type Aba = string;

export function FichaMonstro({ monstro: m, nome, alcunha, retrato, personalizado, memoria, terceira, voltar, acoes, onAbrirMagia, onEditarFicha, inventario, instancia, abaInicial }: {
  /** Aba aberta na primeira vez (quando não há uma lembrada). */ abaInicial?: string;
  /** Editar a ficha técnica (abas Ficha e Habilidades). */ onEditarFicha?: () => void;
  /** Aba Inventário, para NPCs com ficha. */ inventario?: ReactNode;
  monstro: Monstro;
  /** Nome exibido (ex.: o do NPC); por padrão, o da criatura. */
  nome?: string; /** Alcunha do NPC: a identidade do NPC não é trocada pelo nome da criatura-base. */ alcunha?: string; retrato?: ReactNode; personalizado: boolean;
  /** Usuário/campanha/definição: lembra a aba nesta sessão. */
  memoria: string; terceira?: AbaExtra; /** Dados desta instância em jogo: substituem PV, iniciativa e mostram condições. */ instancia?: { pv?: number; temp?: number; iniciativa?: number; condicoes?: string[]; situacao?: string }; voltar?: ReactNode; acoes?: ReactNode; onAbrirMagia?: (id: string) => void;
}) {
  const extras = useContext(AbasExtrasContext), registro = useContext(AcoesDoRegistroContext);
  const abas: [Aba, string][] = [["ficha", "Ficha"], ["habilidades", "Habilidades"], ...(conjuraNoBloco(m) ? [["magias", "Magias"] as [Aba, string]] : []), ...(inventario ? [["inventario", "Inventário"] as [Aba, string]] : []), ...(terceira ? [[terceira.id, terceira.rotulo] as [Aba, string]] : []), ...extras.map((e): [Aba, string] => [e.id, e.rotulo])];
  const [encaixe, setEncaixe] = useState<HTMLElement | null>(null);
  const chave = `compendio5e:ficha-criatura:${memoria}`;
  const [escolhida, setAba] = useState<Aba>(() => { try { const v = sessionStorage.getItem(chave); return abas.find(([a]) => a === v)?.[0] ?? abas.find(([a]) => a === abaInicial)?.[0] ?? "ficha"; } catch { return abaInicial ?? "ficha"; } });
  const aba: Aba = abas.some(([a]) => a === escolhida) ? escolhida : "ficha";   // a aba aberta pode deixar de existir
  const trocar = (a: Aba) => { setAba(a); try { sessionStorage.setItem(chave, a); } catch { /* só não lembra */ } };
  const gesto = useGestoAbas(abas.map(([a]) => a), aba, trocar);
  const titulo = nome ?? m.nome;
  return <div className="content ficha auth wide ficha-jogo ficha-criatura sistema-dnd" {...gesto}><div className="ficha-largura">
    {voltar}
    <section className="ficha-cabecalho" aria-label="Resumo da criatura">
      <CabecalhoFicha nome={titulo} onEditarRetrato={registro?.editar} encaixe={registro ? undefined : setEncaixe}
        retrato={<span className="ficha-retrato">{retrato ?? <RetratoQuadrado src={imagemDoMonstro(m.id)} tipo="monstro" tamanho={TAMANHO_RETRATO_FICHA} ampliar={titulo}/>}</span>}
        linhas={<>{(nome ? alcunha : titulo !== m.nome ? m.nome : undefined) && <p className="identidade-alcunha"><em>{nome ? alcunha : m.nome}</em></p>}<p className="ficha-linha-origem">{linhaDeTipo(m)}</p>{!!(instancia?.condicoes?.length || instancia?.situacao) && <p className="ficha-linha-origem">{[instancia?.situacao, ...(instancia?.condicoes ?? [])].filter(Boolean).join(" · ")}</p>}</>}
        acoes={registro
          // cabeçalho permanente: o Editar muda de ação conforme a aba, mas não de lugar, e o menu é o mesmo em todas
          ? <>{(aba === terceira?.id ? registro.editar : onEditarFicha) && <button type="button" className="ficha-botao" aria-label={aba === terceira?.id ? "Editar identidade" : "Editar ficha"} onClick={aba === terceira?.id ? registro.editar : onEditarFicha}><Pencil size={13} aria-hidden="true"/> Editar</button>}<MenuDeAcoes rotulo="Mais ações do NPC" acoes={registro.menu}/></>
          : aba !== terceira?.id && aba !== "inventario" && !extras.some(e => e.id === aba) ? <>{onEditarFicha && <button type="button" className="ficha-botao" aria-label="Editar ficha" onClick={onEditarFicha}><Pencil size={13} aria-hidden="true"/> Editar</button>}{acoes}</> : undefined}/>
      <div className="ficha-numeros">
        <Indicador tipo="ca" rotulo="CA" valor={m.ca} extra={m.caDetalhe ? <small className="muted">{m.caDetalhe}</small> : undefined}/>
        {instancia?.pv !== undefined ? <Indicador tipo="pv" rotulo="PV" valor={`${instancia.pv}/${m.pv}`} extra={<small className="muted">{instancia.temp ? `+${instancia.temp} temporários · ` : ""}{m.dadosVida}</small>}/> : <Indicador tipo="pv" rotulo="PV máximos" valor={m.pv} extra={<small className="muted">{m.dadosVida}</small>}/>}
        <Indicador tipo="deslocamento" rotulo="Deslocamento" valor={m.deslocamento.walk ? metros(m.deslocamento.walk) : "—"} extra={formatarDeslocamento(m.deslocamento, m.planar) !== (m.deslocamento.walk ? metros(m.deslocamento.walk) : "—") ? <small className="muted">{formatarDeslocamento(m.deslocamento, m.planar)}</small> : undefined}/>
        <Indicador tipo="iniciativa" rotulo="Iniciativa" valor={instancia?.iniciativa !== undefined ? instancia.iniciativa : formatarModificador(modificadorDe(m.atributos.dex))} extra={instancia?.iniciativa !== undefined ? <small className="muted">no combate</small> : undefined}/>
        <Indicador tipo="percepcao" rotulo="Percepção passiva" valor={m.percepcaoPassiva}/>
        <Indicador tipo="proficiencia" rotulo="Nível de desafio" valor={formatarND(m.nd)} extra={<small className="muted">{formatarXP(m.xp)} XP</small>}/>
      </div>
    </section>
    <nav className="ficha-subnav" aria-label="Seções da ficha">{abas.map(([a, rotulo]) => <button key={a} type="button" className={aba === a ? "active" : ""} aria-current={aba === a ? "true" : undefined} onClick={() => trocar(a)}>{rotulo}</button>)}</nav>
    <div className="ficha-conteudo" data-aba={aba} role="region" aria-label={`Detalhes de ${titulo}`}>
      {aba === "ficha" && <div className="ficha-pilha"><FichaDoMonstro monstro={m}/><FonteDoMonstro monstro={m} personalizado={personalizado}/></div>}
      {aba === "habilidades" && <div className="ficha-pilha"><HabilidadesDoMonstro monstro={m} parte="resto" onAbrirMagia={onAbrirMagia}/><FonteDoMonstro monstro={m} personalizado={personalizado}/></div>}
      {aba === "magias" && <div className="ficha-pilha"><HabilidadesDoMonstro monstro={m} parte="magias" onAbrirMagia={onAbrirMagia}/><FonteDoMonstro monstro={m} personalizado={personalizado}/></div>}
      {aba === "inventario" && inventario}
      {extras.find(e => e.id === aba)?.conteudo}
      {terceira && aba === terceira.id && <CartaEmbutidaContext.Provider value={encaixe}>{terceira.conteudo}</CartaEmbutidaContext.Provider>}
    </div>
  </div></div>;
}
