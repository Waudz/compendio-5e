// Tudo o que um NPC possui, com ou sem ficha: inventário pessoal, comércio e recipientes. Só o mestre.
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { PainelDeArmazenamentos, OpcaoDeArmazenamento, useArmazenamentos } from "./Comercio";
import { useOfertasDoRegistro } from "./ComerciosPorOferta";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";

export function PertencesNpc({ entry, onOpenContent }: { entry: Conhecimento; onOpenContent: (s: TabSpec) => void }) {
  const nome = nomeDoRegistro(entry), armz = useArmazenamentos({ noteId: entry.id });
  const ofertas = useOfertasDoRegistro(entry.id);
  return <>
    {tipoDeFicha(entry) === "personagem"
      ? <p className="muted">O inventário pessoal está na ficha de personagem.</p>
      : <InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent}/>}

    <OpcaoDeArmazenamento armz={armz} nome={nome} ofertasAtivas={!!ofertas.lista}/>
    <PainelDeArmazenamentos armz={armz} finalidade="deposito" nome={nome}/>
  </>;
}
