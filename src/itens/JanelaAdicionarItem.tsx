/** A mesma janela de busca para adicionar itens (e documentos) em qualquer inventário do mestre: NPC, comércio e recipiente. */
import type { Documento } from "../compendio/conhecimento";
import { Modal } from "../ui/Modal";
import { PesquisaDeItens } from "./PesquisaDeItens";

export function JanelaAdicionarItem({ titulo = "Adicionar item", nomeDoCampo = "Adicionar item do catálogo", documentos = [], onAdicionar, onDocumento, onFechar }: {
  titulo?: string; nomeDoCampo?: string; documentos?: Documento[]; onAdicionar: (id: string, nome: string) => void; onDocumento?: (d: Documento) => void; onFechar: () => void;
}) {
  return <Modal titulo={titulo} onFechar={onFechar} sistema="sistema-dnd" largura={560}>
    <PesquisaDeItens rotulo="Adicionar item ou documento" nomeDoCampo={nomeDoCampo} autoFocus={!window.matchMedia?.("(max-width:700px)").matches} permitido={() => true}
      documentos={documentos} rotuloDoBotao={n => `Adicionar ${n}`} onAdicionar={onAdicionar} onDocumento={onDocumento}/>
  </Modal>;
}
