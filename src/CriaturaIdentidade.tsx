import { useContext, useState, type MouseEvent } from "react";
import { FichaDaInstancia, type Instancia } from "./FichaDaInstancia";
import { JanelaConsultaRapida, type DadosEmJogo } from "./ConsultaRapidaCriatura";
import { AbrirCartaContext, ehConsulta } from "./compendio/ConsultaCarta";
import { ehCelular } from "./ui/celular";
import { useCampaigns } from "./CampaignsContext";
import { useAbrirEmAba } from "./abrirEmAba";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import type { RefCombate } from "./combate";
import type { TabSpec } from "./workspace";
import type { AcaoCriatura } from "./vitais/criatura";
import type { ReactNode } from "react";
import { RetratoDeCriatura, RetratoQuadrado, type TipoRetrato } from "./RetratoCombate";

/** Identidade visual compartilhada; ações permanecem específicas de cada contexto. */
export function CriaturaIdentidade({ consultaRapida, semLink = false, aoConsultar, nome, tipo, retrato, detalhes, children, className, referencia, instancia, preservarAba = false, tesouro, onAgir, aba, criaturaDoNpc }: { /** NPC com ficha de criatura em jogo: no celular, nome e retrato abrem a consulta rápida. */ criaturaDoNpc?: Monstro; /** Criatura do Bestiário em jogo: nome e retrato abrem a consulta rápida (janela flutuante, sem sair da tela); a ficha completa fica a um clique dentro dela. */ consultaRapida?: DadosEmJogo; /** Aba da própria instância (nunca a do monstro do catálogo). */ aba?: TabSpec; /** Controles de combate na ficha da instância. */ onAgir?: (a: AcaoCriatura) => void; /** Só mostra nome e imagem, sem abrir nada (dentro de uma janela de edição). */ semLink?: boolean; /** Quando dado, nome e imagem pedem a consulta ao contexto em vez de abrir a ficha por conta própria. */ aoConsultar?: () => void; /** Preserva o combate ou encontro enquanto a ficha é consultada. */ preservarAba?: boolean; nome: string; tipo: TipoRetrato; retrato?: string | null; detalhes?: ReactNode; children?: ReactNode; className?: string; referencia?: RefCombate; instancia?: Instancia; /** Conteúdo da aba Tesouro da ficha (criatura vinda de um encontro). */ tesouro?: ReactNode }) {
  const nav = useAbrirEmAba();
  const [aberta, setAberta] = useState(false), [ancora, setAncora] = useState<HTMLElement | null>(null);
  const carta = useContext(AbrirCartaContext), mestre = useCampaigns().active?.role !== "jogador";
  // a ficha técnica é do mestre
  const fichaDaInstancia = mestre && referencia?.tipo === "monstro" ? instancia : undefined;
  const spec = referencia ? { kind: referencia.tipo === "personagem" ? "ficha" as const : referencia.tipo === "npc" ? "npc" as const : "monstro" as const, ref: referencia.id, title: nome } : null;
  const clicavel = !semLink && !!(aoConsultar || fichaDaInstancia || (spec && nav.disponivel));
  // nome e imagem abrem exatamente a mesma consulta
  const consultaNpc = mestre && referencia?.tipo === "npc" && !!criaturaDoNpc && !!consultaRapida;
  const abrirConsulta = (e: MouseEvent<HTMLElement>) => { if(aoConsultar) { aoConsultar(); return; }
    if(consultaNpc && (ehCelular() || !nav.disponivel) && !e.ctrlKey && !e.metaKey && !e.shiftKey) { const alvo = e.currentTarget; setAncora(a => (a ? null : alvo)); return; } if(fichaDaInstancia && consultaRapida && spec && nav.disponivel && !ehCelular() && !e.ctrlKey && !e.metaKey && !e.shiftKey) { nav.aoLado(aba ?? spec); return; }   // com o painel lateral, a ficha completa abre ao lado (o pop-up fica para o celular)
    if(fichaDaInstancia && consultaRapida && !e.ctrlKey && !e.metaKey && !e.shiftKey) { const alvo = e.currentTarget; setAncora(a => (a ? null : alvo)); return; } if(fichaDaInstancia) { setAberta(true); return; } if(spec && !nav.aoClicar(e,spec)) { if (carta && ehConsulta(spec)) carta(spec); else (preservarAba ? (spec.kind === "monstro" ? nav.aoLado : nav.abrir) : nav.navegar)(spec); } };
  const imagemRetrato = tipo === "monstro"
    ? <RetratoDeCriatura id={referencia?.id} src={retrato}/>
    : <RetratoQuadrado src={retrato} tipo={tipo} tamanho={44}/>;
  return <>{clicavel ? <span className="retrato-abrir" onClick={abrirConsulta}>{imagemRetrato}</span> : imagemRetrato}<div className={className ?? "ini-nome"}>{clicavel ? <button type="button" className="btn-link criatura-ficha" onClick={abrirConsulta} onAuxClick={e=>{ if(spec && !fichaDaInstancia) nav.aoBotaoDoMeio(e,spec); }} onContextMenu={e=>{ if(spec) nav.aoClicarDireito(e, fichaDaInstancia ? aba ?? { ...spec, title: undefined } : spec); }} aria-label={(fichaDaInstancia || consultaNpc) && consultaRapida ? `Consultar ${nome}` : `Abrir ficha completa de ${nome}`} aria-expanded={(fichaDaInstancia || consultaNpc) && consultaRapida ? !!ancora : undefined}><strong>{nome}</strong></button> : <strong>{nome}</strong>}{detalhes && <small>{detalhes}</small>}{children}</div>
    {ancora && fichaDaInstancia && consultaRapida && <JanelaConsultaRapida ancora={ancora} onFechar={() => setAncora(null)} monstroId={referencia!.id} nome={nome} emJogo={consultaRapida} onFichaCompleta={() => setAberta(true)}/>}
    {ancora && consultaNpc && spec && <JanelaConsultaRapida ancora={ancora} onFechar={() => setAncora(null)} monstroId={referencia!.id} monstro={criaturaDoNpc} nome={nome} emJogo={consultaRapida} onFichaCompleta={() => nav.abrir(spec)}/>}
    {aberta && fichaDaInstancia && <FichaDaInstancia monstroId={referencia!.id} nome={nome} instancia={fichaDaInstancia} tesouro={tesouro} onAgir={onAgir} aba={aba} onFechar={() => setAberta(false)}/>}
  </>;
}
