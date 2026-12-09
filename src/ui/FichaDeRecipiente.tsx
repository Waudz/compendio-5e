// A ÚNICA ficha de recipiente do Compêndio (Encontros, Iniciativa, NPCs, Locais e Comércios): cabeçalho com imagem e tipo, três abas
// (Identidade, Inventário e Notas) e rodapé contextual. O contexto só fornece os dados, o inventário compartilhado e as ações.
import { useState, type ReactNode } from "react";
import { Modal } from "./Modal";
import { NotasDoMestre } from "./NotasDoMestre";
import { CabecalhoFicha } from "../ficha/CabecalhoFicha";

type Aba = "identidade" | "inventario" | "notas";

export function FichaDeRecipiente({ nome, imagem, tipo, descricao, campos = [], resumo, inventario, notas, onNotas, onFechar, acoes, rodape, largura = 860, abaInicial = "inventario" }: {
  nome: string; /** Imagem ou ícone (nó já resolvido). */ imagem: ReactNode; tipo: string; descricao?: string;
  /** Linhas da aba Identidade: vínculos, localização, requisitos de descoberta e abertura. */ campos?: [string, ReactNode][]; resumo?: string;
  /** Inventário compartilhado do contexto (o mesmo componente dos personagens e NPCs). */ inventario: ReactNode;
  /** Notas privadas do mestre; sem esta propriedade a aba não aparece (o recipiente ainda não guarda notas). */ notas?: string; onNotas?: (t: string) => void;
  onFechar: () => void; /** Menu de reticências e botões de edição, no cabeçalho. */ acoes?: ReactNode; /** Rodapé contextual (ex.: Distribuir tesouro). */ rodape?: ReactNode; largura?: number; abaInicial?: Aba;
}) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  const abas: [Aba, string][] = [["identidade", "Identidade"], ["inventario", "Inventário"], ...(notas !== undefined ? [["notas", "Notas"] as [Aba, string]] : [])];
  // o mesmo cabeçalho de identidade das fichas de personagens, NPCs e criaturas
  const cabecalho = <div className="ficha-recip-topo"><CabecalhoFicha nome={nome} retrato={imagem} linhas={<p className="ficha-linha-origem">{[tipo, resumo].filter(Boolean).join(" · ")}</p>} acoes={acoes}/></div>;
  return <Modal titulo={nome} onFechar={onFechar} largura={largura} sistema="sistema-dnd" acoes={rodape} cabecalho={cabecalho} alturaFixa>
    <div className="ficha-recipiente">
      <div className="ficha-subnav" role="tablist" aria-label={`Abas de ${nome}`}>
        {abas.map(([id, r]) => <button key={id} type="button" role="tab" id={`rec-aba-${id}`} aria-selected={aba === id} aria-controls={`rec-painel-${id}`} className={aba === id ? "active" : ""} onClick={() => setAba(id)}>{r}</button>)}
      </div>
      <div role="tabpanel" id="rec-painel-identidade" aria-labelledby="rec-aba-identidade" hidden={aba !== "identidade"}>
        {descricao ? <p>{descricao}</p> : <p className="muted">Sem descrição.</p>}
        {campos.length > 0 && <dl className="ficha-recip-campos">{campos.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>}
      </div>
      <div role="tabpanel" id="rec-painel-inventario" aria-labelledby="rec-aba-inventario" hidden={aba !== "inventario"}>{inventario}</div>
      {notas !== undefined && <div role="tabpanel" id="rec-painel-notas" aria-labelledby="rec-aba-notas" hidden={aba !== "notas"}><NotasDoMestre texto={notas} onSalvar={onNotas}/></div>}
    </div>
  </Modal>;
}
