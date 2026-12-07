// Editor compacto de uma lista de loot (usado por criatura, recompensas gerais e recipientes). Itens do catálogo existente, personalizados ou moedas.
import { Coins, Minus, Package, Plus, ScrollText, Trash2 } from "lucide-react";
import { ImagemDoExemplar } from "./itens/ImagemDoExemplar";
import { ehItemMagico } from "./itens/identificacao";
import { raridadeRotulo, srdItem } from "./catalogue/srd-2014-items";
import { useEffect, useRef, useState } from "react";
import { PesquisaDeItens } from "./itens/PesquisaDeItens";
import { useDocumentosParaAdicionar } from "./documentos/AquisicaoDeDocumento";
import { novoId } from "./combate";
import { ROTULO_MOEDA, itemLootValido, textoLoot, type ItemLoot, type Moeda } from "./loot";
import { useBancoDeItens } from "./compendio/dadosDaCampanha";
import { SeletorBase } from "./itens/SeletorBase";
import { AtributosReais } from "./itens/Entrega";
import { baseDoItem } from "./itens/identificacao";
import { DescobertasParaLoot } from "./compendio/lootDeDescobertas";

type Tipo = "catalogo" | "personalizado" | "moeda" | "descoberta";

export function LootEditor({ itens, onChange, rotulo }: { itens: readonly ItemLoot[]; onChange: (i: ItemLoot[]) => void; rotulo: string }) {
  const titulo = `Adicionar ao tesouro: ${rotulo.replace(/^loot de /, "")}`;
  const [detalhes, setDetalhes] = useState<string>();
  const [aberto, setAberto] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aberto && !dialogo.current?.open) dialogo.current?.showModal(); }, [aberto]);
  const comDescobertas = useBancoDeItens();
  const [tipo, setTipo] = useState<Tipo>("catalogo"), [nome, setNome] = useState(""), [desc, setDesc] = useState(""), [qtd, setQtd] = useState("1"), [moeda, setMoeda] = useState<Moeda>("gp"), [erro, setErro] = useState(false);
  const documentos = useDocumentosParaAdicionar(true);
  const q = Number(qtd);
  const incluir = (i: Omit<ItemLoot, "id">) => {
    const v = itemLootValido({ id: novoId(), ...i });
    if (!v) { setErro(true); return; }
    setErro(false); onChange([...itens, v]); setNome(""); setDesc(""); setQtd("1");
  };
  const mudarQtd = (id: string, n: number) => { if (Number.isSafeInteger(n) && n >= 1 && n <= 9999) onChange(itens.map(i => (i.id === id ? { ...i, quantidade: n } : i))); };
  return <div className="loot-editor">
    {itens.length === 0 ? <p className="muted">Sem itens nem moedas.</p>
      : <ul className="loot-lista">{itens.map(i => <li key={i.id}>
        {i.itemId ? <ImagemDoExemplar itemId={i.itemId} baseItemId={i.baseItemId}/> : <span className="item-imagem" aria-hidden="true">{i.moeda ? <Coins size={16}/> : i.descobertaId ? <ScrollText size={16}/> : <Package size={16}/>}</span>}
        <span className="loot-nome">{i.itemId ? <button type="button" className="btn-link" aria-expanded={detalhes === i.id} onClick={() => setDetalhes(d => (d === i.id ? undefined : i.id))}><strong>{i.nome}</strong></button> : <strong>{i.moeda ? ROTULO_MOEDA[i.moeda] : i.nome}</strong>}{i.itemId && srdItem(i.itemId) && ehItemMagico(i.itemId) && <small className="muted"> · {raridadeRotulo(srdItem(i.itemId)!.raridade)}</small>}{i.descobertaId && <small className="muted"> · Documento (exemplar único)</small>}{i.descricao && <small className="muted"> · {i.descricao}</small>}</span>
        {!i.descobertaId && <button type="button" className="btn-secondary ini-icone" aria-label={`Diminuir ${i.nome} em ${rotulo}`} disabled={i.quantidade <= 1} onClick={() => mudarQtd(i.id, i.quantidade - 1)}><Minus size={13} aria-hidden="true"/></button>}
        <input className="loot-qtd" inputMode="numeric" disabled={!!i.descobertaId} aria-label={`Quantidade de ${i.moeda ? ROTULO_MOEDA[i.moeda] : i.nome} em ${rotulo}`} defaultValue={i.quantidade} key={i.quantidade} onBlur={e => mudarQtd(i.id, Number(e.target.value))}/>
        {!i.descobertaId && <button type="button" className="btn-secondary ini-icone" aria-label={`Aumentar ${i.nome} em ${rotulo}`} onClick={() => mudarQtd(i.id, i.quantidade + 1)}><Plus size={13} aria-hidden="true"/></button>}
        <button type="button" className="btn-secondary ini-icone" onClick={() => onChange(itens.filter(x => x.id !== i.id))} aria-label={`Remover ${textoLoot(i)} de ${rotulo}`} title="Remover"><Trash2 size={14} aria-hidden="true"/></button>
        {i.itemId && detalhes === i.id && <div className="entrega-loot"><SeletorBase itemId={i.itemId} valor={i.baseItemId ?? ""} rotulo={`Base de ${i.nome} em ${rotulo}`} vazio="Base: na entrega" onChange={base => onChange(itens.map(x => { if (x.id !== i.id) return x; const { baseItemId: _antiga, ...resto } = x; return base ? { ...resto, baseItemId: base } : resto; }))}/><AtributosReais itemId={i.itemId} baseItemId={baseDoItem(i.itemId, i.baseItemId)}/></div>}
      </li>)}</ul>}
    <button type="button" className="btn-secondary" aria-label={titulo} onClick={() => setAberto(true)}><Plus size={15} aria-hidden="true"/> Adicionar item</button>
    <dialog ref={dialogo} className="ini-dialogo loot-dialogo" aria-label={titulo} onClose={() => setAberto(false)}>{aberto && <><h3>{titulo}</h3>
      <div className="ini-form">
        <label>Tipo<select aria-label={`Tipo de item em ${rotulo}`} value={tipo} onChange={e => setTipo(e.target.value as Tipo)}><option value="catalogo">Item do catálogo</option><option value="personalizado">Item personalizado</option><option value="moeda">Moeda</option>{comDescobertas && <option value="descoberta">Documento</option>}</select></label>
        {tipo !== "descoberta" && <label>Qtd.<input inputMode="numeric" aria-label={`Quantidade a adicionar em ${rotulo}`} value={qtd} onChange={e => setQtd(e.target.value)}/></label>}
        {tipo === "descoberta" && <DescobertasParaLoot jaIncluidas={itens.flatMap(i => (i.descobertaId ? [i.descobertaId] : []))} onEscolher={(d) => incluir({ descobertaId: d.id, nome: d.title, quantidade: 1 })}/>}
        {tipo === "catalogo" && <PesquisaDeItens rotulo="Buscar item" permitido={() => true} documentos={comDescobertas ? documentos.filter(d => d.definitionId && !d.holders.length && !itens.some(i => i.descobertaId === d.entryId)) : []}
          rotuloDoBotao={n => `Adicionar ${n} do catálogo a ${rotulo}`} onAdicionar={(id, n) => incluir({ itemId: id, nome: n, quantidade: q })} onDocumento={d => incluir({ descobertaId: d.entryId, nome: d.title, quantidade: 1 })}/>}
        {tipo === "personalizado" && <><label>Nome do item<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)}/></label><label>Descrição (opcional)<input value={desc} maxLength={300} onChange={e => setDesc(e.target.value)}/></label></>}
        {tipo === "moeda" && <label>Moeda<select value={moeda} onChange={e => setMoeda(e.target.value as Moeda)}>{(Object.keys(ROTULO_MOEDA) as Moeda[]).map(m => <option key={m} value={m}>{ROTULO_MOEDA[m]}</option>)}</select></label>}
        {(tipo === "personalizado" || tipo === "moeda") && <button type="button" className="btn-secondary" onClick={() => incluir(tipo === "moeda" ? { moeda, nome: ROTULO_MOEDA[moeda], quantidade: q } : { nome, quantidade: q, descricao: desc })}><Plus size={15} aria-hidden="true"/> Incluir {tipo === "moeda" ? "moeda" : "item"}</button>}
      </div>
      {erro && <p role="alert" className="muted">Confira o nome e a quantidade (1 a 9999).</p>}
      <button type="button" className="btn-secondary" onClick={() => dialogo.current?.close()}>Concluir seleção</button>
    </>}</dialog>
  </div>;
}
