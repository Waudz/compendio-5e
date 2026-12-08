import { useState } from "react";
import { Modal } from "./ui/Modal";
import { useAbrirEmAba } from "./abrirEmAba";
import type { RefCombate } from "./combate";
import type { ReactNode } from "react";
import { imagemDoMonstro } from "./ficha/imagensCatalogo";
import { RetratoQuadrado, type TipoRetrato } from "./RetratoCombate";

/** Identidade visual compartilhada; ações permanecem específicas de cada contexto. */
export function CriaturaIdentidade({ nome, tipo, retrato, detalhes, children, className, referencia, instancia, preservarAba = false }: { /** Preserva o combate ou encontro enquanto a ficha é consultada. */ preservarAba?: boolean; nome: string; tipo: TipoRetrato; retrato?: string | null; detalhes?: ReactNode; children?: ReactNode; className?: string; referencia?: RefCombate; instancia?: { pv?: number; pvMax?: number; ca?: number; notas?: string } }) {
  const nav = useAbrirEmAba();
  const [aberta, setAberta] = useState(false);
  const fichaDaInstancia = referencia?.tipo === "monstro" && instancia;
  const spec = referencia ? { kind: referencia.tipo === "personagem" ? "ficha" as const : referencia.tipo === "npc" ? "npc" as const : "monstro" as const, ref: referencia.id, title: nome } : null;
  const imagem = retrato ?? (referencia?.tipo === "monstro" ? imagemDoMonstro(referencia.id) : null);
  return <><RetratoQuadrado src={imagem} tipo={tipo} tamanho={44}/><div className={className ?? "ini-nome"}>{(fichaDaInstancia || (spec && nav.disponivel)) ? <button type="button" className="btn-link criatura-ficha" onClick={e=>{if(fichaDaInstancia) { setAberta(true); return; } if(spec && !nav.aoClicar(e,spec))(preservarAba ? (spec.kind === "monstro" ? nav.aoLado : nav.abrir) : nav.navegar)(spec);}} onAuxClick={e=>{ if(spec && !fichaDaInstancia) nav.aoBotaoDoMeio(e,spec); }} onContextMenu={e=>{ if(spec && !fichaDaInstancia) nav.aoClicarDireito(e,spec); }} aria-label={`Abrir ficha completa de ${nome}`}><strong>{nome}</strong></button> : <strong>{nome}</strong>}{detalhes && <small>{detalhes}</small>}{children}</div>
    {aberta && fichaDaInstancia && <Modal titulo={`Ficha de ${nome}`} onFechar={() => setAberta(false)}>
      <dl className="enc-editar-numeros">
        {fichaDaInstancia.pvMax !== undefined && <div><dt>PV</dt><dd>{fichaDaInstancia.pv ?? fichaDaInstancia.pvMax}/{fichaDaInstancia.pvMax}</dd></div>}
        {fichaDaInstancia.ca !== undefined && <div><dt>CA</dt><dd>{fichaDaInstancia.ca}</dd></div>}
      </dl>
      {fichaDaInstancia.notas && <p>{fichaDaInstancia.notas}</p>}
      {spec && nav.disponivel && <button type="button" className="btn-link" onClick={() => { setAberta(false); nav.abrir({ ...spec, title: undefined }); }}>Consultar criatura-base no Bestiário</button>}
    </Modal>}
  </>;
}
