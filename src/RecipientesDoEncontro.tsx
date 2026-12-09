import { useConfirmar } from "./ui/Confirmar";
// Recipientes do próprio encontro: cartões compactos (ícone pelo tipo, CDs de referência, resumo do tesouro) e uma só janela de edição.
import { Archive, Box, Copy, Cylinder, Eye, Package, Pencil, Share2, ShoppingBag, Trash2, Vault, type LucideIcon, Skull } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";
import { CartaoRecipiente } from "./CartaoRecipiente";
import { resumoCompacto } from "./CriaturasEncontro";
import { DistribuirContext } from "./tesouroDoEncontro";
import { AndamentoLoot } from "./LootEncontro";
import type { ColetaDoEncontro } from "./compendio/lootDeDescobertas";
import { novoId, type Encontro } from "./combate";
import { LootEditor } from "./LootEditor";
import { ImagemDoTesouro } from "./itens/ImagemDoExemplar";
import { resumoDoTesouro, textoLoot, type ItemLoot, ROTULO_RECIPIENTE, semDescobertas, TIPOS_DE_RECIPIENTE, type Recipiente, type TipoDeRecipiente } from "./loot";
import { Modal } from "./ui/Modal";
import { FichaDeRecipiente } from "./ui/FichaDeRecipiente";
import { LinhaDeInventario } from "./itens/CartaoDoExemplar";
import { JanelaDoExemplar } from "./itens/JanelaDoExemplar";
import { CampoRetrato } from "./criador/CampoRetrato";
import { RetratoQuadrado } from "./RetratoCombate";
import { useCampaigns } from "./CampaignsContext";
import { RodapeFormulario } from "./ui/RodapeFormulario";

const ICONE: Record<TipoDeRecipiente, LucideIcon> = { bau: Box, armario: Archive, cofre: Vault, saco: ShoppingBag, barril: Cylinder, caixa: Package, cadaver: Skull, outro: Package };
export const cdsDoRecipiente = (r: Recipiente) => [r.cdDescobrir && `Descobrir CD ${r.cdDescobrir}`, r.cdAbrir && `Abrir CD ${r.cdAbrir}`].filter(Boolean).join(" · ");

function Janela({ inicial, novo, onSalvar, onFechar }: { inicial: Recipiente; novo: boolean; onSalvar: (r: Recipiente) => void; onFechar: () => void }) {
  const [r, setR] = useState(inicial), [descobrir, setDescobrir] = useState(inicial.cdDescobrir ? String(inicial.cdDescobrir) : ""), [abrir, setAbrir] = useState(inicial.cdAbrir ? String(inicial.cdAbrir) : "");
  const cd = (t: string) => { const n = Number(t); return !t.trim() ? undefined : Number.isSafeInteger(n) && n >= 1 && n <= 40 ? n : null; };
  const d = cd(descobrir), a = cd(abrir), ok = !!r.nome.trim() && d !== null && a !== null;
  const Icone = ICONE[r.tipo ?? "bau"], campanha = useCampaigns().active?.campaign.id;
  const salvar = () => { if (!ok) return; const { cdDescobrir: _d, cdAbrir: _a, descricao, ...resto } = r; void _d; void _a;
    onSalvar({ ...resto, nome: r.nome.trim(), ...(descricao?.trim() ? { descricao: descricao.trim() } : {}), ...(d ? { cdDescobrir: d } : {}), ...(a ? { cdAbrir: a } : {}) }); };
  return <Modal titulo={novo ? "Novo recipiente" : "Editar recipiente"} onFechar={onFechar} sistema="sistema-dnd" largura={600}>
    <div className="rec-form">
      <span className="rec-icone" aria-hidden="true"><RetratoQuadrado src={r.imagem} icone={Icone} tamanho={48}/></span>
      <label>Nome<input value={r.nome} maxLength={60} autoFocus={novo} onChange={e => setR({ ...r, nome: e.target.value })}/></label>
      <label>Tipo<select value={r.tipo ?? "bau"} onChange={e => setR({ ...r, tipo: e.target.value as TipoDeRecipiente })}>{TIPOS_DE_RECIPIENTE.map(t => <option key={t} value={t}>{ROTULO_RECIPIENTE[t]}</option>)}</select></label>
      <label>CD para descobrir<input inputMode="numeric" placeholder="Opcional" value={descobrir} onChange={e => setDescobrir(e.target.value)}/></label>
      <label>CD para abrir<input inputMode="numeric" placeholder="Opcional" value={abrir} onChange={e => setAbrir(e.target.value)}/></label>
      {campanha && <div className="rec-largo"><CampoRetrato rotulo="Imagem do recipiente" valor={r.imagem ?? ""} campaignId={campanha} onChange={v => setR(x => { const { imagem: _i, ...resto } = x; void _i; return v ? { ...resto, imagem: v } : resto; })}/></div>}
      <label className="rec-largo">Descrição (opcional)<textarea rows={2} maxLength={300} value={r.descricao ?? ""} onChange={e => setR({ ...r, descricao: e.target.value })}/></label>
    </div>
    {(d === null || a === null) && <p role="alert" className="muted">As CDs vão de 1 a 40.</p>}
    <h4>Tesouro <small className="muted">{resumoDoTesouro(r.itens)}</small></h4>
    <LootEditor rotulo={r.nome.trim() || "recipiente"} itens={r.itens} onChange={itens => setR(x => ({ ...x, itens }))}/>
    <RodapeFormulario onSalvar={salvar} onCancelar={onFechar} podeSalvar={ok}/>
  </Modal>;
}

/** Inventário de um recipiente preparado: as mesmas linhas de inventário dos demais, com imagem, quantidade e consulta do item pelo nome ou imagem. */
function ItemPreparado({ i }: { i: ItemLoot }) {
  const [vendo, setVendo] = useState(false);
  return <><LinhaDeInventario nome={i.nome} imagem={<ImagemDoTesouro linha={i}/>} acoes={[]} onAbrir={() => setVendo(true)}>
    <span><span className="item-quantidade">×{i.quantidade}</span>{i.cd !== undefined ? ` · CD ${i.cd}` : ""}{i.descobertaId ? " · Documento" : ""}</span>
    {i.descricao && <span>{i.descricao}</span>}
  </LinhaDeInventario>
  {vendo && (i.itemId && !i.descobertaId
    ? <JanelaDoExemplar item={{ id: i.id, itemId: i.itemId, baseItemId: i.baseItemId, quantity: i.quantidade, customName: i.nome, description: i.descricao }} nome={i.nome} acoes={[]} onFechar={() => setVendo(false)}/>
    : <Modal titulo={i.nome} onFechar={() => setVendo(false)} largura={480} sistema="sistema-dnd"><div className="janela-exemplar"><ImagemDoTesouro linha={i}/>{i.descricao && <p>{i.descricao}</p>}<p>Quantidade: {i.quantidade}{i.cd !== undefined ? ` · CD ${i.cd}` : ""}</p></div></Modal>)}</>;
}
function InventarioPreparado({ r }: { r: Recipiente }) {
  const moedas = r.itens.filter(i => i.moeda), itens = r.itens.filter(i => !i.moeda);
  return <div className="ficha-pilha">
    {moedas.length > 0 && <section aria-label="Moedas"><h4>Moedas</h4><p className="rec-moedas">{moedas.map(i => textoLoot(i)).join(" · ")}</p></section>}
    <section aria-label="Inventário"><h4>Itens · {itens.length} {itens.length === 1 ? "registro" : "registros"}</h4>
      {!itens.length ? <p className="muted">Sem itens.</p> : <ul className="ficha-itens lista">{itens.map(i => <ItemPreparado key={i.id} i={i}/>)}</ul>}</section>
  </div>;
}

export function ListaDeRecipientes({ enc, salvar, criando, onCriado, vinculados, coleta }: { coleta?: ColetaDoEncontro; enc: Encontro; salvar: (e: Encontro) => void; criando: boolean; onCriado: () => void; /** Cartões dos recipientes vinculados, na mesma lista. */ vinculados?: ReactNode }) {
  const [editando, setEditando] = useState<string>(), [vendo, setVendo] = useState<string>(), [confirmar, pedir] = useConfirmar(), distribuir = useContext(DistribuirContext);
  const lista = enc.recipientes ?? [], alvo = lista.find(r => r.id === editando), visto = lista.find(r => r.id === vendo);
  const gravar = (recipientes: Recipiente[]) => salvar({ ...enc, recipientes });
  return <>
    {confirmar}
    {lista.length === 0 && !enc.armazenamentos?.length && <p className="muted">Nenhum recipiente.</p>}
    <ul className="enc-criaturas">{lista.map(r => { const Icone = ICONE[r.tipo ?? "bau"], cds = cdsDoRecipiente(r);
      return <CartaoRecipiente key={r.id} nome={r.nome} tipo={[ROTULO_RECIPIENTE[r.tipo ?? "bau"], cds].filter(Boolean).join(" · ")} descricao={r.descricao} imagem={r.imagem} icone={Icone}
        resumo={resumoCompacto(r.itens)} origem={`r:${r.id}`} onConsultar={() => setVendo(r.id)} acoes={[
          { rotulo: "Consultar", icone: Eye, acao: () => setVendo(r.id) },
          ...(distribuir ? [{ rotulo: "Distribuir tesouro", icone: Share2, acao: () => distribuir([`r:${r.id}`]) }] : []),
          { rotulo: "Editar", icone: Pencil, acao: () => setEditando(r.id) },
          // a cópia não leva documentos: cada um é um exemplar único
          { rotulo: "Duplicar", icone: Copy, acao: () => gravar([...lista, { ...r, id: novoId(), nome: `${r.nome} (cópia)`.slice(0, 60), itens: semDescobertas(r.itens).map(i => ({ ...i, id: novoId() })) }]) },
          { rotulo: "Remover", icone: Trash2, perigo: true, separa: true, acao: () => pedir({ titulo: "Remover recipiente", texto: `Remover o recipiente "${r.nome}" e os itens configurados nele? O que já foi distribuído continua registrado.`, acao: "Remover", perigo: true, fazer: () => gravar(lista.filter(x => x.id !== r.id)) }) },
        ]}/>; })}{vinculados}</ul>
    {visto && <FichaDeRecipiente nome={visto.nome} tipo={ROTULO_RECIPIENTE[visto.tipo ?? "bau"]} descricao={visto.descricao} resumo={resumoCompacto(visto.itens)}
      imagem={<RetratoQuadrado src={visto.imagem} icone={ICONE[visto.tipo ?? "bau"]} tamanho={56} ampliar={visto.nome}/>}
      campos={[...(cdsDoRecipiente(visto) ? [["Descoberta e abertura", cdsDoRecipiente(visto)] as [string, ReactNode]] : []), ["Origem", "Preparado neste encontro"]]}
      inventario={<><InventarioPreparado r={visto}/>{!distribuir && enc.atual && <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta} semTitulo filtro={l => l.origem.tipo === "recipiente" && l.origem.recipienteId === visto.id}/>}</>}
      notas={visto.notas ?? ""} onNotas={texto => gravar(lista.map(x => { if (x.id !== visto.id) return x; const { notas: _n, ...resto } = x; void _n; return texto ? { ...resto, notas: texto } : resto; }))}
      onFechar={() => setVendo(undefined)}
      acoes={<button type="button" className="btn-secondary" onClick={() => { setVendo(undefined); setEditando(visto.id); }}><Pencil size={14} aria-hidden="true"/> Editar</button>}
      rodape={distribuir ? <button type="button" className="btn-primary" onClick={() => { setVendo(undefined); distribuir([`r:${visto.id}`]); }}><Share2 size={14} aria-hidden="true"/> Distribuir tesouro</button> : undefined}/>}
    {criando && <Janela novo inicial={{ id: novoId(), nome: "", tipo: "bau", itens: [] }} onFechar={onCriado} onSalvar={r => { gravar([...lista, r]); onCriado(); }}/>}
    {alvo && <Janela novo={false} inicial={alvo} onFechar={() => setEditando(undefined)} onSalvar={r => { gravar(lista.map(x => (x.id === r.id ? r : x))); setEditando(undefined); }}/>}
  </>;
}
