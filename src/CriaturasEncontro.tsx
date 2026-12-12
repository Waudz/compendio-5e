import { criaturaEmJogoSpec } from "./compendio/navegacao";
import { pvMaximoComExaustao } from "./ficha/estadoJogo";
import type { AcaoCriatura } from "./vitais/criatura";
import { ObtencaoColetiva, criaturasQuePodemObter } from "./ObtencaoColetiva";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { nomeDaOrigem } from "./tesouroDoEncontro";
import { useEntregaDeLoot } from "./compendio/lootDeDescobertas";
// Criaturas de um encontro: cada uma é um indivíduo (id, nome, PV, CA, loot, notas). Cartão compacto com menu, seleção em lote
// e envio à Iniciativa com os modificadores. Só edita o próprio encontro; o Bestiário nunca é alterado.
import { alternarPeloCartao, BarraDeSelecao, MarcaDeSelecao, useSelecaoDe } from "./ui/SelecaoMultipla";
import { Coins, Copy, Dices, ExternalLink, FileText, Heart, Pencil, Plus, Shield, Swords, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { nomeSemNumero, resumoDeCriaturas } from "./gruposDeCriaturas";
import { InventarioNpc, type ColetaNoEncontro } from "./npc/InventarioNpc";
import { RodapeFormulario } from "./ui/RodapeFormulario";
import { SecaoRecolhivel } from "./ui/SecaoRecolhivel";
import { SecaoDeHabilidades } from "./HabilidadesDaCriatura";
import type { HabilidadesDaInstancia } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { adicionarCriaturas, adicionarParticipante, definirHabilidades, duplicarParticipante, editarParticipante, instanciasParaEnviar, removerParticipante, removerVarios, rolarD20, separarGrupo, textoRolagem, type Rolagem, type Encontro, type ParticipanteEncontro, type RefCombate } from "./combate";
import { monstroPorId } from "./catalogue/contratos";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { CriaturaIdentidade } from "./CriaturaIdentidade";
import { numero, SeletorMonstro } from "./CombateCompartilhado";
import { LootEditor } from "./LootEditor";
import { SeletorNpc, type NpcEscolhido } from "./npc/SeletorNpc";
import { useFichas } from "./RegistrosContext";
import { useCriaturasDeNpc } from "./npc/estado";
import { useAbrirEmAba } from "./abrirEmAba";
import { useConfirmar } from "./ui/Confirmar";
import { FichaDaInstancia } from "./FichaDaInstancia";
import { useCampaigns } from "./CampaignsContext";
import { Modal } from "./ui/Modal";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";
import { OBTENCAO_PADRAO, lerObtencao, podeDistribuirLoot, textoLoot, type ItemLoot } from "./loot";
import { LootDaCriatura, TesouroDaCriatura } from "./LootEncontro";
import { MarcaDeOrigem } from "./MarcaDeOrigem";
import { BarraDeVida } from "./ui/BarraDeVida";

type Salvar = (e: Encontro) => void;
type Coleta = Omit<ColetaNoEncontro, "encontroId">;
type Dialogo = { tipo: "editar" | "enviar" | "lote" | "obter" | "distribuir"; ids: string[] } | null;
const tipoDe = (p: ParticipanteEncontro) => (p.ref?.tipo === "monstro" ? "monstro" : p.ref ? "npc" : "avulso");

const CAMPOS_INVALIDOS = "Confira os valores: nome preenchido, PV e CA positivos (CA até 40).";
const comTesouro = (enc: Encontro, id: string, loot: ItemLoot[]): Encontro => ({ ...enc, participantes: enc.participantes.map(x => { if (x.id !== id) return x; const { loot: _l, ...resto } = x; void _l; return loot.length ? { ...resto, loot } : resto; }) });
const inteiro = (t: string) => (/^-?\d{1,3}$/.test(t.trim()) ? Number(t) : undefined);
/** "4 tipos de itens · 7 unidades · 12 PO": o que a criatura carrega, sem listar nome por nome. */
export function resumoCompacto(itens: { quantidade: number; moeda?: ItemLoot["moeda"]; nome: string; id: string }[]) {
  const objetos = itens.filter(i => !i.moeda), moedas = itens.filter(i => i.moeda);
  const partes = [objetos.length ? `${objetos.length} ${objetos.length === 1 ? "tipo de item" : "tipos de itens"} · ${objetos.reduce((s, i) => s + i.quantidade, 0)} un.` : "", ...(["pp", "gp", "ep", "sp", "cp"] as const).flatMap(k => moedas.filter(m => m.moeda === k).map(m => `${m.quantidade} ${({ pp: "PL", gp: "PO", ep: "PE", sp: "PP", cp: "PC" })[k]}`))].filter(Boolean);
  return partes.join(" · ") || "Sem tesouro";
}
const origemDe = (p: ParticipanteEncontro) => (p.ref?.tipo === "monstro" ? "Bestiário" : p.ref ? "Ficha própria" : "Avulsa");

/** A única janela de edição de uma criatura: identidade, valores, tesouro do encontro e, para NPC, o inventário real. */
function EditarCriatura({ enc, p, salvar, onFechar, coleta }: { enc: Encontro; p: ParticipanteEncontro; salvar: Salvar; onFechar: () => void; coleta?: Coleta }) {
  const [f, setF] = useState({ nome: p.nome, pv: p.pv ? String(p.pv) : "", ca: p.ca ? String(p.ca) : "", iniciativa: p.iniciativa !== undefined ? String(p.iniciativa) : "", notas: p.notas ?? "" }), [erro, setErro] = useState(false);
  const [loot, setLoot] = useState<ItemLoot[]>(p.loot ?? []);
  const [regra, setRegra] = useState(p.obtencao ?? OBTENCAO_PADRAO),[comTeste,setComTeste]=useState(!!p.obtencao||!!p.loot?.some(i=>i.cd!==undefined));
  const [habilidades, setHabilidades] = useState<HabilidadesDaInstancia | null>(p.habilidades ?? null), [habilidadesInvalidas, setHabilidadesInvalidas] = useState(false);
  const gravar = () => {
    const pv = f.pv.trim() ? numero(f.pv) : null, ca = f.ca.trim() ? numero(f.ca) : null, iniciativa = f.iniciativa.trim() ? inteiro(f.iniciativa) : null;
    const novo = pv === undefined || ca === undefined || iniciativa === undefined ? enc : editarParticipante(enc, p.id, { nome: f.nome, pv, ca, iniciativa, notas: f.notas });
    if (novo === enc) { setErro(true); return; }
    const comHabilidades = definirHabilidades(novo, p.id, habilidades);
    if (habilidades && comHabilidades === novo) { setHabilidadesInvalidas(true); return; }
    const obtencao = comTeste?lerObtencao(regra):undefined;
    if (loot.some(i => i.cd !== undefined) && !obtencao) { setErro(true); return; }
    const comRegra = { ...comHabilidades, participantes: comHabilidades.participantes.map(x => x.id === p.id ? { ...x, obtencao } : x) };
    salvar(comTesouro(comRegra, p.id, loot)); onFechar();
  };
  return <Modal titulo={`Editar criatura ${p.nome}`} onFechar={onFechar} sistema="sistema-dnd" largura={700} acoes={<RodapeFormulario onSalvar={gravar} onCancelar={onFechar} salvar="Salvar criatura"/>}>
    <div className="enc-editar-topo"><CriaturaIdentidade semLink preservarAba nome={p.nome} tipo={tipoDe(p)} referencia={p.ref} detalhes={origemDe(p)} className="enc-criatura-info"/></div>
    <label>Nome<input value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} maxLength={60}/></label>
    <div className="enc-editar-numeros">
      <label>PV<input inputMode="numeric" value={f.pv} onChange={e => setF({ ...f, pv: e.target.value })}/></label>
      <label>CA<input inputMode="numeric" value={f.ca} onChange={e => setF({ ...f, ca: e.target.value })}/></label>
      <label>Iniciativa<input inputMode="numeric" placeholder="No combate" value={f.iniciativa} onChange={e => setF({ ...f, iniciativa: e.target.value })}/></label>
    </div>
    <label>Notas<textarea rows={2} maxLength={500} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })}/></label>
    {erro && <p role="alert" className="muted">{CAMPOS_INVALIDOS}</p>}
    {p.ref?.tipo === "monstro" && <SecaoDeHabilidades monstroId={p.ref.id} valor={habilidades} onChange={h => { setHabilidades(h); setHabilidadesInvalidas(false); }}/>}
    {habilidadesInvalidas && <p role="alert" className="muted">Confira as ações e habilidades: cada uma precisa de nome e texto.</p>}
    <section className="loot-config-secao" aria-label="Obtenção do tesouro">
      <h4>Obtenção do tesouro</h4>
      <label className="mov-pagar"><input type="checkbox" checked={comTeste} onChange={e=>setComTeste(e.target.checked)}/> Exigir testes de obtenção (opcional)</label>
      {!comTeste&&<p className="muted">Obtenção direta. Nenhum teste é exigido para itens sem CD.</p>}
      {comTeste&&<div className="loot-regra">
        <label>Teste<input list="testes-de-obtencao" maxLength={60} value={regra.teste} onChange={e => setRegra({ ...regra, teste: e.target.value })}/></label>
        <datalist id="testes-de-obtencao">{["Sobrevivência", "Investigação", "Natureza", "Medicina", "Percepção", "Destreza"].map(t => <option key={t} value={t}/>)}</datalist>
        <label>Tempo<input placeholder="10 minutos" maxLength={60} value={regra.tempo ?? ""} onChange={e => setRegra({ ...regra, tempo: e.target.value })}/></label>
        <label>Tentativas por criatura<input type="number" min={1} max={40} placeholder="Sem limite" value={regra.tentativas ?? ""} onChange={e => setRegra({ ...regra, tentativas: e.target.value ? e.target.valueAsNumber : null })}/></label>
      </div>}
    </section>
    <section className="loot-config-secao" aria-label="Tesouro da criatura"><h4>Tesouro</h4>
      <LootEditor permiteCD rotulo={p.nome} itens={loot} onChange={itens=>{setLoot(itens);if(itens.some(i=>i.cd!==undefined))setComTeste(true);}}/>
    </section>
    {p.ref?.tipo === "npc" && <section aria-label={`Inventário de ${p.nome}`}><h4>Inventário</h4><InventarioNpc noteId={p.ref.id} nome={p.nome} {...(coleta ? { coleta: { ...coleta, encontroId: enc.id } } : {})}/></section>}
  </Modal>;
}

/** Edição em lote: só o que for preenchido muda; o restante de cada criatura é preservado. */
function EditarVarias({ enc, ids, salvar, onFechar }: { enc: Encontro; ids: string[]; salvar: Salvar; onFechar: () => void }) {
  const participantes = enc.participantes.filter(p => ids.includes(p.id));
  const chave = (i: ItemLoot) => JSON.stringify([i.itemId, i.baseItemId, i.nome, i.descricao, i.moeda, i.descobertaId]);
  const comuns = (participantes[0]?.loot ?? []).filter(i => !i.descobertaId && participantes.every(p => {
    const iguais = p.loot?.filter(x => chave(x) === chave(i)) ?? [];
    return iguais.length === 1 && iguais[0].cd === i.cd && iguais[0].quantidade === i.quantidade;
  }));
  const [pv, setPv] = useState(""), [ca, setCa] = useState(""), [iniciativa, setIniciativa] = useState("");
  const [teste, setTeste] = useState(""), [tempo, setTempo] = useState(""), [tentativas, setTentativas] = useState("");
  const [edicoes, setEdicoes] = useState<ItemLoot[]>(comuns), [erro, setErro] = useState(false);
  const gravar = () => {
    const v = pv.trim() ? numero(pv) : undefined, c = ca.trim() ? numero(ca) : undefined, ini = iniciativa.trim() ? inteiro(iniciativa) : undefined;
    const n = tentativas.trim() ? numero(tentativas) : undefined;
    if ((pv.trim() && !v) || (ca.trim() && (!c || c > 40)) || (iniciativa.trim() && ini === undefined) || (tentativas.trim() && (!n || n > 40))) { setErro(true); return; }
    const porId = new Map(edicoes.map(i => [i.id, i]));
    const originais = new Map(comuns.map(i => [chave(i), i]));
    const novos = edicoes.filter(i => !comuns.some(x => x.id === i.id));
    const novo = enc.participantes.reduce((e, p) => {
      if (!ids.includes(p.id)) return e;
      const editado = editarParticipante(e, p.id, { ...(v !== undefined ? { pv: v } : {}), ...(c !== undefined ? { ca: c } : {}), ...(ini !== undefined ? { iniciativa: ini } : {}) });
      const loot = (p.loot ?? []).flatMap(i => {
        const original = originais.get(chave(i));
        if (!original) return [i];
        const ajustado = porId.get(original.id);
        return ajustado ? [{ ...ajustado, id: i.id }] : [];
      });
      const regra = p.obtencao ?? OBTENCAO_PADRAO;
      return { ...editado, participantes: editado.participantes.map(x => x.id !== p.id ? x : {
        ...x, loot: [...loot, ...novos.filter(i => !i.descobertaId).map(i => ({ ...i, id: crypto.randomUUID() }))],
        ...(teste.trim() || tempo.trim() || n ? { obtencao: { ...regra, ...(teste.trim() ? { teste: teste.trim() } : {}), ...(tempo.trim() ? { tempo: tempo.trim() } : {}), ...(n ? { tentativas: n } : {}) } } : {}),
      }) };
    }, enc);
    salvar(novo); onFechar();
  };
  const limiares = [...new Set(edicoes.flatMap(i => i.cd === undefined ? [] : [i.cd]))].sort((a, b) => a - b);
  return <Modal titulo={`Editar ${ids.length} criaturas`} onFechar={onFechar} sistema="sistema-dnd" largura={720}
    acoes={<RodapeFormulario onSalvar={gravar} onCancelar={onFechar} salvar="Aplicar"/>}>
    <p className="muted">Campos vazios preservam os atributos. A lista reúne os itens em comum; os demais permanecem em cada criatura.</p>
    <div className="enc-editar-numeros">
      <label>PV de cada<input inputMode="numeric" value={pv} onChange={e => setPv(e.target.value)}/></label>
      <label>CA<input inputMode="numeric" value={ca} onChange={e => setCa(e.target.value)}/></label>
      <label>Iniciativa<input inputMode="numeric" value={iniciativa} onChange={e => setIniciativa(e.target.value)}/></label>
    </div>
    <h4>Obtenção de materiais</h4>
    <div className="loot-regra">
      <label>Teste<input maxLength={60} value={teste} onChange={e => setTeste(e.target.value)}/></label>
      <label>Tempo<input maxLength={60} value={tempo} onChange={e => setTempo(e.target.value)}/></label>
      <label>Tentativas<input type="number" min={1} max={40} value={tentativas} onChange={e => setTentativas(e.target.value)}/></label>
    </div>
    <h4>Tesouro de cada uma</h4>
    <LootEditor permiteCD rotulo="lote" itens={edicoes} onChange={setEdicoes}/>
    {!!limiares.length && <section aria-label="Prévia da obtenção cumulativa">{limiares.map(cd => <p key={cd}>CD {cd} · {edicoes.filter(i => i.cd !== undefined && i.cd <= cd).map(textoLoot).join(" · ")}</p>)}</section>}
    {erro && <p role="alert" className="muted">Confira PV, CA, iniciativa e tentativas.</p>}
  </Modal>;
}

/** Iniciativa de quem vai ao combate: total manual, rolar um ou todos e ajustar antes de confirmar. Quem já está no combate não aparece. */
export function EnviarAIniciativa({ enc, ids, enviar, onFechar }: { enc: Encontro; ids: string[]; enviar: (e: Encontro) => void; onFechar: () => void }) {
  const candidatos = useMemo(() => instanciasParaEnviar({ ...enc, selecao: undefined }).filter(c => ids.includes(c.participanteId)), [enc, ids]);
  const fichas = useFichas(), npcs = useCriaturasDeNpc(candidatos.some(c => c.ref?.tipo === "npc"));
  const [mods, setMods] = useState<Record<string, string>>({}), [totais, setTotais] = useState<Record<string, string>>({}), [rolagens, setRolagens] = useState<Record<string, string>>({});
  const [automaticos, setAutomaticos] = useState<Record<string, number>>({});
  useEffect(() => {
    let vivo = true;
    // Uma ficha ou definição pode aparecer em vários participantes antigos. Consulta uma vez por referência.
    const refs = new Map(candidatos.flatMap(c => c.ref && c.ref.tipo !== "npc" ? [[`${c.ref.tipo}:${c.ref.id}`, c.ref] as const] : []));
    if (!refs.size) return;
    void Promise.all([...refs].map(async ([chave, ref]) => {
      try {
        if (ref.tipo === "monstro") {
          const monstro = await monstroPorId(ref.id);
          return [chave, monstro ? Math.floor((monstro.atributos.dex - 10) / 2) : 0] as const;
        }
        const r = await fichas?.carregar(ref.id);
        if (r?.ok && r.data) {
          const { statistics2014 } = await import("./criador/regras-2014");
          return [chave, statistics2014(r.data.ficha.draft).initiative] as const;
        }
      } catch { /* a entrada manual continua disponível se a ficha não puder ser lida */ }
      return [chave, 0] as const;
    })).then(r => { if (vivo) setAutomaticos(Object.fromEntries(r)); });
    return () => { vivo = false; };
  }, [candidatos, fichas]);
  const sugerido = (ref?: RefCombate) => {
    if (!ref) return 0;
    if (ref.tipo === "npc") {
      const ficha = npcs.get(ref.id);
      return ficha ? Math.floor((ficha.atributos.dex - 10) / 2) : 0;
    }
    return automaticos[`${ref.tipo}:${ref.id}`] ?? 0;
  };
  const mod = (id: string) => {
    const n = Number(mods[id] ?? sugerido(candidatos.find(c => c.criaturaId === id)?.ref));
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  };
  const rolar = (id: string) => { const r = rolarD20(mod(id)); setTotais(t => ({ ...t, [id]: String(r.total) })); setRolagens(t => ({ ...t, [id]: textoRolagem(r) })); };
  /** Criaturas iguais recebem o mesmo valor, sem deixar de ser criaturas separadas. */
  const rolarPorGrupo = () => { const feitos = new Map<string, Rolagem>(); for (const c of candidatos) { const bonus = mod(c.criaturaId), k = `${nomeSemNumero(c.nome)}:${bonus}`, r = feitos.get(k) ?? rolarD20(bonus); feitos.set(k, r); setTotais(t => ({ ...t, [c.criaturaId]: String(r.total) })); setRolagens(t => ({ ...t, [c.criaturaId]: textoRolagem(r) })); } };
  const confirmar = () => {
    const iniciativas = Object.fromEntries(candidatos.flatMap(c => { const t = (totais[c.criaturaId] ?? (c.iniciativa !== undefined ? String(c.iniciativa) : "")).trim(); return t && Number.isFinite(Number(t)) ? [[c.criaturaId, Number(t)] as const] : []; }));
    enviar({ ...enc, selecao: candidatos.map(c => c.criaturaId), iniciativas }); onFechar();
  };
  return <Modal titulo="Enviar à Iniciativa" onFechar={onFechar} sistema="sistema-dnd" largura={560}
    acoes={<><button type="button" className="btn-secondary" disabled={!candidatos.length} onClick={() => candidatos.forEach(c => rolar(c.criaturaId))}><Dices size={14} aria-hidden="true"/> Rolar todos</button>
      <button type="button" className="btn-secondary" disabled={!candidatos.length} onClick={rolarPorGrupo}>Rolar por grupo</button>
      <button type="button" className="btn-primary" disabled={!candidatos.length} onClick={confirmar}><Swords size={14} aria-hidden="true"/> Enviar {candidatos.length} ao combate</button></>}>
    {!candidatos.length ? <p className="muted">Nenhuma criatura disponível: quem já está no combate ou foi derrotado não entra de novo.</p>
      : <div className="enc-envio">
        <div className="enc-envio-linha enc-envio-cabeca" aria-hidden="true"><span>Criatura</span><span>Mod.</span><span>Iniciativa</span><span>Rolar</span></div>
        <ul>{candidatos.map(c => <li key={c.criaturaId} className="enc-envio-linha">
          <span className="enc-envio-quem"><CriaturaIdentidade nome={c.nome} tipo={tipoDe(enc.participantes.find(p => p.id === c.participanteId)!)} referencia={c.ref} className="enc-criatura-info" detalhes={rolagens[c.criaturaId]}/></span>
          <input type="number" inputMode="numeric" aria-label={`Modificador de ${c.nome}`} value={mods[c.criaturaId] ?? String(sugerido(c.ref))} onChange={e => setMods({ ...mods, [c.criaturaId]: e.target.value })}/>
          <input type="number" inputMode="numeric" aria-label={`Iniciativa de ${c.nome}`} value={totais[c.criaturaId] ?? (c.iniciativa !== undefined ? String(c.iniciativa) : "")} placeholder="—" onChange={e => { setTotais({ ...totais, [c.criaturaId]: e.target.value }); setRolagens(({ [c.criaturaId]: _r, ...resto }) => resto); }}/>
          <button type="button" className="btn-secondary ini-icone" aria-label={`Rolar iniciativa de ${c.nome}`} title="Rolar" onClick={() => rolar(c.criaturaId)}><Dices size={14} aria-hidden="true"/></button>
        </li>)}</ul></div>}
  </Modal>;
}

const Valores = ({ pv, ca, tesouro }: { pv?: string; ca?: number; tesouro?: number }) => <span className="enc-valores">
  {pv && <span title="PV" aria-label={`PV ${pv}`}><Heart size={13} aria-hidden="true"/> {pv}</span>}
  {ca ? <span title="CA" aria-label={`CA ${ca}`}><Shield size={13} aria-hidden="true"/> {ca}</span> : null}
  {tesouro ? <span title="Tesouro" aria-label={`Tesouro: ${tesouro}`}><Coins size={13} aria-hidden="true"/> {tesouro}</span> : null}
</span>;
/** Clique no corpo do cartão (fora de botões, campos e menus). */
const noCorpo = (fazer: () => void) => (e: MouseEvent<HTMLElement>) => { if (!(e.target as HTMLElement).closest("button, a, input, label, select, summary, .enc-loot-origem, .retrato-abrir, [role=menu]") && e.currentTarget.contains(e.target as Node)) fazer(); };

/** Encontros antigos têm a primeira criatura repetida sem número: ela aparece como "Nome 1" (o nome gravado não muda, e nomes personalizados ficam como estão). */
const nomeExibido = (enc: Encontro, p: ParticipanteEncontro) => (p.ref?.tipo === "monstro" && !/ d+$/.test(p.nome) && enc.participantes.some(q => q.id !== p.id && q.ref?.tipo === "monstro" && q.nome.startsWith(p.nome + " ") && /^d+$/.test(q.nome.slice(p.nome.length + 1))) ? `${p.nome} 1` : p.nome);

function Cartao({ enc, p: pBruto, marcada, selecionando, onMarcar, salvar, abrirDialogo, coleta, onAgir }: { onAgir?: AgirNaCriatura; coleta?: Coleta; enc: Encontro; p: ParticipanteEncontro; marcada: boolean; selecionando: boolean; onMarcar: () => void; salvar: Salvar; abrirDialogo: (d: NonNullable<Dialogo>) => void }) {
  const p = { ...pBruto, nome: nomeExibido(enc, pBruto) };
  const nav = useAbrirEmAba(), unico = !!p.ref && p.ref.tipo !== "monstro", [confirmarRemocao, pedirRemocao] = useConfirmar();
  const instancias = enc.atual?.criaturas.filter(c => c.participanteId === p.id) ?? [], noCombate = instancias.some(c => c.noCombate), derrotada = instancias.length > 0 && instancias.every(c => c.situacao === "derrotada");
  const ficha = p.ref ? { kind: p.ref.tipo === "personagem" ? "ficha" as const : p.ref.tipo === "npc" ? "npc" as const : "monstro" as const, ref: p.ref.id, title: p.nome } : null;
  const editar = () => abrirDialogo({ tipo: "editar", ids: [p.id] });
  const idDaUnica = instancias.length === 1 ? instancias[0].id : !instancias.length && p.quantidade === 1 ? `${p.id}#1` : undefined;
  const abaDaCriatura = p.ref?.tipo === "monstro" ? criaturaEmJogoSpec({ encontro: enc.id, criatura: idDaUnica??instancias[0]?.id??`${p.id}#1` }, instancias[0]?.nome ?? p.nome) : undefined;
  const acoes: AcaoDeMenu[] = [
    ...(ficha && p.ref?.tipo !== "monstro" && nav.disponivel ? [{ rotulo: "Consultar ficha", icone: FileText, acao: () => nav.abrir(ficha) }] : []),
    ...(ficha && p.ref?.tipo === "monstro" && nav.disponivel ? [{ rotulo: "Criatura-base no Bestiário", icone: FileText, acao: () => nav.abrir({ ...ficha, title: undefined }) }] : []),
    ...(abaDaCriatura && nav.disponivel ? [{ rotulo: "Abrir em aba própria", icone: ExternalLink, acao: () => nav.abrir(abaDaCriatura) }] : []),
    { rotulo: "Editar criatura", icone: Pencil, acao: editar },
    ...(!unico && p.quantidade === 1 ? [{ rotulo: "Duplicar criatura", icone: Copy, acao: () => salvar(duplicarParticipante(enc, p.id)) }] : []),
    { rotulo: "Remover criatura", icone: Trash2, perigo: true, separa: true, acao: () => pedirRemocao({ titulo: "Remover criatura", texto: `Remover ${p.nome} de ${enc.nome}?`, acao: "Remover", perigo: true, fazer: () => salvar(removerParticipante(enc, p.id)) }) },
  ];
  const agora = instancias.length === 1 ? instancias[0] : undefined;
  /** Dados desta criatura para a ficha: o estado em jogo (se houver) mais as habilidades próprias do participante. Usada na identidade e na consulta. */
  const daCriatura = { ...(agora ?? { pv: p.pv, pvMax: p.pv, ca: p.ca, notas: p.notas }), habilidades: p.habilidades };
  const [tesouro, abrirTesouro] = useState<string>(), [consulta, setConsulta] = useState<false | "ficha" | "tesouro">(false);
  const papel = useCampaigns().active?.role, consultavel = p.ref?.tipo === "monstro" && papel !== "jogador";
  const linhas = (enc.atual?.loot ?? []).filter(l => l.origem.tipo === "criatura" && instancias.some(c => l.origem.tipo === "criatura" && c.id === l.origem.criaturaId));
  const alvoTesouro = instancias.find(c => c.id === tesouro);
  // uma criatura só: a vida fica na própria linha do nome
  const solo = instancias.length <= 1, vida = agora?.pvMax ? { atual: Math.min(agora.pv ?? agora.pvMax, pvMaximoComExaustao(agora.pvMax, agora.exaustao ?? 0)), max: pvMaximoComExaustao(agora.pvMax, agora.exaustao ?? 0), temp: agora.temp } : !instancias.length && p.pv ? { atual: p.pv, max: p.pv, temp: undefined } : undefined;
  const resumo = (itens: { id: string; nome: string; quantidade: number; moeda?: ItemLoot["moeda"] }[]) => <small className="enc-tesouro-resumo">{resumoCompacto(itens)}</small>;
  return <><li className={"enc-criatura clicavel" + (marcada ? " marcada" : "")} aria-label={p.nome} onClickCapture={alternarPeloCartao(selecionando ? onMarcar : undefined)} onClick={noCorpo(consultavel ? () => setConsulta("ficha") : editar)} data-situacao={derrotada ? "derrotada" : undefined}>
    {agora && <MarcaDeOrigem chave={`c:${agora.id}`} nome={agora.nome}/>}
    {selecionando && <MarcaDeSelecao marcado={marcada} onAlternar={onMarcar} rotulo={`Selecionar ${p.nome}`}/>}
    <CriaturaIdentidade preservarAba nome={p.nome} tipo={tipoDe(p)} referencia={p.ref} instancia={daCriatura} aoConsultar={consultavel ? () => setConsulta("ficha") : undefined} className="enc-criatura-info"
      detalhes={<>{p.quantidade > 1 ? ` · ×${p.quantidade}` : ""}{noCombate ? (p.quantidade > 1 ? " · no combate" : "No combate") : ""}</>}/>
    {solo && vida && <span className="enc-pv"><BarraDeVida atual={vida.atual} maximo={vida.max} temporarios={vida.temp}/></span>}
    <Valores ca={agora?.ca ?? p.ca} />
    <MenuDeAcoes titulo={p.nome} rotulo={`Ações de ${p.nome}`} acoes={acoes}/>
    {(instancias.length > 0 || !!p.loot?.length) && <div className="enc-loot-origem">
      {instancias.map(c => {
        const itens = linhas.filter(l => l.origem.tipo === "criatura" && l.origem.criaturaId === c.id);
        const resultados = c.resultadosObtencao ?? [];
        return <div key={c.id} className="enc-instancia">
          <div className="enc-instancia-topo">{(instancias.length > 1 || c.nome !== p.nome) && <strong>{c.nome}</strong>}
            {!solo && c.pvMax ? <BarraDeVida atual={c.pv ?? c.pvMax} maximo={c.pvMax} temporarios={c.temp}/> : null}
            <small className="muted">{[c.situacao === "derrotada" ? "Derrotada" : "Viva", c.iniciativa !== undefined ? `Iniciativa ${c.iniciativa}` : undefined, ...(c.condicoes ?? [])].filter(Boolean).join(" · ")}</small>
            {!solo && <MarcaDeOrigem chave={`c:${c.id}`} nome={c.nome}/>}
          </div>
          {itens.some(i => i.cd !== undefined) && c.situacao === "derrotada" && <small>
            {resultados.length ? `Obtenção: ${Math.max(...resultados)}` : "Obtenção: aguardando teste"}
          </small>}
          {!!itens.length && <button type="button" className="btn-link enc-tesouro-chip" aria-label={`Tesouro de ${c.nome}`} onClick={() => (consultavel ? setConsulta("tesouro") : abrirTesouro(c.id))}><Coins size={13} aria-hidden="true"/> {resumoCompacto(itens)}</button>}
        </div>;
      })}
      {!instancias.length && !!p.loot?.length && resumo(p.loot)}
      {alvoTesouro && <LootDaCriatura enc={enc} criaturaId={alvoTesouro.id} nome={alvoTesouro.nome}
        salvar={salvar} coleta={coleta} onFechar={() => abrirTesouro(undefined)}/>}
    </div>}
  </li>{confirmarRemocao}
  {consulta && p.ref && <FichaDaInstancia monstroId={p.ref.id} nome={agora?.nome ?? p.nome} instancia={daCriatura} onFechar={() => setConsulta(false)} aba={abaDaCriatura}
    onAgir={onAgir && instancias.length <= 1 && p.quantidade === 1 && (agora ? agora.pvMax : p.pv) ? a => onAgir(agora?.id ?? `${p.id}#1`, a) : undefined}
    onEditar={() => { setConsulta(false); editar(); }} abrirNoTesouro={consulta === "tesouro"}
    onNotas={texto => salvar({ ...enc, participantes: enc.participantes.map(x => (x.id === p.id ? { ...x, notas: texto || undefined } : x)), ...(enc.atual ? { atual: { ...enc.atual, criaturas: enc.atual.criaturas.map(c => (c.participanteId === p.id && (instancias.length <= 1 || c.id === agora?.id) ? { ...c, notas: texto || undefined } : c)) } } : {}) })}
    tesouro={instancias.length ? instancias.map(c => <section key={c.id} aria-label={`Tesouro de ${c.nome}`}>{instancias.length > 1 && <h4>{c.nome}</h4>}<TesouroDaCriatura enc={enc} criaturaId={c.id} nome={c.nome} salvar={salvar} coleta={coleta}/></section>)
      : <TesouroDaCriatura enc={enc} criaturaId={`${p.id}#1`} nome={p.nome} salvar={salvar} coleta={coleta}/>}/>}</>;
}

type AgirNaCriatura = (criaturaId: string, acao: AcaoCriatura) => void;

export function CriaturasEncontro({ enc, salvar, enviar, coleta, onAgir }: { onAgir?: AgirNaCriatura; enc: Encontro; salvar: Salvar; enviar: (e: Encontro) => void; coleta?: Coleta }) {
  const sel = useSelecaoDe(enc.participantes.map(p => p.id), enc.id), [dialogo, setDialogo] = useState<Dialogo>(null), [confirmarVarias, pedirVarias] = useConfirmar();
  const [nome, setNome] = useState(""), [qtd, setQtd] = useState("1"), [pv, setPv] = useState(""), [ca, setCa] = useState(""), [quantidadeBestiario, setQuantidadeBestiario] = useState("1");
  const [adicionando, setAdicionando] = useState(false), [origem, setOrigem] = useState<"Bestiário" | "NPC com ficha" | "Criatura avulsa">("Bestiário");
  const entrega = useEntregaDeLoot(coleta);
  const selecao = dialogo?.ids ?? sel.marcados;
  const elegiveis = criaturasQuePodemObter(enc, selecao);
  const criaturas = new Set(enc.atual?.criaturas.filter(c => selecao.includes(c.participanteId)).map(c => c.id));
  const distribuiveis = (enc.atual?.loot ?? []).filter(l => l.origem.tipo === "criatura" && criaturas.has(l.origem.criaturaId) && podeDistribuirLoot(enc, l));
  const existentes = sel.marcados;
  // grupos antigos viram criaturas individuais antes de o jogo começar (depois disso o combate já referencia os ids)
  useEffect(() => {
    if (enc.atual || !enc.participantes.some(p => p.quantidade > 1)) return;
    let r = enc; for (const p of enc.participantes) r = separarGrupo(r, p.id);
    salvar(r);
  }, [enc]);   // eslint-disable-line react-hooks/exhaustive-deps
  const adicionarMonstro = (m: Monstro) => salvar(adicionarCriaturas(enc, { nome: m.nome, pv: m.pv, ca: m.ca, ref: { tipo: "monstro", id: m.id } as RefCombate }, numero(quantidadeBestiario) ?? 1));
  // NPC é uma identidade permanente: uma criatura, sem duplicar
  const adicionarNpc = (n: NpcEscolhido) => { if (!enc.participantes.some(p => p.ref?.id === n.id)) salvar(adicionarParticipante(enc, { nome: n.nome, quantidade: 1, pv: n.pvMax, ...(n.tipo === "npc" ? { ca: n.ca } : {}), ref: { tipo: n.tipo, id: n.id } })); };
  const alvo = dialogo ? enc.participantes.find(p => p.id === dialogo.ids[0]) : undefined;
  const cartao = (p: ParticipanteEncontro) => <Cartao key={p.id} enc={enc} p={p} marcada={sel.marcado(p.id)} selecionando={sel.ativa} onMarcar={() => sel.alternar(p.id)} salvar={salvar} abrirDialogo={setDialogo} coleta={coleta} onAgir={onAgir}/>;
  return <>{confirmarVarias}<SecaoRecolhivel titulo="Criaturas" rotulo="Criaturas do encontro" inicial resumo={resumoDeCriaturas(enc.participantes)}
    acoes={<button type="button" className="btn-secondary" aria-label="Adicionar criatura" onClick={() => setAdicionando(true)}><Plus size={15} aria-hidden="true"/> Adicionar</button>}>
    {enc.participantes.length > 0 && <BarraDeSelecao selecao={sel} entrada="Selecionar criaturas" acoes={<>
      <button type="button" className="multi-selecao-link" onClick={() => setDialogo({ tipo: "lote", ids: existentes })}>Editar</button>
      <button type="button" className="multi-selecao-link" onClick={() => setDialogo({ tipo: "enviar", ids: existentes })}>Enviar à Iniciativa</button>
      {!!elegiveis.length && <button type="button" className="multi-selecao-link" onClick={() => setDialogo({ tipo: "obter", ids: existentes })}>Obter materiais ({elegiveis.length})</button>}
      {entrega && !!distribuiveis.length && <button type="button" className="multi-selecao-link" onClick={() => setDialogo({ tipo: "distribuir", ids: existentes })}>Distribuir tesouro das selecionadas</button>}
      <MenuDeAcoes rotulo="Mais ações da seleção" acoes={[
        { rotulo: "Duplicar", icone: Copy, acao: () => { let r = enc; for (const id of existentes) r = duplicarParticipante(r, id); if (r !== enc) salvar(r); sel.limpar(); } },
        { rotulo: "Remover", icone: Trash2, perigo: true, acao: () => pedirVarias({ titulo: "Remover criaturas", texto: `Remover ${existentes.length} criatura(s) de ${enc.nome}?`, acao: "Remover", perigo: true, fazer: () => { salvar(removerVarios(enc, existentes)); sel.limpar(); } }) },
      ]}/>
    </>}/>}
    {enc.participantes.length === 0 ? <p className="muted">Sem criaturas.</p>
      // cada instância é uma linha própria (sem agrupar criaturas iguais)
      : <ul className="enc-criaturas">{enc.participantes.map(cartao)}</ul>}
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
    {dialogo?.tipo === "obter" && <ObtencaoColetiva enc={enc} selecionadas={dialogo.ids} salvar={salvar} fechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "distribuir" && coleta && entrega && <JanelaDistribuicao encontroId={enc.id} linhas={distribuiveis}
      nomeDe={l => l.nome} origemDe={l => nomeDaOrigem(enc, l)} subtitulo={enc.nome} coleta={coleta}
      onFechar={() => setDialogo(null)} onConcluido={() => { setDialogo(null); sel.limpar(); }}/>}
    {dialogo?.tipo === "editar" && alvo && <EditarCriatura enc={enc} p={alvo} salvar={salvar} coleta={coleta} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "lote" && <EditarVarias enc={enc} ids={dialogo.ids} salvar={salvar} onFechar={() => setDialogo(null)}/>}
    {dialogo?.tipo === "enviar" && <EnviarAIniciativa enc={enc} ids={dialogo.ids} enviar={enviar} onFechar={() => setDialogo(null)}/>}
  </SecaoRecolhivel></>;
}
