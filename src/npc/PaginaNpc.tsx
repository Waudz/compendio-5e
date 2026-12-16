// Página do NPC com abas internas (não abrem abas do workspace): Identidade, Ficha, Inventário e Comércio (só quando há comércio ou recipiente).
// Inventário e comércio existem com ou sem ficha; só a ficha torna o NPC elegível para a Iniciativa e os Encontros.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { useArmazenamentos } from "./Comercio";
import { ComercioUnificado } from "./ComerciosPorOferta";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";
import { InventarioExtraContext } from "../ficha/abasExtras";
import { AcoesDoRegistroContext, type AcoesDoRegistro } from "../ficha/acoesDoRegistro";
import "./comercio.css";

/** Dentro das abas do NPC, a ficha não repete o inventário e o comércio: eles têm abas próprias. */
export const NpcEmAbasContext = createContext(false);
export const useNpcEmAbas = () => useContext(NpcEmAbasContext);
type Aba = "identidade" | "inventario";
const ROTULOS: [Aba, string][] = [["identidade", "Sobre"], ["inventario", "Inventário"]];

export function PaginaNpc({ entry, cabecalho, identidade, ficha, onOpenContent, acoesRegistro, dialogos }: {
  /** Ações do registro para o cabeçalho único da ficha. */ acoesRegistro?: AcoesDoRegistro; /** Janelas das ações do registro (edição, posse, estado...). */ dialogos?: ReactNode;
  entry: Conhecimento; /** Nome, retrato e ações: visíveis nas quatro abas; na ficha, o retrato e o nome do cabeçalho dela são ocultados para não repetir. */ cabecalho: ReactNode; identidade: ReactNode; /** Ficha já renderizada; nulo = NPC sem ficha. */ ficha: ReactNode | null;
  onOpenContent: (s: TabSpec) => void;
}) {
  const [escolhida, setAba] = useState<Aba | null>(null), [alvoMoedas, setAlvoMoedas] = useState<HTMLElement | null>(null), nome = nomeDoRegistro(entry), armz = useArmazenamentos({ noteId: entry.id });
  const aba = escolhida ?? "identidade";
  const armazenamentos = armz.suportado === true ? <>
    <ComercioUnificado registro={entry.id} nome={nome}/>
  </> : null;
  if (ficha) {
    return <NpcEmAbasContext.Provider value={true}><AcoesDoRegistroContext.Provider value={acoesRegistro ?? null}><InventarioExtraContext.Provider value={armazenamentos}>{ficha}</InventarioExtraContext.Provider></AcoesDoRegistroContext.Provider>{dialogos}</NpcEmAbasContext.Provider>;
  }
  // sem ficha: a MESMA casca da ficha de criatura (cabeçalho, navegação arredondada e região de conteúdo); só somem os indicadores e as abas mecânicas
  return <div className="content ficha auth wide ficha-jogo ficha-criatura sistema-dnd"><div className="ficha-largura">
    <section className="ficha-cabecalho" aria-label="Resumo do NPC">{cabecalho}</section>
    <nav className="ficha-subnav" aria-label={`Páginas de ${nome}`}>
      {ROTULOS.map(([id, rotulo]) => <button key={id} type="button" id={`npc-aba-${id}`} aria-current={aba === id ? "true" : undefined} className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{rotulo}</button>)}
    </nav>
    <div className="ficha-conteudo" data-aba={aba} role="region" aria-label={`Detalhes de ${nome}`}>
      {aba === "identidade" && <div className="ficha-embutida">{identidade}</div>}
      {aba === "inventario" && <div className="ficha-pilha"><div ref={setAlvoMoedas}/>
        {tipoDeFicha(entry) === "personagem"
          ? <p className="muted">O inventário pessoal deste NPC está na sua ficha de personagem. <button type="button" className="btn-link" onClick={() => setAba("identidade")}>Abrir a identidade</button></p>
          : <details className="arm-sec" open={!armz.lista.length}><summary>Pertences pessoais</summary><InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent} moedasEm={alvoMoedas}/></details>}
        {armazenamentos}</div>}
    </div>
  </div></div>;
}
