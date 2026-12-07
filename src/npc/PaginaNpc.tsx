// Página do NPC com abas internas (não abrem abas do workspace): Identidade, Ficha, Inventário e Comércio (só quando há comércio ou recipiente).
// Inventário e comércio existem com ou sem ficha; só a ficha torna o NPC elegível para a Iniciativa e os Encontros.
import { FilePlus2 } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { AbaComercioNpc, OpcaoDeArmazenamento, useArmazenamentos } from "./Comercio";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";
import { AbasExtrasContext } from "../ficha/abasExtras";
import "./comercio.css";

/** Dentro das abas do NPC, a ficha não repete o inventário e o comércio: eles têm abas próprias. */
export const NpcEmAbasContext = createContext(false);
export const useNpcEmAbas = () => useContext(NpcEmAbasContext);
type Aba = "identidade" | "ficha" | "inventario" | "comercio";
const ROTULOS: [Aba, string][] = [["identidade", "Identidade"], ["ficha", "Ficha"], ["inventario", "Inventário"], ["comercio", "Comércio"]];

export function PaginaNpc({ entry, cabecalho, identidade, ficha, podeAdicionarFicha, onAdicionarFicha, onOpenContent }: {
  entry: Conhecimento; /** Nome, retrato e ações: visíveis nas quatro abas; na ficha, o retrato e o nome do cabeçalho dela são ocultados para não repetir. */ cabecalho: ReactNode; identidade: ReactNode; /** Ficha já renderizada; nulo = NPC sem ficha. */ ficha: ReactNode | null;
  podeAdicionarFicha: boolean; onAdicionarFicha: () => void; onOpenContent: (s: TabSpec) => void;
}) {
  const [escolhida, setAba] = useState<Aba | null>(null), nome = nomeDoRegistro(entry), armz = useArmazenamentos({ noteId: entry.id });
  // sem comércio nem recipiente não há aba: a opção de criar fica discreta no Inventário
  const abas = ROTULOS.filter(([id]) => id !== "comercio" || (armz.suportado === true && armz.lista.length > 0));
  const aba: Aba = escolhida && abas.some(([id]) => id === escolhida) ? escolhida : escolhida === "comercio" ? "inventario" : ficha ? "ficha" : "identidade";   // sem escolha do mestre, abre na ficha quando ela existe
  // NPC com ficha: UMA só estrutura, a da própria ficha (cabeçalho, abas e edição dela). O Comércio entra como aba a mais nas fichas de personagem;
  // nas de criatura o inventário (com comércio e recipientes) já é uma aba da ficha.
  if (ficha) {
    const extras = tipoDeFicha(entry) === "personagem" && armz.suportado === true ? [{ id: "comercio", rotulo: "Comércio", conteudo: <div className="content npc-secao"><AbaComercioNpc armz={armz} nome={nome}/></div> }] : [];
    return <NpcEmAbasContext.Provider value={true}><AbasExtrasContext.Provider value={extras}>{ficha}</AbasExtrasContext.Provider></NpcEmAbasContext.Provider>;
  }
  return <div className="npc-pagina">
    {cabecalho}
    <nav className="ficha-subnav npc-abas" aria-label={`Páginas de ${nome}`}>
      {abas.map(([id, rotulo]) => <button key={id} type="button" id={`npc-aba-${id}`} aria-current={aba === id ? "true" : undefined} className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{rotulo}</button>)}
    </nav>
    <div id="npc-painel" role="tabpanel" aria-labelledby={`npc-aba-${aba}`} className="npc-painel">
      {aba === "identidade" && identidade}
      {aba === "ficha" && (ficha ? <NpcEmAbasContext.Provider value={true}><div className="npc-ficha-sem-nome">{ficha}</div></NpcEmAbasContext.Provider> : <div className="content npc-vazio" role="status"><h2>NPC sem ficha</h2>
        <p className="muted">O inventário e o comércio funcionam sem ficha. Com uma ficha, {nome} também pode entrar na Iniciativa e nos Encontros.</p>
        {podeAdicionarFicha && <button type="button" className="btn-primary" onClick={onAdicionarFicha}><FilePlus2 size={15} aria-hidden="true"/> Adicionar ficha</button>}</div>)}
      {aba === "inventario" && <div className="content npc-secao">
        {tipoDeFicha(entry) === "personagem"
          ? <p className="muted">O inventário pessoal deste NPC está na sua ficha de personagem. <button type="button" className="btn-link" onClick={() => setAba("ficha")}>Abrir a ficha</button></p>
          : <InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent}/>}
        <OpcaoDeArmazenamento armz={armz} nome={nome}/></div>}
      {aba === "comercio" && <div className="content npc-secao"><AbaComercioNpc armz={armz} nome={nome}/></div>}
    </div>
  </div>;
}
