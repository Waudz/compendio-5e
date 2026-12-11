// O que uma classe ou subclasse entrega, agora e nos próximos níveis, e a escolha de subclasse com essa prévia. Tudo vem do mesmo
// catálogo que o motor usa: nada aqui concede característica, só mostra.
import { useId, useState } from "react";
import type { CharacterDraft } from "../rules/character-domain";
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { SecaoRecolhivel } from "../ui/SecaoRecolhivel";
import { semPrefixo, nivelNaClasse } from "./classes-do-personagem";
import { classes2014, decide2014, featureDescription2014, label2014, nivelDaSubclasse2014, progressaoDaClasse2014, progressaoDaSubclasse2014, selected2014, shortId, spells2014, subclassesDisponiveis2014, type Choice2014, type NivelDeBeneficios } from "./regras-2014";
import { rotuloOpcao, rotuloPericia } from "./rotulos";
import { ehSubclassePropria, novoIdDeSubclasse, type SubclassePropria } from "./subclasses-proprias";
import "./beneficios.css";

const nome = (id: string) => (label2014(id) === id ? rotuloOpcao(id) : label2014(id));
const opcao = (id: string) => (id.startsWith("skill:") ? rotuloPericia(id.slice(6)) : nome(id));
const magia = (id: string) => spells2014.find(s => s.id === id)?.name;

function Itens({ nivel }: { nivel: NivelDeBeneficios }) {
  return <ul className="beneficios-lista">
    {nivel.itens.map(f => <li key={f.id}>
      <strong>{nome(f.id)}</strong>
      <p>{featureDescription2014(f.id) || "Sem descrição cadastrada."}</p>
      {f.escolhas.map((e, i) => <p key={i} className="beneficios-escolha">Escolha obrigatória: {e.quantidade} {e.magia ? (e.quantidade > 1 ? "magias" : "magia") : e.de.length ? `entre ${e.de.map(opcao).join(", ")}` : "à sua escolha"}.</p>)}
    </li>)}
    {nivel.magias.length > 0 && <li><strong>Magias sempre preparadas</strong><p>{nivel.magias.map(magia).filter(Boolean).join(", ")}.</p></li>}
  </ul>;
}

/** `nivelAtual` é o nível NA CLASSE. `somenteFuturos`: quando a tela já mostra o que se recebe agora. */
export function ProgressaoDeBeneficios({ niveis, nivelAtual, somenteFuturos, extras }: { niveis: NivelDeBeneficios[]; nivelAtual: number; somenteFuturos?: boolean; extras?: string[] }) {
  const agora = niveis.filter(n => n.nivel <= nivelAtual), depois = niveis.filter(n => n.nivel > nivelAtual);
  return <div className="beneficios">
    {!somenteFuturos && <section aria-label={`Recebido até o nível ${nivelAtual}`}>
      <h4>Você recebe agora (nível {nivelAtual})</h4>
      {agora.length ? agora.map(n => <Itens key={n.nivel} nivel={n}/>) : <p className="muted">Nada ainda neste nível.</p>}
      {!!extras?.length && <p className="muted">Magias acrescentadas à sua lista: {extras.map(magia).filter(Boolean).join(", ")}.</p>}
    </section>}
    {depois.length > 0 && <section aria-label="Nos próximos níveis">
      <h4>Nos próximos níveis</h4>
      {depois.map(n => <SecaoRecolhivel key={n.nivel} titulo={`Nível ${n.nivel}`} resumo={[...n.itens.map(f => nome(f.id)), ...(n.magias.length ? ["Magias"] : [])].join(", ")}><Itens nivel={n}/></SecaoRecolhivel>)}
    </section>}
  </div>;
}

/** Prévia da classe: o que cada nível dela traz. */
export function PreviaDaClasse({ classId, nivelAtual, somenteFuturos }: { classId: string; nivelAtual: number; somenteFuturos?: boolean }) {
  const sub = nivelDaSubclasse2014(classId);
  return <>
    <ProgressaoDeBeneficios niveis={progressaoDaClasse2014(classId)} nivelAtual={nivelAtual} somenteFuturos={somenteFuturos}/>
    <p className="muted">A subclasse é escolhida no nível {sub} desta classe e acrescenta as próprias características.</p>
  </>;
}

/** Classe a que pertence uma escolha de subclasse (`subclass` ou `mc:<classe>:subclass`). */
const classeDaEscolha = (draft: CharacterDraft, id: string) => (id.startsWith("mc:") ? id.split(":")[1]! : draft.classId);
export const ehEscolhaDeSubclasse = (c: Choice2014) => semPrefixo(c.id) === "subclass";

export function EscolhaDeSubclasse({ draft, choice, onChange }: { draft: CharacterDraft; choice: Choice2014; onChange: (d: CharacterDraft) => void }) {
  const grupo = useId(), classId = classeDaEscolha(draft, choice.id), escolhida = selected2014(draft, choice.id)[0];
  const nivel = draft.classesPorNivel ? nivelNaClasse(draft, classId) : draft.level;
  const [editando, setEditando] = useState<SubclassePropria | "nova" | null>(null);
  const disponiveis = subclassesDisponiveis2014(draft, classId);
  const proprias = draft.subclassesProprias ?? [];
  const salvar = (s: SubclassePropria) => {
    onChange(decide2014({ ...draft, subclassesProprias: [...proprias.filter(x => x.id !== s.id), s] }, choice.id, [s.id]));
    setEditando(null);
  };
  const remover = async (s: SubclassePropria) => {
    if (!(await confirmarApp(`Remover a subclasse “${s.nome}” desta ficha?`, { titulo: "Remover subclasse", acao: "Remover", perigo: true }))) return;
    const sem = { ...draft, subclassesProprias: proprias.filter(x => x.id !== s.id) };
    onChange(escolhida === s.id ? decide2014(sem, choice.id, []) : sem);
  };
  const sub = escolhida ? progressaoDaSubclasse2014(draft, escolhida) : null;
  return <div className="escolha-subclasse">
    <div className="opcoes-descritas" role="radiogroup" aria-label={choice.name}>
      {disponiveis.map(s => { const id = shortId(s.id); return <label key={id} className={escolhida === id ? "marcada" : ""}>
        <input type="radio" name={grupo} aria-label={nome(id)} checked={escolhida === id} onChange={() => onChange(decide2014(draft, choice.id, [id]))}/>
        <span><strong>{nome(id)}{ehSubclassePropria(id) ? " (própria)" : ""}</strong><small>{s.descricao}</small></span>
      </label>; })}
    </div>
    {!editando && <button type="button" className="btn-secondary" onClick={() => setEditando("nova")}>Cadastrar subclasse própria</button>}
    {editando && <FormSubclasse classId={classId} inicial={editando === "nova" ? null : editando} onSalvar={salvar} onCancelar={() => setEditando(null)}/>}
    {escolhida && ehSubclassePropria(escolhida) && !editando && <div className="row">
      {proprias.filter(s => s.id === escolhida).map(s => <span key={s.id} className="row">
        <button type="button" className="btn-secondary" onClick={() => setEditando(s)}>Editar subclasse própria</button>
        <button type="button" className="btn-secondary danger" onClick={() => void remover(s)}>Remover subclasse própria</button></span>)}
    </div>}
    {sub && <section className="etapa-detalhes" aria-label={`Benefícios: ${nome(escolhida!)}`}>
      <h3>{nome(escolhida!)}</h3>
      <ProgressaoDeBeneficios niveis={sub.niveis} nivelAtual={nivel} extras={sub.expandidas}/>
    </section>}
  </div>;
}

function FormSubclasse({ classId, inicial, onSalvar, onCancelar }: { classId: string; inicial: SubclassePropria | null; onSalvar: (s: SubclassePropria) => void; onCancelar: () => void }) {
  const minimo = nivelDaSubclasse2014(classId), classe = label2014(classes2014.find(c => shortId(c.id) === classId)!.id);
  const vazia = () => ({ nivel: minimo, nome: "", descricao: "" });
  const [titulo, setTitulo] = useState(inicial?.nome ?? ""), [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [habilidades, setHabilidades] = useState(inicial?.habilidades.length ? inicial.habilidades : [vazia()]);
  const [erro, setErro] = useState("");
  const mudar = (i: number, patch: Partial<SubclassePropria["habilidades"][number]>) => setHabilidades(l => l.map((h, k) => (k === i ? { ...h, ...patch } : h)));
  const salvar = () => {
    const validas = habilidades.map(h => ({ nivel: h.nivel, nome: h.nome.trim(), descricao: h.descricao.trim() })).filter(h => h.nome);
    if (!titulo.trim() || !validas.length) { setErro("Informe o nome da subclasse e ao menos uma característica com nome."); return; }
    // o identificador muda a cada edição: o catálogo em memória nunca confunde a versão antiga com a nova
    onSalvar({ id: inicial?.id ?? novoIdDeSubclasse(), classe: classId, nome: titulo.trim(), descricao: descricao.trim(), habilidades: validas.sort((a, b) => a.nivel - b.nivel) });
  };
  return <div className="form-subclasse" role="group" aria-label={`Subclasse própria de ${classe}`}>
    <h4>Subclasse própria de {classe}</h4>
    <p className="muted">Use para um suplemento da mesa ou uma criação de vocês. Fica guardada nesta ficha; escreva os textos com as suas palavras.</p>
    <label>Nome da subclasse<input maxLength={60} value={titulo} onChange={e => setTitulo(e.target.value)}/></label>
    <label>Descrição breve<textarea maxLength={300} rows={2} value={descricao} onChange={e => setDescricao(e.target.value)}/></label>
    {habilidades.map((h, i) => <fieldset key={i}>
      <legend>Característica {i + 1}</legend>
      <label>Nível<select aria-label={`Nível da característica ${i + 1}`} value={h.nivel} onChange={e => mudar(i, { nivel: Number(e.target.value) })}>
        {Array.from({ length: 21 - minimo }, (_, k) => minimo + k).map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <label>Nome<input aria-label={`Nome da característica ${i + 1}`} maxLength={80} value={h.nome} onChange={e => mudar(i, { nome: e.target.value })}/></label>
      <label>O que faz<textarea aria-label={`Descrição da característica ${i + 1}`} maxLength={1000} rows={3} value={h.descricao} onChange={e => mudar(i, { descricao: e.target.value })}/></label>
      {habilidades.length > 1 && <button type="button" className="btn-link" onClick={() => setHabilidades(l => l.filter((_, k) => k !== i))}>Remover característica {i + 1}</button>}
    </fieldset>)}
    {erro && <p className="notice err" role="alert">{erro}</p>}
    <div className="row">
      <button type="button" className="btn-secondary" disabled={habilidades.length >= 20} onClick={() => setHabilidades(l => [...l, vazia()])}>Adicionar característica</button>
      <button type="button" className="btn-primary" onClick={salvar}>Salvar subclasse</button>
      <button type="button" className="btn-secondary" onClick={onCancelar}>Cancelar</button>
    </div>
  </div>;
}
