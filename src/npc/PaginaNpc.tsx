// Página do NPC com abas internas (não abrem abas do workspace): Identidade, Ficha, Inventário e Comércio (só quando há comércio ou recipiente).
// Inventário e comércio existem com ou sem ficha; só a ficha torna o NPC elegível para a Iniciativa e os Encontros.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { AbaComercioNpc, OpcaoDeArmazenamento, useArmazenamentos } from "./Comercio";
import { ComerciosPorOferta, useOfertasDoRegistro } from "./ComerciosPorOferta";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";
import { AbasExtrasContext } from "../ficha/abasExtras";
import { AcoesDoRegistroContext, type AcoesDoRegistro } from "../ficha/acoesDoRegistro";
import "./comercio.css";

/** Dentro das abas do NPC, a ficha não repete o inventário e o comércio: eles têm abas próprias. */
export const NpcEmAbasContext = createContext(false);
export const useNpcEmAbas = () => useContext(NpcEmAbasContext);
type Aba = "identidade" | "inventario" | "comercio";
const ROTULOS: [Aba, string][] = [["identidade", "Identidade"], ["inventario", "Inventário"], ["comercio", "Comércio"]];

export function PaginaNpc({ entry, cabecalho, identidade, ficha, onOpenContent, acoesRegistro, dialogos }: {
  /** Ações do registro para o cabeçalho único da ficha. */ acoesRegistro?: AcoesDoRegistro; /** Janelas das ações do registro (edição, posse, estado...). */ dialogos?: ReactNode;
  entry: Conhecimento; /** Nome, retrato e ações: visíveis nas quatro abas; na ficha, o retrato e o nome do cabeçalho dela são ocultados para não repetir. */ cabecalho: ReactNode; identidade: ReactNode; /** Ficha já renderizada; nulo = NPC sem ficha. */ ficha: ReactNode | null;
  onOpenContent: (s: TabSpec) => void;
}) {
  const [escolhida, setAba] = useState<Aba | null>(null), nome = nomeDoRegistro(entry), armz = useArmazenamentos({ noteId: entry.id });
  const ofertas = useOfertasDoRegistro(entry.id);
  const temOfertas = !!ofertas.lista?.length;
  // sem comércio nem recipiente não há aba: a opção de criar fica discreta no Inventário
  const abas = ROTULOS.filter(([id]) => id !== "comercio" || temOfertas || (armz.suportado === true && armz.lista.length > 0));
  const aba: Aba = escolhida && abas.some(([id]) => id === escolhida) ? escolhida : escolhida === "comercio" ? "inventario" : "identidade";
  // NPC com ficha: UMA só estrutura, a da própria ficha (cabeçalho, abas e edição dela). O Comércio entra como aba a mais nas fichas de personagem;
  // nas de criatura o inventário (com comércio e recipientes) já é uma aba da ficha.
  if (ficha) {
    const extras = tipoDeFicha(entry) === "personagem" && armz.suportado === true ? [{ id: "comercio", rotulo: "Comércio", conteudo: <div className="content npc-secao"><AbaComercioNpc armz={armz} nome={nome} ofertasAtivas={!!ofertas.lista}/><ComerciosPorOferta dados={ofertas}/></div> }] : [];
    return <NpcEmAbasContext.Provider value={true}><AcoesDoRegistroContext.Provider value={acoesRegistro ?? null}><AbasExtrasContext.Provider value={extras}>{ficha}</AbasExtrasContext.Provider></AcoesDoRegistroContext.Provider>{dialogos}</NpcEmAbasContext.Provider>;
  }
  // sem ficha: a MESMA casca da ficha de criatura (cabeçalho, navegação arredondada e região de conteúdo); só somem os indicadores e as abas mecânicas
  return <div className="content ficha auth wide ficha-jogo ficha-criatura sistema-dnd"><div className="ficha-largura">
    <section className="ficha-cabecalho" aria-label="Resumo do NPC">{cabecalho}</section>
    <nav className="ficha-subnav" aria-label={`Páginas de ${nome}`}>
      {abas.map(([id, rotulo]) => <button key={id} type="button" id={`npc-aba-${id}`} aria-current={aba === id ? "true" : undefined} className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{rotulo}</button>)}
    </nav>
    <div className="ficha-conteudo" data-aba={aba} role="region" aria-label={`Detalhes de ${nome}`}>
      {aba === "identidade" && <div className="ficha-embutida">{identidade}</div>}
      {aba === "inventario" && <div className="ficha-pilha">
        {tipoDeFicha(entry) === "personagem"
          ? <p className="muted">O inventário pessoal deste NPC está na sua ficha de personagem. <button type="button" className="btn-link" onClick={() => setAba("identidade")}>Abrir a identidade</button></p>
          : <InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent}/>}
        <OpcaoDeArmazenamento armz={armz} nome={nome} ofertasAtivas={!!ofertas.lista}/>{!temOfertas && <ComerciosPorOferta dados={ofertas}/>}</div>}
      {aba === "comercio" && <div className="ficha-pilha"><AbaComercioNpc armz={armz} nome={nome} ofertasAtivas={!!ofertas.lista}/><ComerciosPorOferta dados={ofertas}/></div>}
    </div>
  </div></div>;
}
