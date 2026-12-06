// Criaturas de um encontro: cada uma é um indivíduo (id, nome, PV, CA, loot, notas). Cartão compacto com menu, seleção em lote
// e envio à Iniciativa com os modificadores. Só edita o próprio encontro; o Bestiário nunca é alterado.
import { Copy, Dices, FileText, Gift, Pencil, Plus, Split, Swords, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { adicionarCriaturas, adicionarParticipante, duplicarParticipante, editarParticipante, editarVarios, instanciasParaEnviar, lootEmVarios, removerParticipante, removerVarios, rolarD20, separarGrupo, textoRolagem, type Encontro, type ParticipanteEncontro, type RefCombate } from "./combate";
import { monstroPorId } from "./catalogue/contratos";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { CriaturaIdentidade } from "./CriaturaIdentidade";
import { numero, SeletorMonstro } from "./CombateCompartilhado";
import { LootEditor } from "./LootEditor";
import { SeletorNpc, type NpcEscolhido } from "./npc/SeletorNpc";
import { useAbrirEmAba } from "./abrirEmAba";
import { Modal } from "./ui/Modal";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import type { ItemLoot } from "./loot";

type Salvar = (e: Encontro) => void;
type Dialogo = { tipo: "editar" | "loot" | "enviar" | "lote-pv" | "lote-loot"; ids: string[] } | null;
const tipoDe = (p: ParticipanteEncontro) => (p.ref?.tipo === "monstro" ? "monstro" : p.ref ? "npc" : "avulso");

function EditarCriatura({ enc, p, salvar, onFechar }: { enc: Encontro; p: ParticipanteEncontro; salvar: Salvar; onFechar: () => void }) {
  const [f, setF] = useState({ nome: p.nome, pv: p.pv ? String(p.pv) : "", ca: p.ca ? String(p.ca) : "", notas: p.notas ?? "" }), [erro, setErro] = useState(false);
  const gravar = () => {
    const pv = f.pv.trim() ? numero(f.pv) : null, ca = f.ca.trim() ? numero(f.ca) : null;
    const novo = pv === undefined || ca === undefined ? enc : editarParticipante(enc, p.id, { nome: f.nome, pv, ca, notas: f.notas });
    if (novo === enc) { setErro(true); return; }
    salvar(novo); onFechar();
  };
  return <Modal titulo={`Editar criatura ${p.nome}`} onFechar={onFechar} sistema="sistema-dnd" acoes={<button type="button" className="btn-primary" onClick={gravar}>Salvar criatura</button>}>
    <label>Nome<input value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} maxLength={60}/></label>
    <label>PV<input inputMode="numeric" value={f.pv} onChange={e => setF({ ...f, pv: e.target.value })}/></label>
    <label>CA<input inputMode="numeric" value={f.ca} onChange={e => setF({ ...f, ca: e.target.value })}/></label>
    <label>Notas<textarea rows={3} maxLength={500} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })}/></label>
    {erro && <p role="alert" className="muted">Confira os valores: nome preenchido, PV e CA positivos (CA até 40).</p>}
    {p.ref?.tipo === "monstro" && <p className="muted">Esta é uma cópia só deste encontro; o Bestiário não é alterado.</p>}
  </Modal>;
}

function LootDaCriatura({ enc, p, salvar, onFechar }: { enc: Encontro; p: ParticipanteEncontro; salvar: Salvar; onFechar: () => void }) {
  return <Modal titulo={`Loot de ${p.nome}`} onFechar={onFechar} sistema="sistema-dnd" largura={560}>
    <LootEditor rotulo={`loot de ${p.nome}`} itens={p.loot ?? []} onChange={loot => salvar({ ...enc, participantes: enc.participantes.map(x => { if (x.id !== p.id) return x; const { loot: _l, ...resto } = x; void _l; return loot.length ? { ...resto, loot } : resto; }) })}/>
  </Modal>;
}

function LoteDePv({ enc, ids, salvar, onFechar }: { enc: Encontro; ids: string[]; salvar: Salvar; onFechar: () => void }) {
  const [pv, setPv] = useState(""), [ca, setCa] = useState(""), [erro, setErro] = useState(false);
  const gravar = () => {
    const v = pv.trim() ? numero(pv) : undefined, c = ca.trim() ? numero(ca) : undefined;
    if ((pv.trim() && v === undefined) || (ca.trim() && c === undefined) || (!pv.trim() && !ca.trim())) { setErro(true); return; }
    const novo = editarVarios(enc, ids, { ...(v !== undefined ? { pv: v } : {}), ...(c !== undefined ? { ca: c } : {}) });
    if (novo === enc) { setErro(true); return; }
    salvar(novo); onFechar();
  };
  return <Modal titulo={`PV e CA de ${ids.length} criaturas`} onFechar={onFechar} sistema="sistema-dnd" acoes={<button type="button" className="btn-primary" onClick={gravar}>Aplicar</button>}>
    <p className="muted">Campos vazios não mudam.</p>
    <label>PV de cada<input inputMode="numeric" value={pv} onChange={e => setPv(e.target.value)}/></label>
    <label>CA<input inputMode="numeric" value={ca} onChange={e => setCa(e.target.value)}/></label>
    {erro && <p role="alert" className="muted">Informe valores positivos (CA até 40).</p>}
  </Modal>;
}

function LoteDeLoot({ enc, ids, salvar, onFechar }: { enc: Encontro; ids: string[]; salvar: Salvar; onFechar: () => void }) {
  const [itens, setItens] = useState<ItemLoot[]>([]);
  return <Modal titulo={`Loot para ${ids.length} criaturas`} onFechar={onFechar} sistema="sistema-dnd" largura={560}
    acoes={<><button type="button" className="btn-secondary" disabled={!itens.length} onClick={() => { salvar(lootEmVarios(enc, ids, itens, true)); onFechar(); }}>Substituir o loot de cada uma</button>
      <button type="button" className="btn-primary" disabled={!itens.length} onClick={() => { salvar(lootEmVarios(enc, ids, itens)); onFechar(); }}>Acrescentar a cada uma</button></>}>
    <LootEditor rotulo="loot do lote" itens={itens} onChange={setItens}/>
  </Modal>;
}

/** Iniciativa de quem vai ao combate: total manual, rolar um ou todos e ajustar antes de confirmar. Quem já está no combate não aparece. */
function EnviarAIniciativa({ enc, ids, enviar, onFechar }: { enc: Encontro; ids: string[]; enviar: (e: Encontro) => void; onFechar: () => void }) {
  const candidatos = useMemo(() => instanciasParaEnviar({ ...enc, selecao: undefined }).filter(c => ids.includes(c.participanteId)), [enc, ids]);
  const [mods, setMods] = useState<Record<string, string>>({}), [totais, setTotais] = useState<Record<string, string>>({}), [rolagens, setRolagens] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    void Promise.all(candidatos.filter(c => c.ref?.tipo === "monstro").map(async c => [c.criaturaId, (await monstroPorId(c.ref!.id)) as Monstro | undefined] as const)).then(r => {
      if (vivo) setMods(antes => ({ ...Object.fromEntries(r.filter(([, m]) => m).map(([id, m]) => [id, String(Math.floor((m!.atributos.dex - 10) / 2))])), ...antes }));
    });
    return () => { vivo = false; };
  }, [candidatos]);
  const mod = (id: string) => { const n = Number(mods[id] ?? 0); return Number.isFinite(n) ? Math.trunc(n) : 0; };
  const rolar = (id: string) => { const r = rolarD20(mod(id)); setTotais(t => ({ ...t, [id]: String(r.total) })); setRolagens(t => ({ ...t, [id]: textoRolagem(r) })); };
  const confirmar = () => {
    const iniciativas = Object.fromEntries(candidatos.flatMap(c => { const t = totais[c.criaturaId]?.trim(); return t && Number.isFinite(Number(t)) ? [[c.criaturaId, Number(t)] as const] : []; }));
    enviar({ ...enc, selecao: candidatos.map(c => c.criaturaId), iniciativas }); onFechar();
  };
  return <Modal titulo="Enviar à Iniciativa" onFechar={onFechar} sistema="sistema-dnd" largura={560}
    acoes={<><button type="button" className="btn-secondary" disabled={!candidatos.length} onClick={() => candidatos.forEach(c => rolar(c.criaturaId))}><Dices size={14} aria-hidden="true"/> Rolar todos</button>
      <button type="button" className="btn-primary" disabled={!candidatos.length} onClick={confirmar}><Swords size={14} aria-hidden="true"/> Enviar {candidatos.length} ao combate</button></>}>
    {!candidatos.length ? <p className="muted">Nenhuma criatura disponível: quem já está no combate ou foi derrotado não entra de novo.</p>
      : <ul className="enc-envio">{candidatos.map(c => <li key={c.criaturaId}>
        <strong>{c.nome}</strong>
        <label>Modificador<input type="number" inputMode="numeric" aria-label={`Modificador de ${c.nome}`} value={mods[c.criaturaId] ?? "0"} onChange={e => setMods({ ...mods, [c.criaturaId]: e.target.value })}/></label>
        <label>Iniciativa<input type="number" inputMode="numeric" aria-label={`Iniciativa de ${c.nome}`} value={totais[c.criaturaId] ?? ""} placeholder="0" onChange={e => setTotais({ ...totais, [c.criaturaId]: e.target.value })}/></label>
        <button type="button" className="btn-secondary ini-icone" aria-label={`Rolar iniciativa de ${c.nome}`} title="Rolar" onClick={() => rolar(c.criaturaId)}><Dices size={14} aria-hidden="true"/></button>
        {rolagens[c.criaturaId] && <small className="muted">{rolagens[c.criaturaId]}</small>}
      </li>)}</ul>}
  </Modal>;
}

function Cartao({ enc, p, marcada, onMarcar, salvar, abrirDialogo }: { enc: Encontro; p: ParticipanteEncontro; marcada: boolean; onMarcar: (v: boolean) => void; salvar: Salvar; abrirDialogo: (d: NonNullable<Dialogo>) => void }) {
  const nav = useAbrirEmAba(), unico = !!p.ref && p.ref.tipo !== "monstro";
  const instancias = enc.atual?.criaturas.filter(c => c.participanteId === p.id) ?? [], noCombate = instancias.some(c => c.noCombate), derrotada = instancias.length > 0 && instancias.every(c => c.situacao === "derrotada");
  const ficha = p.ref ? { kind: p.ref.tipo === "personagem" ? "ficha" as const : p.ref.tipo === "npc" ? "npc" as const : "monstro" as const, ref: p.ref.id, title: p.nome } : null;
  const acoes: AcaoDeMenu[] = [
    ...(ficha && nav.disponivel ? [{ rotulo: "Abrir ficha", icone: FileText, acao: () => nav.navegar(ficha) }] : []),
    { rotulo: "Editar criatura", icone: Pencil, acao: () => abrirDialogo({ tipo: "editar", ids: [p.id] }) },
    { rotulo: "Gerenciar loot", icone: Gift, acao: () => abrirDialogo({ tipo: "loot", ids: [p.id] }) },
    ...(!unico && p.quantidade === 1 ? [{ rotulo: "Duplicar", icone: Copy, acao: () => salvar(duplicarParticipante(enc, p.id)) }] : []),
    ...(p.quantidade > 1 && !enc.atual ? [{ rotulo: "Separar em criaturas individuais", icone: Split, acao: () => salvar(separarGrupo(enc, p.id)) }] : []),
    { rotulo: "Remover", icone: Trash2, perigo: true, separa: true, acao: () => { if (window.confirm(`Remover ${p.nome} de ${enc.nome}?`)) salvar(removerParticipante(enc, p.id)); } },
  ];
  return <li className={"enc-criatura" + (marcada ? " marcada" : "")} data-situacao={derrotada ? "derrotada" : undefined}>
    <input type="checkbox" className="enc-marca" aria-label={`Selecionar ${p.nome}`} checked={marcada} onChange={e => onMarcar(e.target.checked)}/>
    <CriaturaIdentidade nome={p.nome} tipo={tipoDe(p)} referencia={p.ref} className="enc-criatura-info"
      detalhes={<>{p.ref?.tipo === "monstro" ? "Bestiário" : p.ref ? "Ficha própria" : "Avulsa"}{p.quantidade > 1 ? ` · grupo de ${p.quantidade}` : ""}{p.pv ? ` · PV ${p.pv}` : ""}{p.ca ? ` · CA ${p.ca}` : ""}{p.loot?.length ? ` · loot ${p.loot.length}` : ""}{noCombate ? " · no combate" : ""}{derrotada ? " · derrotada" : ""}</>}>{p.notas && <small className="muted">{p.notas}</small>}</CriaturaIdentidade>
    <MenuDeAcoes titulo={p.nome} rotulo={`Ações de ${p.nome}`} acoes={acoes}/>
  </li>;
}

export function CriaturasEncontro({ enc, salvar, enviar }: { enc: Encontro; salvar: Salvar; enviar: (e: Encontro) => void }) {
  const [marcadas, setMarcadas] = useState<string[]>([]), [dialogo, setDialogo] = useState<Dialogo>(null);
  const [nome, setNome] = useState(""), [qtd, setQtd] = useState("1"), [pv, setPv] = useState(""), [ca, setCa] = useState(""), [quantidadeBestiario, setQuantidadeBestiario] = useState("1");
  const [adicionando, setAdicionando] = useState(false), [origem, setOrigem] = useState<"Bestiário" | "NPC com ficha" | "Criatura avulsa">("Bestiário");
  const existentes = marcadas.filter(id => enc.participantes.some(p => p.id === id));
  const marcar = (id: string, v: boolean) => setMarcadas(a => (v ? [...new Set([...a, id])] : a.filter(x => x !== id)));
  const adicionarMonstro = (m: Monstro) => salvar(adicionarCriaturas(enc, { nome: m.nome, pv: m.pv, ca: m.ca, ref: { tipo: "monstro", id: m.id } as RefCombate }, numero(quantidadeBestiario) ?? 1));
  // NPC é uma identidade permanente: uma criatura, sem duplicar
  const adicionarNpc = (n: NpcEscolhido) => { if (!enc.participantes.some(p => p.ref?.id === n.id)) salvar(adicionarParticipante(enc, { nome: n.nome, quantidade: 1, pv: n.pvMax, ...(n.tipo === "npc" ? { ca: n.ca } : {}), ref: { tipo: n.tipo, id: n.id } })); };
  const alvo = dialogo ? enc.participantes.find(p => p.id === dialogo.ids[0]) : undefined;
  return <section className="enc-criaturas-bloco" aria-label="Criaturas do encontro">
    <h3>Criaturas <small className="muted">{enc.participantes.length}</small></h3>
    {enc.participantes.length > 0 && <div className="ini-barra enc-lote" role="group" aria-label="Seleção">
      <label className="enc-marca-todas"><input type="checkbox" aria-label="Selecionar todas as criaturas" checked={existentes.length === enc.participantes.length} onChange={e => setMarcadas(e.target.checked ? enc.participantes.map(p => p.id) : [])}/> Todas</label>
      {existentes.length > 0 && <>
        <span className="muted" role="status">{existentes.length} selecionada(s)</span>
        <button type="button" className="btn-secondary" onClick={() => setDialogo({ tipo: "lote-loot", ids: existentes })}>Loot</button>
        <button type="button" className="btn-secondary" onClick={() => setDialogo({ tipo: "lote-pv", ids: existentes })}>PV e CA</button>
        <button type="button" className="btn-secondary" onClick={() => { let r = enc; for (const id of existentes) r = duplicarParticipante(r, id); if (r !== enc) salvar(r); }}>Duplicar</button>
        <button type="button" className="btn-secondary danger" onClick={() => { if (window.confirm(`Remover ${existentes.length} criatura(s) de ${enc.nome}?`)) { salvar(removerVarios(enc, existentes)); setMarcadas([]); } }}>Remover</button>
        <button type="button" className="btn-primary" onClick={() => setDialogo({ tipo: "enviar", ids: existentes })}><Swords size={14} aria-hidden="true"/> Enviar à Iniciativa</button>
      </>}
      {!enc.atual && enc.participantes.some(p => p.quantidade > 1) && <button type="button" className="btn-secondary" onClick={() => { let r = enc; for (const p of enc.participantes) r = separarGrupo(r, p.id); if (r !== enc) salvar(r); }}><Split size={14} aria-hidden="true"/> Separar todos os grupos</button>}
      {existentes.length === 0 && <button type="button" className="btn-secondary" onClick={() => setDialogo({ tipo: "enviar", ids: enc.participantes.map(p => p.id) })}><Swords size={14} aria-hidden="true"/> Enviar à Iniciativa</button>}
    </div>}
    {enc.participantes.length === 0 ? <p className="muted">Sem criaturas. Adicione do Bestiário ou crie uma avulsa abaixo (um encontro também pode não ter combate).</p>
      : <ul className="enc-criaturas">{enc.participantes.map(p => <Cartao key={p.id} enc={enc} p={p} marcada={marcadas.includes(p.id)} onMarcar={v => marcar(p.id, v)} salvar={salvar} abrirDialogo={setDialogo}/>)}</ul>}
    <div className="enc-adicionar"><button type="button" className="btn-secondary" onClick={() => setAdicionando(true)}><Plus size={15} aria-hidden="true"/> Adicionar criatura</button></div>
    {adicionando && <Modal titulo="Adicionar criatura" onFechar={() => setAdicionando(false)} largura={560}>
      <div className="ini-fontes" role="tablist" aria-label="Origem da criatura">
        {(["Bestiário", "NPC com ficha", "Criatura avulsa"] as const).map(o => <button key={o} type="button" role="tab" aria-selected={origem === o} className={origem === o ? "btn-secondary selecionado" : "btn-secondary"} onClick={() => setOrigem(o)}>{o}</button>)}</div>
      {origem === "Bestiário" && <><label className="enc-qtd-criacao">Quantidade<input type="number" min={1} max={50} inputMode="numeric" value={quantidadeBestiario} onChange={e => setQuantidadeBestiario(e.target.value)}/></label>
        <SeletorMonstro rotulo="Bestiário" onEscolher={m => { adicionarMonstro(m); setAdicionando(false); }}/></>}
      {origem === "NPC com ficha" && <SeletorNpc onEscolher={n => { adicionarNpc(n); setAdicionando(false); }}/>}
      {origem === "Criatura avulsa" && <form className="ini-form" aria-label={`Adicionar participante a ${enc.nome}`} onSubmit={e => { e.preventDefault(); salvar(adicionarCriaturas(enc, { nome, pv: numero(pv), ca: numero(ca) }, numero(qtd) ?? 1)); setNome(""); setQtd("1"); setPv(""); setCa(""); setAdicionando(false); }}>
        <label>Nome<input value={nome} onChange={e => setNome(e.target.value)} required maxLength={60}/></label>
        <label>Quantidade<input inputMode="numeric" value={qtd} onChange={e => setQtd(e.target.value)}/></label>
        <label>PV de cada (opcional)<input inputMode="numeric" value={pv} onChange={e => setPv(e.target.value)}/></label>
        <label>CA (opcional)<input inputMode="numeric" value={ca} onChange={e => setCa(e.target.value)}/></label>
        <button type="submit" className="btn-primary">Adicionar criatura</button>
      </form>}
    </Modal>}
    {dialogo?.tipo === "editar" && alvo && <EditarCriatura enc={enc} p={alvo} salvar={salvar} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "loot" && alvo && <LootDaCriatura enc={enc} p={alvo} salvar={salvar} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "lote-pv" && <LoteDePv enc={enc} ids={dialogo.ids} salvar={salvar} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "lote-loot" && <LoteDeLoot enc={enc} ids={dialogo.ids} salvar={salvar} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "enviar" && <EnviarAIniciativa enc={enc} ids={dialogo.ids} enviar={enviar} onFechar={() => setDialogo(null)}/>}
  </section>;
}
