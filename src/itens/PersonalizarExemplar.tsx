/** Seção recolhível "Personalizar exemplar", a mesma na adição, na entrega e na edição posterior pelo mestre. */
import { useEffect, useState } from "react";
import { useCodexApi } from "../compendio/conhecimento";
import { srdItem, srdItemsCatalogue } from "../catalogue/srd-2014-items";
import { itemDaCampanha, useVersaoCatalogo } from "../catalogue/campanha";
import { Modal } from "../ui/Modal";
import { EscolherImagemDoExemplar } from "./GaleriaDoItem";
import { PropriedadesDoItem, useItemComPropriedades, useLimiteDeDescricao } from "./PropriedadesDoItem";
import { nomeIdentificado } from "./identificacao";
import { comVariacao, descricaoGravada, descricaoSubstituta, nomeGravado, type Personalizacao } from "./personalizacao";

const descricaoOriginal = (id: string) => itemDaCampanha(id)?.descricao ?? srdItemsCatalogue().definitions.find(d => d.ref.id === id)?.description ?? "";

export function PersonalizarExemplar({ itemId, baseItemId, valor, onChange, comImagem = true, escolherVariacao = true, rotulo = "", aberto = false }: {
  itemId: string; baseItemId?: string; valor: Personalizacao; onChange: (v: Personalizacao) => void; /** A entrega já tem o próprio seletor de imagem. */ comImagem?: boolean; escolherVariacao?: boolean; rotulo?: string; aberto?: boolean;
}) {
  useVersaoCatalogo();
  const limite = useLimiteDeDescricao();
  const variacoes = itemId.startsWith("unid-") || itemDaCampanha(itemId)?.mascara ? [] : itemDaCampanha(itemId)?.variacoes ?? [];
  const nome = nomeIdentificado(itemId, baseItemId) ?? srdItem(itemId)?.nome ?? itemId, original = descricaoOriginal(itemId);
  // descrição longa não cabe no exemplar: o campo começa vazio e a original continua valendo
  const inicial = original.length <= limite ? original : "";
  const [digitadoNome, setNome] = useState(valor.customName ?? nome), [digitada, setDigitada] = useState(descricaoSubstituta(valor.description) ?? inicial);
  const [variacao, setVariacao] = useState("");
  const mudar = (n: string, d: string) => { setVariacao(""); setNome(n); setDigitada(d); onChange({ ...valor, customName: nomeGravado(n, nome), description: descricaoGravada(d, inicial) }); };
  return <details className="entrega-secao personalizar-exemplar" open={aberto || undefined}><summary>Personalizar exemplar{rotulo && <span className="sr-only"> {rotulo}</span>}</summary>
    {escolherVariacao && variacoes.length > 0 && <label>Aparência cadastrada<select value={variacao} onChange={e => {
      const id = e.target.value;
      const escolhida = variacoes.find(v => v.id === id);
      const pronta = comVariacao(valor, escolhida);
      setVariacao(id); setNome(pronta.customName ?? nome); setDigitada(descricaoSubstituta(pronta.description) ?? inicial); onChange(pronta);
    }}>
      <option value="">Selecionar variação…</option>
      {variacoes.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
    </select></label>}
    <label>Nome do exemplar<input value={digitadoNome} maxLength={120} onChange={e => mudar(e.target.value, digitada)}/></label>
    <label>Descrição do exemplar<textarea className="campo-longo" rows={5} value={digitada} maxLength={limite} placeholder={inicial ? "" : "Vazio mantém a descrição original"} onChange={e => mudar(digitadoNome, e.target.value)}/></label>
    {comImagem && <EscolherImagemDoExemplar galeria={itemId} nome={nome} valor={valor.imageId} onChange={imageId => onChange({ ...valor, imageId })}/>}
    <button type="button" className="btn-link" disabled={!valor.customName && !valor.description && !valor.imageId} onClick={() => { setVariacao(""); setNome(nome); setDigitada(inicial); onChange(comVariacao(valor)); }}>Restaurar o original</button>
  </details>;
}

/** Edição posterior, só do mestre: vale para este exemplar. */
export function JanelaPersonalizar({ item, onSalvar, onFechar }: { item: { itemId: string; baseItemId?: string } & Personalizacao; onSalvar: (v: Personalizacao) => void; onFechar: () => void }) {
  const [valor, setValor] = useState<Personalizacao>({ customName: typeof item.customName === "string" ? item.customName : undefined, description: typeof item.description === "string" ? item.description : undefined, imageId: item.imageId , sintonia: item.sintonia, raridade: item.raridade, efeitos: item.efeitos });
  const completo = useItemComPropriedades();
  return <Modal titulo="Personalizar exemplar" onFechar={onFechar} sistema="sistema-dnd" largura={520}
    acoes={<button type="button" className="btn-primary" onClick={() => onSalvar(valor)}>Salvar</button>}>
    <div className="personalizar-janela"><PersonalizarExemplar aberto itemId={item.itemId} baseItemId={item.baseItemId} valor={valor} onChange={setValor}/>
      {completo && <PropriedadesDoItem itemId={item.itemId} valor={valor} onChange={p => setValor(v => ({ ...v, sintonia: p.sintonia, raridade: p.raridade, efeitos: p.efeitos }))}/>}</div>
  </Modal>;
}

/** Aplica a escolha ao exemplar; campo restaurado sai do registro (uma nota comum que já existia é mantida). */
export function comPersonalizacao<T extends { customName?: unknown; description?: unknown; imageId?: string; sintonia?: boolean; raridade?: Personalizacao["raridade"]; efeitos?: string }>(i: T, v: Personalizacao): T {
  const novo = { ...i };
  if (v.customName) novo.customName = v.customName; else delete novo.customName;
  if (v.description) novo.description = v.description; else if (descricaoSubstituta(novo.description) != null) delete novo.description;
  if (v.imageId) novo.imageId = v.imageId; else delete novo.imageId;
  if (v.sintonia !== undefined) novo.sintonia = v.sintonia; else delete novo.sintonia;
  if (v.raridade) novo.raridade = v.raridade; else delete novo.raridade;
  if (v.efeitos) novo.efeitos = v.efeitos; else delete novo.efeitos;
  return novo;
}

/** A entrega pelo catálogo e os tesouros só levam nome e descrição próprios depois da migração 0053. */
export function useExemplarPersonalizavel(): boolean {
  const api = useCodexApi(), [ok, setOk] = useState(false);
  useEffect(() => { let vivo = true; void api?.exemplarPersonalizavel?.().then(v => { if (vivo) setOk(v); }, () => {}); return () => { vivo = false; }; }, [api]);
  return ok;
}
