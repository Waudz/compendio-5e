import {useDenominacoesDaCampanha} from './RegistrosContext';
// Editor compacto de uma lista de loot (usado por criatura, recompensas gerais e recipientes). Itens do catálogo existente, personalizados ou moedas.
import { Plus, Settings2, Trash2 } from "lucide-react";
import { ImagemDoTesouro } from "./itens/ImagemDoExemplar";
import { JanelaAdicionarItem } from "./itens/JanelaAdicionarItem";
import { Passo } from "./itens/Movimentacao";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { ehItemMagico } from "./itens/identificacao";
import { raridadeRotulo, srdItem } from "./catalogue/srd-2014-items";
import { useEffect, useRef, useState } from "react";
import { PesquisaDeItens } from "./itens/PesquisaDeItens";
import { useExemplarPersonalizavel } from "./itens/PersonalizarExemplar";
import { useDocumentosParaAdicionar } from "./documentos/AquisicaoDeDocumento";
import { novoId } from "./combate";
import { TESTES_DE_COLHEITA } from "./lootTabela";
import { ROTULO_MOEDA, cdValida, itemLootValido, textoLoot, type ItemLoot, type Moeda } from "./loot";
import { useBancoDeItens } from "./compendio/dadosDaCampanha";
import { SeletorBase } from "./itens/SeletorBase";
import { AtributosReais } from "./itens/Entrega";
import { baseDoItem } from "./itens/identificacao";
import { DescobertasParaLoot } from "./compendio/lootDeDescobertas";

type Tipo = "catalogo" | "personalizado" | "moeda" | "descoberta";

export function LootEditor({ itens, onChange, rotulo, modo = "completo", permiteCD = false }: { permiteCD?: boolean; modo?: "completo" | "adicionar" | "editar"; itens: readonly ItemLoot[]; onChange: (i: ItemLoot[]) => void; rotulo: string }) {
  const {ativas,lista:denominacoes}=useDenominacoesDaCampanha();
  const titulo = `Adicionar ao tesouro: ${rotulo.replace(/^loot de /, "")}`;
  const [detalhes, setDetalhes] = useState<string>();
  const personalizavel = useExemplarPersonalizavel();
  const [aberto, setAberto] = useState(false), [lote, setLote] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aberto && !dialogo.current?.open) dialogo.current?.showModal(); }, [aberto]);
  const comDescobertas = useBancoDeItens();
  const [tipo, setTipo] = useState<Tipo>("catalogo"), [nome, setNome] = useState(""), [desc, setDesc] = useState(""), [qtd, setQtd] = useState("1"), [moeda, setMoeda] = useState<Moeda>("gp"), [erro, setErro] = useState(false);
  const [cd, setCD] = useState("");
  const documentos = useDocumentosParaAdicionar(true);
  const q = Number(qtd);
  const incluir = (i: Omit<ItemLoot, "id">) => {
    if(i.moeda&&!ativas.includes(i.moeda)){setErro(true);return;}
    const v = itemLootValido({ id: novoId(), ...i, ...(permiteCD && !i.moeda && cd ? { cd: Number(cd) } : {}) });
    if (!v) { setErro(true); return; }
    setErro(false); onChange([...itens, v]); setNome(""); setDesc(""); setQtd("1"); setCD("");
  };
  const moedas = itens.filter((i): i is ItemLoot & { moeda: Moeda } => !!i.moeda);
  const lista = (modo === "completo" ? itens.filter(i => !i.moeda) : itens).filter(i=>!i.moeda||ativas.includes(i.moeda));
  const ajustarMoeda = (moeda: Moeda, total: number) => {
    if (!Number.isSafeInteger(total) || total < 0 || total > 9999) return;
    let falta = total;
    const novos = itens.flatMap(i => {
      if (i.moeda !== moeda) return [i];
      const quantidade = Math.min(falta, i.quantidade);
      falta -= quantidade;
      return quantidade ? [{ ...i, quantidade }] : [];
    });
    if (falta) novos.push({ id: novoId(), nome: ROTULO_MOEDA[moeda], moeda, quantidade: falta });
    onChange(novos);
  };
  const mudarQtd = (id: string, n: number) => { if (Number.isSafeInteger(n) && n >= 1 && n <= 9999) onChange(itens.map(i => (i.id === id ? { ...i, quantidade: n } : i))); };
  return <div className="loot-editor">
    {modo !== "adicionar" && (lista.length === 0 ? <p className="muted">Nenhum item.</p>
      : <ul className="loot-config-lista" aria-label="Itens configurados">{lista.map(i => <li key={i.id} className="loot-config-item">
        <div className="loot-config-identidade"><ImagemDoTesouro linha={i}/><div>
          <strong>{i.moeda ? ROTULO_MOEDA[i.moeda] : i.nome}</strong>
          {i.itemId && srdItem(i.itemId) && ehItemMagico(i.itemId) && <small>{raridadeRotulo(srdItem(i.itemId)!.raridade)}</small>}
          {i.descricao && <small>{i.descricao}</small>}
        </div></div>
        <div className="loot-config-controles">
          {i.descobertaId ? <span>1 documento</span> : <Passo valor={i.quantidade} min={1} max={9999}
            rotulo={`Quantidade de ${i.moeda ? ROTULO_MOEDA[i.moeda] : i.nome} em ${rotulo}`} onChange={n => mudarQtd(i.id, n)}/>}
          {permiteCD && !i.moeda && <label className="loot-config-cd">Teste<select aria-label={`Teste de ${i.nome}`} value={i.teste ?? ""} onChange={e => onChange(itens.map(x => x.id === i.id ? { ...x, teste: e.target.value || undefined } : x))}><option value="">Escolher teste</option>{(i.teste && !TESTES_DE_COLHEITA.includes(i.teste) ? [i.teste, ...TESTES_DE_COLHEITA] : TESTES_DE_COLHEITA).map(t => <option key={t} value={t}>{t}</option>)}</select></label>}
          {permiteCD && !i.moeda && <label className="loot-config-cd">CD<input type="number" min={1} max={40} placeholder="—"
            aria-label={`CD de ${i.nome}`} value={i.cd ?? ""} onChange={e => {
              const valor = e.target.valueAsNumber;
              onChange(itens.map(x => x.id === i.id ? { ...x, cd: cdValida(valor) ? valor : undefined } : x));
            }}/></label>}
        </div>
        <MenuDeAcoes rotulo={`Ações de ${i.nome}`} acoes={[
          ...(i.itemId ? [{ rotulo: "Detalhes do item", icone: Settings2, acao: () => setDetalhes(d => d === i.id ? undefined : i.id) }] : []),
          { rotulo: `Remover ${textoLoot(i)} de ${rotulo}`, icone: Trash2, perigo: true, acao: () => onChange(itens.filter(x => x.id !== i.id)) },
        ]}/>
        {i.itemId && detalhes === i.id && <div className="entrega-loot loot-config-detalhes"><SeletorBase itemId={i.itemId} valor={i.baseItemId ?? ""} rotulo={`Base de ${i.nome} em ${rotulo}`} vazio="Base: na entrega" onChange={base => onChange(itens.map(x => x.id === i.id ? { ...x, baseItemId: base || undefined } : x))}/><AtributosReais itemId={i.itemId} baseItemId={baseDoItem(i.itemId, i.baseItemId)}/></div>}
      </li>)}</ul>)}
    {permiteCD && modo !== "adicionar" && itens.some(i => !i.moeda) && <p className="muted loot-cd-ajuda">CD vazia libera o item sem teste de obtenção.</p>}
    {modo === "completo" && <section className="loot-config-moedas" aria-label="Moedas do tesouro">
      <h4>Moedas</h4>
      <div className="enc-editar-numeros">{([["cp", "PC"], ["sp", "PP"], ["ep", "PE"], ["gp", "PO"], ["pp", "PL"]] as const).filter(([moeda])=>ativas.includes(moeda)).map(([moeda, sigla]) => {
        const total = moedas.filter(i => i.moeda === moeda).reduce((n, i) => n + i.quantidade, 0);
        return <label key={moeda}>{sigla}<input type="number" inputMode="numeric" min={0} max={9999} aria-label={`Moedas do tesouro em ${sigla}`}
          key={total} defaultValue={total} onBlur={e => {
            if (e.target.valueAsNumber !== total) ajustarMoeda(moeda, e.target.valueAsNumber);
          }}/></label>;
      })}</div>
    </section>}
    {modo !== "editar" && <div className="loot-config-acoes">
      <button type="button" className="btn-secondary" onClick={() => setLote(true)}><Plus size={15} aria-hidden="true"/> Selecionar itens do catálogo</button>
      <button type="button" className="btn-link" aria-label={titulo} onClick={() => setAberto(true)}>Item avulso, moeda ou documento</button>
    </div>}
    {lote && <JanelaAdicionarItem titulo={`Itens do catálogo para ${rotulo}`} permiteCD={permiteCD} personalizavel={personalizavel} onFechar={() => setLote(false)}
      onAdicionar={async selecionados => {
        const novos = selecionados.flatMap(({ quantity, customName, description, ...item }) => {
          const valido = itemLootValido({ ...item, ...(customName ? { nome: customName, apelido: customName } : {}), ...(description ? { descricao: description } : {}), quantidade: quantity, id: novoId() });
          return valido ? [valido] : [];
        });
        if (novos.length !== selecionados.length) return false;
        onChange([...itens, ...novos]); return true;
      }}/>}
    <dialog ref={dialogo} className="ini-dialogo loot-dialogo" aria-label={titulo} onClose={() => setAberto(false)}>{aberto && <><h3>{titulo}</h3>
      <div className="ini-form">
        <label>Tipo<select aria-label={`Tipo de item em ${rotulo}`} value={tipo} onChange={e => setTipo(e.target.value as Tipo)}><option value="catalogo">Item do catálogo</option><option value="personalizado">Item personalizado</option><option value="moeda">Moeda</option>{comDescobertas && <option value="descoberta">Documento</option>}</select></label>
        {tipo !== "descoberta" && <label>Qtd.<input inputMode="numeric" aria-label={`Quantidade a adicionar em ${rotulo}`} value={qtd} onChange={e => setQtd(e.target.value)}/></label>}
        {permiteCD && tipo !== "moeda" && <label>CD (opcional)<input type="number" min={1} max={40} value={cd} onChange={e => setCD(e.target.value)}/></label>}
        {tipo === "descoberta" && <DescobertasParaLoot jaIncluidas={itens.flatMap(i => (i.descobertaId ? [i.descobertaId] : []))} onEscolher={(d) => incluir({ descobertaId: d.id, nome: d.title, quantidade: 1 })}/>}
        {tipo === "catalogo" && <PesquisaDeItens rotulo="Buscar item" permitido={() => true} documentos={comDescobertas ? documentos.filter(d => d.definitionId && !d.holders.length && !itens.some(i => i.descobertaId === d.entryId)) : []}
          rotuloDoBotao={n => `Adicionar ${n} do catálogo a ${rotulo}`} onAdicionar={(id, n) => incluir({ itemId: id, nome: n, quantidade: q })} onDocumento={d => incluir({ descobertaId: d.entryId, nome: d.title, quantidade: 1 })}/>}
        {tipo === "personalizado" && <><label>Nome do item<input value={nome} maxLength={80} onChange={e => setNome(e.target.value)}/></label><label>Descrição (opcional)<input value={desc} maxLength={300} onChange={e => setDesc(e.target.value)}/></label></>}
        {tipo === "moeda" && <label>Moeda<select value={moeda} onChange={e => setMoeda(e.target.value as Moeda)}>{(denominacoes.map(m=>m.chave) as Moeda[]).map(m => <option key={m} value={m}>{ROTULO_MOEDA[m]}</option>)}</select></label>}
        {(tipo === "personalizado" || tipo === "moeda") && <button type="button" className="btn-secondary" onClick={() => incluir(tipo === "moeda" ? { moeda, nome: ROTULO_MOEDA[moeda], quantidade: q } : { nome, quantidade: q, descricao: desc })}><Plus size={15} aria-hidden="true"/> Incluir {tipo === "moeda" ? "moeda" : "item"}</button>}
      </div>
      {erro && <p role="alert" className="muted">Confira o nome, a quantidade e a CD (1 a 40).</p>}
      <button type="button" className="btn-secondary" onClick={() => dialogo.current?.close()}>Concluir seleção</button>
    </>}</dialog>
  </div>;
}
