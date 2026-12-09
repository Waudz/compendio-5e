/** Seleção de itens e documentos compartilhada por NPCs e armazenamentos. */
import { useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { EditorDefinicao, definicaoEmBranco } from "../compendio/EditorDefinicao";
import { useCodexApi, type Documento } from "../compendio/conhecimento";
import type { Definicao } from "../compendio/definicoes";
import { Modal } from "../ui/Modal";
import { ImagemDoExemplar } from "./ImagemDoExemplar";
import { Passo } from "./Movimentacao";
import { PesquisaDeItens } from "./PesquisaDeItens";
import { SeletorBase } from "./SeletorBase";
import { baseDoItem, precisaDeBase } from "./identificacao";

export type ItemParaAdicionar = { itemId: string; nome: string; quantity: number; baseItemId?: string; cd?: number };

export function JanelaAdicionarItem({ titulo = "Adicionar item", nomeDoCampo = "Adicionar item do catálogo", documentos = [], permiteCD = false, onAdicionar, onDocumento, onFechar }: {
  titulo?: string; nomeDoCampo?: string; documentos?: Documento[]; permiteCD?: boolean; onAdicionar: (itens: ItemParaAdicionar[]) => Promise<boolean>;
  onDocumento?: (d: Documento) => void; onFechar: () => void;
}) {
  const { active } = useCampaigns();
  const api = useCodexApi();
  const [novo, setNovo] = useState<Definicao>();
  const criar = (nome: string) => {
    const branco = definicaoEmBranco("item");
    if (branco.kind === "item") setNovo({ ...branco, nome, item: { ...branco.item, nome } });
  };
  const [itens, setItens] = useState<ItemParaAdicionar[]>([]), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(false);
  const incluir = (itemId: string, nome: string) => setItens(atuais => atuais.some(i => i.itemId === itemId)
    ? atuais : [...atuais, { itemId, nome, quantity: 1, baseItemId: baseDoItem(itemId) }]);
  const ajustar = (id: string, campos: Partial<ItemParaAdicionar>) => setItens(atuais => atuais.map(i => i.itemId === id ? { ...i, ...campos } : i));
  const confirmar = async () => {
    setOcupado(true);
    setErro(false);
    try {
      if (await onAdicionar(itens)) onFechar();
      else setErro(true);
    } catch { setErro(true); }
    finally { setOcupado(false); }
  };
  return <><Modal titulo={titulo} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={880}
    acoes={<button type="button" className="btn-primary" disabled={ocupado || !itens.length || itens.some(i => precisaDeBase(i.itemId, i.baseItemId))}
      onClick={() => void confirmar()}>Adicionar selecionados ({itens.length})</button>}>
    <fieldset disabled={ocupado} className="selecao-inventario">
      <PesquisaDeItens rotulo="Adicionar item ou documento" nomeDoCampo={nomeDoCampo} autoFocus={!window.matchMedia?.("(max-width:700px)").matches}
        permitido={() => true} documentos={documentos} rotuloDoBotao={n => `Selecionar ${n}`} onAdicionar={incluir} onDocumento={onDocumento}
        onCriarItem={active?.role === "mestre" && api?.saveDefinition ? criar : undefined}/>
      <section className="selecao-inventario-painel" aria-label="Itens selecionados"><h3>Selecionados ({itens.length})</h3>
      {!itens.length && <p className="muted">Nada selecionado. Escolha itens no catálogo ao lado; quantidade e CD ficam aqui.</p>}
      {!!itens.length && <ul className="mov-tabela itens-selecionados" aria-label="Itens selecionados">
        {itens.map(i => <li key={i.itemId}>
          <div className="mov-linha">
            <span className="mov-nome"><ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId}/><strong>{i.nome}</strong></span>
            <span className="mov-qtd"><Passo valor={i.quantity} min={1} max={9999} rotulo={`Quantidade de ${i.nome}`} onChange={quantity => ajustar(i.itemId, { quantity })}/></span>
            {permiteCD && <label className="loot-config-cd">CD<input type="number" min={1} max={40}
              aria-label={`CD de ${i.nome}`} value={i.cd ?? ""} onChange={e => {
                const cd = e.target.valueAsNumber;
                ajustar(i.itemId, { cd: Number.isInteger(cd) && cd >= 1 && cd <= 40 ? cd : undefined });
              }}/></label>}
            <button type="button" className="btn-link mov-remover" aria-label={`Retirar ${i.nome} da seleção`} onClick={() => setItens(atuais => atuais.filter(x => x.itemId !== i.itemId))}>×</button>
          </div>
          {precisaDeBase(i.itemId) && <SeletorBase itemId={i.itemId} valor={i.baseItemId ?? ""} rotulo={`Base de ${i.nome}`} onChange={baseItemId => ajustar(i.itemId, { baseItemId })}/>}
        </li>)}
      </ul>}
      </section>
      {erro && <p role="alert">Não foi possível salvar os itens. A seleção continua disponível.</p>}
    </fieldset>
  </Modal>
    {novo && <EditorDefinicao inicial={novo} titulo="Criar item personalizado" onFechar={() => setNovo(undefined)}
      onSalvo={(id, _registro, definicao) => { incluir(id, definicao.nome); setNovo(undefined); }}/>}
  </>;
}
