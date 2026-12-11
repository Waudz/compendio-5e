/** Seção recolhível "Personalizar exemplar", a mesma na adição, na entrega e na edição posterior pelo mestre. */
import { useEffect, useState } from "react";
import { useCodexApi } from "../compendio/conhecimento";
import { srdItem, srdItemsCatalogue } from "../catalogue/srd-2014-items";
import { itemDaCampanha } from "../catalogue/campanha";
import { Modal } from "../ui/Modal";
import { EscolherImagemDoExemplar } from "./GaleriaDoItem";
import { ehItemMagico, nomeIdentificado } from "./identificacao";
import { descricaoGravada, descricaoSubstituta, LIMITE_DE_DESCRICAO, nomeGravado, type Personalizacao } from "./personalizacao";

const descricaoOriginal = (id: string) => itemDaCampanha(id)?.descricao ?? srdItemsCatalogue().definitions.find(d => d.ref.id === id)?.description ?? "";

export function PersonalizarExemplar({ itemId, baseItemId, valor, onChange, comImagem = true, rotulo = "", aberto = false }: {
  itemId: string; baseItemId?: string; valor: Personalizacao; onChange: (v: Personalizacao) => void; /** A entrega já tem o próprio seletor de imagem. */ comImagem?: boolean; rotulo?: string; aberto?: boolean;
}) {
  const nome = nomeIdentificado(itemId, baseItemId) ?? srdItem(itemId)?.nome ?? itemId, original = descricaoOriginal(itemId);
  // descrição longa não cabe no exemplar: o campo começa vazio e a original continua valendo
  const inicial = original.length <= LIMITE_DE_DESCRICAO ? original : "";
  const [digitadoNome, setNome] = useState(valor.customName ?? nome), [digitada, setDigitada] = useState(descricaoSubstituta(valor.description) ?? inicial);
  const mudar = (n: string, d: string) => { setNome(n); setDigitada(d); onChange({ ...valor, customName: nomeGravado(n, nome), description: descricaoGravada(d, inicial) }); };
  return <details className="entrega-secao personalizar-exemplar" open={aberto || undefined}><summary>Personalizar exemplar{rotulo && <span className="sr-only"> {rotulo}</span>}</summary>
    <label>Nome do exemplar<input value={digitadoNome} maxLength={120} onChange={e => mudar(e.target.value, digitada)}/></label>
    <label>Descrição do exemplar<textarea rows={3} value={digitada} maxLength={LIMITE_DE_DESCRICAO} placeholder={inicial ? "" : "Vazio mantém a descrição original"} onChange={e => mudar(digitadoNome, e.target.value)}/></label>
    {comImagem && <EscolherImagemDoExemplar galeria={itemId} nome={nome} valor={valor.imageId} onChange={imageId => onChange({ ...valor, imageId })}/>}
    <button type="button" className="btn-link" disabled={!valor.customName && !valor.description && !valor.imageId} onClick={() => { setNome(nome); setDigitada(inicial); onChange({}); }}>Restaurar o original</button>
  </details>;
}

/** Edição posterior, só do mestre: vale para este exemplar. */
/** "Requer sintonização" deste exemplar: começa com o valor da definição e pode ser ligada ou desligada. */
export function OpcaoDeSintonia({ itemId, valor, onChange }: { itemId: string; valor?: boolean; onChange: (v: boolean | undefined) => void }) {
  const padrao = !!srdItem(itemId)?.sintonia;
  return <label className="cd-check"><input type="checkbox" checked={valor ?? padrao} onChange={e => onChange(e.target.checked === padrao ? undefined : e.target.checked)}/> Requer sintonização</label>;
}

/** A opção só aparece quando o banco já respeita a exigência por exemplar (migração 0054). */
export function useSintoniaPorExemplar(): boolean {
  const api = useCodexApi(), [ok, setOk] = useState(false);
  useEffect(() => { let vivo = true; void api?.sintoniaPorExemplar?.().then(v => { if (vivo) setOk(v); }, () => {}); return () => { vivo = false; }; }, [api]);
  return ok;
}

export function JanelaPersonalizar({ item, onSalvar, onFechar }: { item: { itemId: string; baseItemId?: string } & Personalizacao; onSalvar: (v: Personalizacao) => void; onFechar: () => void }) {
  const [valor, setValor] = useState<Personalizacao>({ customName: typeof item.customName === "string" ? item.customName : undefined, description: typeof item.description === "string" ? item.description : undefined, imageId: item.imageId , sintonia: item.sintonia });
  const sintonizavel = useSintoniaPorExemplar();
  return <Modal titulo="Personalizar exemplar" onFechar={onFechar} sistema="sistema-dnd" largura={520}
    acoes={<button type="button" className="btn-primary" onClick={() => onSalvar(valor)}>Salvar</button>}>
    <div className="personalizar-janela"><PersonalizarExemplar aberto itemId={item.itemId} baseItemId={item.baseItemId} valor={valor} onChange={setValor}/>
      {sintonizavel && ehItemMagico(item.itemId) && <OpcaoDeSintonia itemId={item.itemId} valor={valor.sintonia} onChange={sintonia => setValor(v => ({ ...v, sintonia }))}/>}</div>
  </Modal>;
}

/** Aplica a escolha ao exemplar; campo restaurado sai do registro (uma nota comum que já existia é mantida). */
export function comPersonalizacao<T extends { customName?: unknown; description?: unknown; imageId?: string; sintonia?: boolean }>(i: T, v: Personalizacao): T {
  const novo = { ...i };
  if (v.customName) novo.customName = v.customName; else delete novo.customName;
  if (v.description) novo.description = v.description; else if (descricaoSubstituta(novo.description) != null) delete novo.description;
  if (v.imageId) novo.imageId = v.imageId; else delete novo.imageId;
  if (v.sintonia !== undefined) novo.sintonia = v.sintonia; else delete novo.sintonia;
  return novo;
}

/** A entrega pelo catálogo e os tesouros só levam nome e descrição próprios depois da migração 0053. */
export function useExemplarPersonalizavel(): boolean {
  const api = useCodexApi(), [ok, setOk] = useState(false);
  useEffect(() => { let vivo = true; void api?.exemplarPersonalizavel?.().then(v => { if (vivo) setOk(v); }, () => {}); return () => { vivo = false; }; }, [api]);
  return ok;
}
