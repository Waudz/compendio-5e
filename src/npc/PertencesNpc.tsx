// Tudo o que um NPC possui, com ou sem ficha: inventário pessoal, comércio e recipientes. Só o mestre.
import type { Conhecimento } from "../compendio/conhecimento";
import { nomeDoRegistro } from "../rules/nome-exibicao";
import type { TabSpec } from "../workspace";
import { GrupoNaFicha } from "../grupo/InventarioDoGrupo";
import { ComercioUnificado } from "./ComerciosPorOferta";
import { InventarioNpc } from "./InventarioNpc";
import { tipoDeFicha } from "./estado";

export function PertencesNpc({ entry, onOpenContent }: { entry: Conhecimento; onOpenContent: (s: TabSpec) => void }) {
  const nome = nomeDoRegistro(entry);
  return <>
    {tipoDeFicha(entry) === "personagem"
      ? <p className="muted">O inventário pessoal está na ficha de personagem.</p>
      : <InventarioNpc noteId={entry.id} nome={nome} onOpenContent={onOpenContent}/>}

    {tipoDeFicha(entry) !== "personagem" && entry.fields?.companion === "sim" && <GrupoNaFicha personagemId={entry.id} onOpenContent={onOpenContent}/>}
    <ComercioUnificado registro={entry.id} nome={nome}/>
  </>;
}
