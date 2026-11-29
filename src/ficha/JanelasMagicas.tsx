/** Identificar e sintonizar (SRD 5.1, 2014): o jogador confirma que cumpriu o requisito, sem fila de aprovação.
 *  Também os ajustes do mestre na aparência de um item ainda não identificado. */
import { useState } from "react";
import { Modal } from "../ui/Modal";
import { itemDaCampanha } from "../catalogue/campanha";
import { useCampaigns } from "../CampaignsContext";
import { avisarConhecimento, useCodexApi } from "../compendio/conhecimento";
import type { InventoryEntry } from "../rules/character-domain";
import { LIMITE_SINTONIA } from "./inventarioAcoes";

function Confirmacao({ titulo, explicacao, confirmo, acao, onFazer, onFechar }: {
  titulo: string; explicacao: React.ReactNode; confirmo: string; acao: string; onFazer: () => Promise<string | null>; onFechar: () => void;
}) {
  const [cumpri, setCumpri] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const fazer = async () => {
    setOcupado(true); setErro("");
    const r = await onFazer();
    setOcupado(false);
    if (r) setErro(r); else onFechar();
  };
  return <Modal titulo={titulo} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" acoes={<>
    <button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!cumpri || ocupado} onClick={() => void fazer()}>{ocupado ? "Salvando…" : acao}</button></>}>
    {explicacao}
    <label className="cd-check"><input type="checkbox" checked={cumpri} onChange={e => setCumpri(e.target.checked)}/> {confirmo}</label>
    {erro && <p role="alert" className="notice err">{erro}</p>}
  </Modal>;
}

export function IdentificarItem({ nome, onIdentificar, onFechar }: { nome: string; onIdentificar: () => Promise<string | null>; onFechar: () => void }) {
  return <Confirmacao titulo={`Identificar ${nome}`} acao="Identificar" onFazer={onIdentificar} onFechar={onFechar}
    explicacao={<><p>Para identificar um item mágico, o personagem precisa de uma destas opções:</p>
      <ul><li>a magia <strong>Identificação</strong>; ou</li><li>um <strong>descanso curto</strong> dedicado a estudar o item, em contato com ele.</li></ul>
      <p className="muted">Ao identificar, o nome e as propriedades deste exemplar são revelados e o item passa a ser conhecido pela campanha. Outras cópias continuam sem identificação.</p></>}
    confirmo="Cumpri um dos requisitos"/>;
}

export function SintonizarItem({ nome, ativos, onSintonizar, onFechar }: { nome: string; ativos: number; onSintonizar: () => Promise<string | null>; onFechar: () => void }) {
  return <Confirmacao titulo={`Sintonizar ${nome}`} acao="Sintonizar" onFazer={onSintonizar} onFechar={onFechar}
    explicacao={<><p>A sintonização exige um <strong>descanso curto</strong> dedicado ao item, diferente do usado para identificá-lo.</p>
      <p>Alguns itens só aceitam certas criaturas (classe, raça ou alinhamento): confira a descrição antes.</p>
      <p className="muted">Itens sintonizados: {ativos} de {LIMITE_SINTONIA}. Não é possível sintonizar duas cópias do mesmo item.</p></>}
    confirmo="Cumpri o descanso curto e os requisitos do item"/>;
}

export function EditarAparencia({ item, onFechar }: { item: InventoryEntry; onFechar: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), atual = itemDaCampanha(item.itemId);
  const [nome, setNome] = useState(atual?.item.nome ?? ""), [descricao, setDescricao] = useState(atual?.descricao ?? "");
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const salvar = () => {
    if (!api?.alterarAparencia || !active) return;
    setOcupado(true); setErro("");
    void api.alterarAparencia(active.campaign.id, item.itemId, nome.trim(), descricao.trim()).then(
      () => { avisarConhecimento(); onFechar(); }, e => { setOcupado(false); setErro(e instanceof Error ? e.message : "Não foi possível salvar."); });
  };
  return <Modal titulo="Aparência do item não identificado" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" acoes={<>
    <button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!nome.trim() || ocupado} onClick={salvar}>Salvar</button></>}>
    <label>Nome aparente<input value={nome} maxLength={120} onChange={e => setNome(e.target.value)}/></label>
    <label>Descrição aparente<textarea value={descricao} maxLength={2000} onChange={e => setDescricao(e.target.value)}/></label>
    <p className="muted">É o que o jogador vê. A identidade verdadeira não muda.</p>
    {erro && <p role="alert" className="notice err">{erro}</p>}
  </Modal>;
}
