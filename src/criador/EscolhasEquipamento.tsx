// Etapa de equipamentos: escolhas em linguagem natural, consulta do item pelo mesmo componente do Compêndio e o que começa equipado.
import { Check, Info } from "lucide-react";
import { useState } from "react";
import type { CharacterDraft } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { DetalheItem } from "../compendio/DetalheItem";
import { imagemDoItem } from "../ficha/imagensCatalogo";
import { infoDoItem } from "../ficha/infoItem";
import { RetratoQuadrado } from "../RetratoCombate";
import { Modal } from "../ui/Modal";
import { alternarEquipado, alternativaEscolhida, chaveDaVaga, maosOcupadas, rotuloCategoria, rotuloDaAlternativa, tipoEquipavel } from "./equipamentoInicial";
import { canonicalItem2014, decide2014, equipment2014, equipmentCategory2014, equipmentRequirement2014, label2014, selected2014, statistics2014 } from "./regras-2014";


export function LinhaItemInicial({ itemId, quantidade = 1, nome, onConsultar, onAlterar }: { itemId: string; quantidade?: number; nome?: string; onConsultar: (id: string) => void; onAlterar?: () => void }) {
  const item = srdItem(itemId), titulo = nome ?? item?.nome ?? itemId;
  return <li className="item-inicial">
    <button type="button" className="item-inicial-consulta" onClick={() => onConsultar(itemId)} disabled={!item} title="Consultar item">
      <RetratoQuadrado src={imagemDoItem(itemId)} tipo="avulso" tamanho={40}/>
      <span className="item-inicial-texto"><strong>{titulo}{quantidade > 1 ? ` ×${quantidade}` : ""}</strong><small>{infoDoItem(itemId).join(" · ")}</small></span>
      {item && <Info size={14} aria-hidden="true"/>}
    </button>
    {onAlterar && <button type="button" className="link" onClick={onAlterar} aria-label={`Alterar ${titulo}`}>Alterar</button>}
  </li>;
}

export function ConsultaDeItem({ itemId, onFechar }: { itemId: string; onFechar: () => void }) {
  const item = srdItem(itemId);
  if (!item) return null;
  return <Modal titulo={item.nome} onFechar={onFechar} largura={520} sistema="sistema-dnd"><DetalheItem item={item} onOpenContent={() => {}} personalizado/></Modal>;
}

function EscolherDaCategoria({ categoria, atual, onEscolher, onFechar }: { categoria: string; atual: string; onEscolher: (id: string) => void; onFechar: () => void }) {
  const [busca, setBusca] = useState(""), [consulta, setConsulta] = useState<string | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const opcoes = equipmentCategory2014(categoria)
    .map(id => ({ id, nome: srdItem(id)?.nome ?? id }))
    .filter(o => o.nome.toLocaleLowerCase("pt-BR").includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return <Modal titulo={`Escolher ${rotuloCategoria(categoria).replace(/^uma? /, "")}`} onFechar={onFechar} largura={600} sistema="sistema-dnd">
    <input type="search" className="escolha-item-busca" aria-label="Pesquisar item" placeholder="Pesquisar..." value={busca} onChange={e => setBusca(e.target.value)}/>
    <ul className="escolha-item-lista">{opcoes.map(o => <li key={o.id} className={"item-inicial" + (o.id === atual ? " escolhido" : "")}>
      <button type="button" className="item-inicial-consulta" aria-pressed={o.id === atual} onClick={() => onEscolher(o.id)}>
        <RetratoQuadrado src={imagemDoItem(o.id)} tipo="avulso" tamanho={40}/>
        <span className="item-inicial-texto"><strong>{o.nome}</strong><small>{infoDoItem(o.id).join(" · ")}</small></span>
        {o.id === atual && <Check size={16} aria-hidden="true"/>}
      </button>
      <button type="button" className="icon-btn" aria-label={`Consultar ${o.nome}`} onClick={() => setConsulta(o.id)}><Info size={15} aria-hidden="true"/></button>
    </li>)}</ul>
    {!opcoes.length && <p className="muted">Nada encontrado.</p>}
    {consulta && <ConsultaDeItem itemId={consulta} onFechar={() => setConsulta(null)}/>}
  </Modal>;
}

/** Escolhas da classe: tudo continua visível e editável até a criação terminar. */
export function EscolhasDeEquipamento({ draft, onChange }: { draft: CharacterDraft; onChange: (d: CharacterDraft) => void }) {
  const config = equipment2014(draft);
  const [consulta, setConsulta] = useState<string | null>(null);
  const [vaga, setVaga] = useState<{ chave: string; categoria: string } | null>(null);
  const definir = (id: string, valor: string) => onChange(decide2014(draft, id, [valor]));
  const vagas = (grupo: number, parte: number, categoria: string, quantas: number) => Array.from({ length: quantas }, (_, n) => {
    const chave = chaveDaVaga(grupo, parte, n), escolhido = selected2014(draft, chave)[0];
    return escolhido
      ? <LinhaItemInicial key={chave} itemId={escolhido} onConsultar={setConsulta} onAlterar={() => setVaga({ chave, categoria })}/>
      : <li key={chave}><button type="button" className="item-inicial-vazio" onClick={() => setVaga({ chave, categoria })}>Escolher {rotuloCategoria(categoria)}</button></li>;
  });
  return <section className="equipamento-inicial" aria-label="Equipamento inicial da classe">
    <h3>{label2014(draft.classId)}</h3>
    {config.startingEquipment.length > 0 && <ul className="itens-iniciais" aria-label="Itens garantidos">
      {config.startingEquipment.flatMap((c, i) => c.item
        ? [<LinhaItemInicial key={i} itemId={canonicalItem2014(c.item) ?? ""} quantidade={c.quantity ?? 1} onConsultar={setConsulta}/>]
        : vagas(-1, i, c.category!, c.count ?? 1))}
    </ul>}
    {config.startingChoices.map((grupo, i) => {
      const escolhida = alternativaEscolhida(draft, i), opcao = grupo.options[escolhida] ?? grupo.options[0];
      const titulo = `Escolha ${i + 1} de ${config.startingChoices.length}`;
      return <fieldset key={i} className="alternativas-iniciais">
        <legend className="sr-only">{titulo}</legend>
        {grupo.options.map((o, n) => {
          const permitida = equipmentRequirement2014(draft, o.requires);
          return <label key={n} className="alternativa-inicial">
            <input type="radio" name={`equipamento-${draft.id}-${i}`} checked={escolhida === n} disabled={!permitida} onChange={() => definir("equipment-" + i, String(n))}/>
            <span>{rotuloDaAlternativa(o.items)}{!permitida && <small> (exige proficiência)</small>}</span>
          </label>;
        })}
        <ul className="itens-iniciais">{opcao.items.flatMap((c, j) => c.item
          ? [<LinhaItemInicial key={j} itemId={canonicalItem2014(c.item) ?? ""} quantidade={c.quantity ?? 1} onConsultar={setConsulta}/>]
          : vagas(i, j, c.category!, c.count ?? 1))}</ul>
      </fieldset>;
    })}
    {vaga && <EscolherDaCategoria categoria={vaga.categoria} atual={selected2014(draft, vaga.chave)[0] ?? ""} onFechar={() => setVaga(null)} onEscolher={id => { definir(vaga.chave, id); setVaga(null); }}/>}
    {consulta && <ConsultaDeItem itemId={consulta} onFechar={() => setConsulta(null)}/>}
  </section>;
}

/** Recebido não é equipado: aqui se escolhe o que o personagem já está usando. */
export function ComecarEquipado({ draft, onChange }: { draft: CharacterDraft; onChange: (d: CharacterDraft) => void }) {
  const [erro, setErro] = useState("");
  const itens = draft.inventory.filter(i => tipoEquipavel(i.itemId));
  if (!itens.length) return null;
  const ca = statistics2014({ ...draft, name: draft.name.trim() || "Sem nome" }).ac;
  return <section className="equipamento-inicial" aria-label="Começar equipado">
    <h3>Começar equipado</h3>
    <ul className="itens-iniciais">{itens.map(i => { const nome = i.customName ?? srdItem(i.itemId)?.nome ?? i.itemId;
      return <li key={i.id} className={"item-inicial" + (i.equipped ? " escolhido" : "")}>
        <label className="item-inicial-equipar">
          <RetratoQuadrado src={imagemDoItem(i.itemId)} tipo="avulso" tamanho={40}/>
          <span className="item-inicial-texto"><strong>{nome}</strong><small>{infoDoItem(i.itemId).join(" · ")}</small></span>
          <input type="checkbox" aria-label={nome} checked={!!i.equipped} onChange={() => { const r = alternarEquipado(draft, i.id); setErro(r.erro ?? ""); if (!r.erro) onChange(r.draft); }}/>
        </label>
      </li>; })}</ul>
    {erro && <p className="notice err" role="alert">{erro}</p>}
    <dl className="equipado-totais"><div><dt>CA inicial</dt><dd>{ca}</dd></div><div><dt>Mãos ocupadas</dt><dd>{maosOcupadas(draft)}/2</dd></div></dl>
  </section>;
}
