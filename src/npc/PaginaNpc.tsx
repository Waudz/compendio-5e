// Página do NPC com quatro abas internas (não abrem abas do workspace): Identidade, Ficha, Inventário e Depósitos.
// Inventário e depósitos existem com ou sem ficha; só a ficha torna o NPC elegível para a Iniciativa e os Encontros.
import { FilePlus2 } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { ComercioNpc } from "./Comercio";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";
import "./comercio.css";

/** Dentro das abas do NPC, a ficha não repete o inventário e os depósitos: eles têm abas próprias. */
export const NpcEmAbasContext = createContext(false);
export const useNpcEmAbas = () => useContext(NpcEmAbasContext);
type Aba = "identidade" | "ficha" | "inventario" | "depositos";
const ROTULOS: [Aba, string][] = [["identidade", "Identidade"], ["ficha", "Ficha"], ["inventario", "Inventário"], ["depositos", "Depósitos"]];

export function PaginaNpc({ entry, cabecalho, identidade, ficha, podeAdicionarFicha, onAdicionarFicha, onOpenContent }: {
  entry: Conhecimento; /** Nome, retrato e ações: visíveis nas quatro abas; na ficha, o retrato e o nome do cabeçalho dela são ocultados para não repetir. */ cabecalho: ReactNode; identidade: ReactNode; /** Ficha já renderizada; nulo = NPC sem ficha. */ ficha: ReactNode | null;
  podeAdicionarFicha: boolean; onAdicionarFicha: () => void; onOpenContent: (s: TabSpec) => void;
}) {
  const [escolhida, setAba] = useState<Aba | null>(null), nome = nomeDoRegistro(entry);
  const aba: Aba = escolhida ?? (ficha ? "ficha" : "identidade");   // sem escolha do mestre, abre na ficha quando ela existe
  return <div className="npc-pagina">
    {cabecalho}
    <div className="npc-abas" role="tablist" aria-label={`Páginas de ${nome}`}>
      {ROTULOS.map(([id, rotulo]) => <button key={id} type="button" role="tab" id={`npc-aba-${id}`} aria-selected={aba === id} aria-controls="npc-painel" className={aba === id ? "npc-aba ativa" : "npc-aba"} onClick={() => setAba(id)}>{rotulo}</button>)}
    </div>
    <div id="npc-painel" role="tabpanel" aria-labelledby={`npc-aba-${aba}`} className="npc-painel">
      {aba === "identidade" && identidade}
      {aba === "ficha" && (ficha ? <NpcEmAbasContext.Provider value={true}><div className="npc-ficha-sem-nome">{ficha}</div></NpcEmAbasContext.Provider> : <div className="content npc-vazio" role="status"><h2>NPC sem ficha</h2>
        <p className="muted">O inventário, os depósitos e o comércio funcionam sem ficha. Com uma ficha, {nome} também pode entrar na Iniciativa e nos Encontros.</p>
        {podeAdicionarFicha && <button type="button" className="btn-primary" onClick={onAdicionarFicha}><FilePlus2 size={15} aria-hidden="true"/> Adicionar ficha</button>}</div>)}
      {aba === "inventario" && <div className="content npc-secao">
        {tipoDeFicha(entry) === "personagem"
          ? <p className="muted">O inventário pessoal deste NPC está na sua ficha de personagem. <button type="button" className="btn-link" onClick={() => setAba("ficha")}>Abrir a ficha</button></p>
          : <InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent}/>}</div>}
      {aba === "depositos" && <div className="content npc-secao"><ComercioNpc noteId={entry.id} nome={nome}/></div>}
    </div>
  </div>;
}
