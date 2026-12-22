// Consulta rápida de uma criatura em jogo: números, atributos (com modificador), defesas e as ações/características num bloco
// compacto, sem sair da tela. O conteúdo (`ConsultaRapidaCriatura`) não depende de onde aparece: hoje numa janela flutuante
// ancorada ao botão da Iniciativa (`BotaoConsultaRapida`), depois no painel lateral de consulta.
import { ScrollText } from "lucide-react";
import { useEffect, useState } from "react";
import type { HabilidadesDaInstancia, Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { formatarDeslocamento, formatarModificador, formatarND, formatarSentidos } from "./catalogue/sistemas/dnd5e-2014/formatar";
import { rotuloPericia, siglaAtributo } from "./catalogue/sistemas/dnd5e-2014/rotulos";
import { carregarDefinicao, useDefinicoes } from "./compendio/definicoes";
import { HabilidadesDoMonstro, linhaDeTipo } from "./compendio/DetalheMonstro";
import { AtaquesDaCriatura, AtributosEmFaixa } from "./compendio/TopoDaCriatura";
import { comHabilidadesDaInstancia } from "./HabilidadesDaCriatura";
import { Carregando, FalhaDeConsulta } from "./ui/Carregando";
import { Flutuante, JanelaAncorada } from "./ui/Flutuante";
import "./ficha/ficha.css";
import "./consultaRapida.css";

/** O que a criatura em jogo tem de diferente da criatura-base (PV atuais, CA ajustada, ações próprias do encontro). */
export type DadosEmJogo = { pv?: number; pvMax?: number; ca?: number; habilidades?: HabilidadesDaInstancia };

/** Lê a criatura-base do catálogo (ou a personalizada da campanha) e aplica as ações próprias da instância. */
function useCriaturaBase(monstroId: string, dado?: Monstro) {
  const definicoes = useDefinicoes();
  const [estado, setEstado] = useState<{ monstro?: Monstro; erro?: string }>(), [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (dado || definicoes.carregando) return;
    let vivo = true;
    void carregarDefinicao("monster", monstroId, definicoes.lista).then(
      d => { if (vivo) setEstado(d?.kind === "monster" ? { monstro: d.monstro } : { erro: "Criatura-base não encontrada." }); },
      () => { if (vivo) setEstado({ erro: "Não foi possível carregar a criatura." }); });
    return () => { vivo = false; };
  }, [monstroId, dado, definicoes.carregando, definicoes.lista, tentativa]);
  if (dado) return { monstro: dado, erro: undefined, carregando: false, tentar: () => {} };
  return { ...estado, carregando: !estado, tentar: () => { setEstado(undefined); setTentativa(n => n + 1); } };
}

export function ConsultaRapidaCriatura({ monstroId, monstro, nome, emJogo, onFichaCompleta }: { monstroId: string; /** Criatura já carregada (NPC com ficha de criatura): dispensa a leitura do catálogo. */ monstro?: Monstro; nome: string; emJogo?: DadosEmJogo; /** Abre a ficha completa (botão no rodapé). */ onFichaCompleta?: () => void }) {
  const base = useCriaturaBase(monstroId, monstro);
  if (base.carregando) return <Carregando texto="Carregando criatura…"/>;
  if (!base.monstro) return <FalhaDeConsulta texto={base.erro ?? "Criatura-base não encontrada."} onTentar={base.tentar}/>;
  const m = comHabilidadesDaInstancia(base.monstro, emJogo?.habilidades);
  const pvMax = emJogo?.pvMax ?? m.pv, ca = emJogo?.ca ?? m.ca;
  const salvaguardas = Object.entries(m.salvaguardas ?? {}).map(([a, v]) => `${siglaAtributo(a)} ${formatarModificador(v as number)}`).join(", ");
  const pericias = Object.entries(m.pericias ?? {}).map(([p, v]) => `${rotuloPericia(p)} ${formatarModificador(v)}`).join(", ");
  const d = m.defesas;
  const linhas: [string, string][] = [
    ...(salvaguardas ? [["Salvaguardas", salvaguardas] as [string, string]] : []),
    ...(pericias ? [["Perícias", pericias] as [string, string]] : []),
    ...(d.vulnerabilidadesTexto ? [["Vulnerável", d.vulnerabilidadesTexto] as [string, string]] : []),
    ...(d.resistenciasTexto ? [["Resistências", d.resistenciasTexto] as [string, string]] : []),
    ...(d.imunidadesTexto ? [["Imune a dano", d.imunidadesTexto] as [string, string]] : []),
    ...(d.condicoesTexto ? [["Imune a condições", d.condicoesTexto] as [string, string]] : []),
    ["Sentidos", formatarSentidos(m)],
  ];
  return <div className="consulta-rapida ficha ficha-jogo sistema-dnd" aria-label={`Consulta rápida de ${nome}`}>
    <header><strong>{nome}</strong><small className="muted">{linhaDeTipo(m)}</small></header>
    <dl className="cr-numeros">
      <div><dt>CA</dt><dd>{ca}</dd></div>
      <div><dt>PV</dt><dd>{emJogo?.pv !== undefined ? `${emJogo.pv}/${pvMax}` : pvMax}</dd></div>
      <div><dt>Desloc.</dt><dd>{formatarDeslocamento(m.deslocamento, m.planar)}</dd></div>
      <div><dt>ND</dt><dd>{formatarND(m.nd)}</dd></div>
    </dl>
    <AtributosEmFaixa monstro={m}/>
    <AtaquesDaCriatura monstro={m}/>
    <dl className="cr-linhas">{linhas.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>
    <div className="cr-habilidades"><HabilidadesDoMonstro monstro={m}/></div>
    {onFichaCompleta && <button type="button" className="btn-link cr-ficha" onClick={onFichaCompleta}>Abrir ficha completa</button>}
  </div>;
}

/** Botão com a consulta rápida numa janela flutuante ancorada a ele: não expande a linha nem tira o mestre da Iniciativa. */
export function BotaoConsultaRapida({ monstroId, nome, emJogo, onFichaCompleta }: { monstroId: string; nome: string; emJogo?: DadosEmJogo; onFichaCompleta?: () => void }) {
  return <Flutuante rotulo={`Consulta rápida de ${nome}`} alinhar="esquerda" modo="lado" gatilho={({ aberto, alternar, ref }) =>
    <button ref={ref} type="button" className="btn-secondary ini-icone cr-gatilho" aria-label={`Consultar ${nome}`} title="Ataques, habilidades e atributos" aria-expanded={aberto} onClick={alternar}><ScrollText size={15} aria-hidden="true"/></button>}>
    {fechar => <ConsultaRapidaCriatura monstroId={monstroId} nome={nome} emJogo={emJogo} onFichaCompleta={onFichaCompleta && (() => { fechar(); onFichaCompleta(); })}/>}
  </Flutuante>;
}

/** A mesma consulta, aberta por um clique em outro elemento (nome ou retrato da criatura), que serve de âncora. */
export function JanelaConsultaRapida({ ancora, onFechar, ...props }: { ancora: HTMLElement; onFechar: () => void; monstroId: string; monstro?: Monstro; nome: string; emJogo?: DadosEmJogo; onFichaCompleta?: () => void }) {
  return <JanelaAncorada ancora={ancora} rotulo={`Consulta rápida de ${props.nome}`} onFechar={onFechar}>
    <ConsultaRapidaCriatura {...props} onFichaCompleta={props.onFichaCompleta && (() => { onFechar(); props.onFichaCompleta!(); })}/>
  </JanelaAncorada>;
}
