// Janela única de adicionar combatentes: pesquisa, filtros, várias escolhas e uma só confirmação. Não ocupa espaço na página.
import "./adicionar-combatentes.css";
import { Eye, Plus, Swords } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAventureiros } from "./AventureirosContext";
import { BarraExcedente } from "./BarraExcedente";
import { useVersaoCatalogo } from "./catalogue/campanha";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import type { Encontro } from "./combate";
import { useConhecimento, type Conhecimento } from "./compendio/conhecimento";
import { Aviso } from "./Diario";
import { FichaDaInstancia } from "./FichaDaInstancia";
import { temFicha, useBancoDeNpcs, useCriaturasDeNpc, useVidas } from "./npc/estado";
import type { NpcEscolhido } from "./npc/SeletorNpc";
import { lerPvFicha } from "./pvFicha";
import { useFichas } from "./RegistrosContext";
import { RetratoDeCriatura, RetratoQuadrado } from "./RetratoCombate";
import { nomeDoRegistro } from "./rules/nome-exibicao";
import { SeletorEncontro } from "./SeletorEncontro";
import { ControleDeQuantidade } from "./ui/ControleDeQuantidade";
import { Modal } from "./ui/Modal";

const abas = ["Todos", "Personagens", "Bestiário", "Encontros preparados", "Combatente avulso"] as const;
type Aba = typeof abas[number];
const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
export type EscolhaDeCombatentes = {
  personagens: { id: string; nome: string; pvMax: number; pvAtual: number }[];
  npcs: NpcEscolhido[];
  monstros: { monstro: Monstro; quantidade: number }[];
  /** null = rolar d20 para cada criatura. */ iniciativa: number | null;
};
type Props = {
  campaignId: string; encontros: readonly Encontro[] | null; emCombate: ReadonlySet<string>;
  adicionar: (escolha: EscolhaDeCombatentes) => void; enviar: (enc: Encontro) => void; avulso: ReactNode;
  /** Combate ainda em preparação: as iniciativas são informadas na própria preparação, nada é rolado ao incluir. */ preparando?: boolean;
};
type Pessoa = { id: string; nome: string; classe: string; busca?: string; retratoUrl?: string | null };

export function BuscaCombatentes({ lateral, ...props }: Props & { /** Controles que ficam na mesma linha do botão, no lado oposto. */ lateral?: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return <><div className="ini-adicionar"><button type="button" className="btn-secondary ini-abrir-busca" aria-haspopup="dialog" onClick={() => setAberta(true)}><Plus size={16} aria-hidden="true"/> Adicionar combatentes</button>{lateral}</div>
    {aberta && <Janela {...props} aoFechar={() => setAberta(false)}/>}</>;
}

function Janela({ campaignId, encontros, emCombate, adicionar, enviar, avulso, preparando, aoFechar }: Props & { aoFechar: () => void }) {
  const [entrou, setEntrou] = useState("");
  const [aba, setAba] = useState<Aba>("Todos"), [busca, setBusca] = useState("");
  const fonte = useAventureiros(), fichas = useFichas(), banco = useBancoDeNpcs(), conhecimento = useConhecimento(), criaturas = useCriaturasDeNpc(banco), vidas = useVidas(banco), catalogo = useVersaoCatalogo();
  const [pessoas, setPessoas] = useState<Pessoa[] | "erro">(), [monstros, setMonstros] = useState<readonly Monstro[] | "erro">(), [tentativa, setTentativa] = useState(0);
  const [marcados, setMarcados] = useState<string[]>([]), [quantos, setQuantos] = useState<Record<string, number>>({}), [mortos, setMortos] = useState(false);
  const [modo, setModo] = useState<"rolar" | "definir">("rolar"), [valor, setValor] = useState(""), [erro, setErro] = useState<string | null>(null), [lendo, setLendo] = useState(false);
  const [encontro, setEncontro] = useState<Encontro | null>(null), [vendo, setVendo] = useState<Monstro>();
  useEffect(() => { if (!fonte) return; let vivo = true; fonte.listar(campaignId).then(r => { if (vivo) setPessoas(r.ok ? r.data : "erro"); }, () => { if (vivo) setPessoas("erro"); }); return () => { vivo = false; }; }, [fonte, campaignId, tentativa]);
  useEffect(() => { let vivo = true; import("./catalogue/contratos").then(c => c.todosOsMonstros()).then(l => { if (vivo) setMonstros(l); }, () => { if (vivo) setMonstros("erro"); }); return () => { vivo = false; }; }, [catalogo, tentativa]);

  const q = sem(busca.trim());
  const vivoOuPedido = (id: string) => mortos || vidas.estadoDe(id) !== "morto";
  const mostraPessoas = aba === "Todos" || aba === "Personagens";
  // quem já está no combate não aparece: a janela só mostra quem ainda pode entrar
  const listaPessoas = Array.isArray(pessoas) ? pessoas.filter(p => !emCombate.has(`personagem:${p.id}`) && vivoOuPedido(p.id) && (sem(`${p.nome} ${p.busca ?? ""}`).includes(q) || sem(p.classe).includes(q))) : [];
  const comFicha = banco ? conhecimento.items.filter(temFicha) : [];
  const listaNpcsTodos = comFicha.filter(e => !emCombate.has(`personagem:${e.id}`) && !emCombate.has(`npc:${e.id}`) && vivoOuPedido(e.id) && sem(`${e.title} ${e.fields?.nickname ?? ""}`).includes(q));
  /** Companheiros do grupo (marcados no NPC) vêm numa seção própria e entram junto de "Selecionar todos os aventureiros". */
  const companheiros = listaNpcsTodos.filter(e => e.fields?.companion === "sim"), listaNpcs = listaNpcsTodos.filter(e => e.fields?.companion !== "sim");
  const haMortos = [...(Array.isArray(pessoas) ? pessoas : []), ...comFicha].some(e => vidas.estadoDe(e.id) === "morto");
  // o catálogo tem centenas de criaturas: em "Todos" só aparecem ao pesquisar; no filtro, as primeiras
  const mostraMonstros = aba === "Bestiário" || (aba === "Todos" && !!q);
  const todosMonstros = Array.isArray(monstros) && mostraMonstros ? monstros.filter(m => !m.id.startsWith("custom-npc-") && (sem(m.nome).includes(q) || sem(m.en).includes(q))).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) : [];
  const listaMonstros = todosMonstros.slice(0, 30);
  const mostraEncontros = aba === "Todos" || aba === "Encontros preparados";
  const listaEncontros = (encontros ?? []).filter(e => sem(e.nome).includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const marcado = (c: string) => marcados.includes(c);
  const marcar = (c: string, v: boolean) => { setErro(null); setMarcados(a => v ? [...a, c] : a.filter(x => x !== c)); };
  const monstrosMarcados = (Array.isArray(monstros) ? monstros : []).filter(m => marcado(`m:${m.id}`));
  const total = marcados.filter(c => !c.startsWith("m:")).length + monstrosMarcados.reduce((n, m) => n + (quantos[m.id] ?? 1), 0);
  const iniciativaOk = preparando || !monstrosMarcados.length || modo === "rolar" || (valor.trim() !== "" && Number.isFinite(Number(valor)));

  const confirmar = async () => {
    setErro(null); setLendo(true);
    try {
      const escolha: EscolhaDeCombatentes = { personagens: [], npcs: [], monstros: monstrosMarcados.map(m => ({ monstro: m, quantidade: quantos[m.id] ?? 1 })), iniciativa: preparando || modo === "rolar" ? null : Number(valor) };
      // os PV vêm sempre da ficha; se uma falhar, nada entra, para a inclusão ser uma operação só
      const pvDe = async (id: string, nome: string) => {
        if (!fichas) throw new Error(`Ficha indisponível. Não foi possível adicionar ${nome}.`);
        const r = await lerPvFicha(fichas, id);
        if (!r.ok) throw new Error(`Não foi possível adicionar ${nome}: ${r.erro}`);
        return { pvMax: r.dados.max, pvAtual: r.dados.atual };
      };
      // as fichas são lidas ao mesmo tempo (antes, uma depois da outra)
      // (sem ninguém com ficha marcado, nada espera: monstros e avulsos entram na hora)
      const comPv = (Array.isArray(pessoas) ? pessoas : []).filter(p => marcado(`p:${p.id}`)), npcsComPv = comFicha.filter(e => marcado(`n:${e.id}`) && e.characterSheet);
      if (comPv.length) escolha.personagens = await Promise.all(comPv.map(async p => ({ id: p.id, nome: p.nome, ...await pvDe(p.id, p.nome) })));
      const npcsComFicha = new Map(npcsComPv.length ? await Promise.all(npcsComPv.map(async e => [e.id, await pvDe(e.id, nomeDoRegistro(e))] as const)) : []);
      for (const e of comFicha) if (marcado(`n:${e.id}`)) {
        const nome = nomeDoRegistro(e);
        if (e.characterSheet) { escolha.npcs.push({ id: e.id, nome, tipo: "personagem", ...npcsComFicha.get(e.id)! }); continue; }
        const m = criaturas.get(e.id);
        if (!m) throw new Error(`A ficha de ${nome} ainda está carregando.`);
        escolha.npcs.push({ id: e.id, nome, tipo: "npc", pvMax: m.pv, pvAtual: Math.min(m.pv, vidas.mapa.get(e.id)?.pv ?? m.pv), ca: m.ca, destreza: m.atributos.dex });
      }
      adicionar(escolha); aoFechar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível adicionar."); }
    finally { setLendo(false); }
  };

  const linha = (chave: string, nome: string, detalhe: string, imagem: ReactNode, rotulo: string, jaEsta: boolean, extra?: ReactNode) => <li key={chave}>
    <label className={jaEsta ? "ac-linha indisponivel" : "ac-linha"}>
      <input type="checkbox" className="sel-circulo" aria-label={`Selecionar ${rotulo}`} disabled={jaEsta} checked={!jaEsta && marcado(chave)} onChange={e => marcar(chave, e.target.checked)}/>
      {imagem}<span className="ac-nome"><strong>{nome}</strong><small>{[detalhe, jaEsta ? "Já está no combate" : ""].filter(Boolean).join(" · ")}</small></span>
    </label>{extra}</li>;
  /** "Selecionar todos" de uma seção; com todos já marcados, o mesmo botão vira "Limpar seleção". */
  const alternarGrupo = (chaves: string[], rotulo: string) => {
    const todos = chaves.length > 0 && chaves.every(marcado);
    return <button type="button" className="btn-link" disabled={!chaves.length} aria-label={todos ? `Limpar seleção de ${rotulo}` : `Selecionar todos os ${rotulo}`}
      onClick={() => { setErro(null); setMarcados(a => (todos ? a.filter(c => !chaves.includes(c)) : [...new Set([...a, ...chaves])])); }}>{todos ? "Limpar seleção" : "Selecionar todos"}</button>;
  };
  const npcLinha = (e: Conhecimento) => linha(`n:${e.id}`, nomeDoRegistro(e), `NPC${vidas.estadoDe(e.id) === "morto" ? " · morto" : ""}`, <RetratoQuadrado tipo="npc" tamanho={36}/>, nomeDoRegistro(e), emCombate.has(`personagem:${e.id}`) || emCombate.has(`npc:${e.id}`));

  return <Modal titulo="Adicionar combatentes" onFechar={aoFechar} largura={720} sistema="sistema-dnd" alturaFixa ocupado={lendo} acoes={aba === "Combatente avulso" ? <button type="button" className="btn-secondary" onClick={aoFechar}>Fechar</button> : <>
    <button type="button" className="btn-secondary" onClick={aoFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!total || !iniciativaOk || lendo} onClick={() => void confirmar()}><Swords size={14} aria-hidden="true"/> {lendo ? "Adicionando…" : `Adicionar ${total || ""} ao combate`}</button></>}>
    <div className="ac-corpo">
      <BarraExcedente className="ini-fontes" rotulo="Fontes de combatentes" itens={abas} ativo={aba} onSelecionar={v => { setAba(v); setBusca(""); }}/>
      {aba === "Combatente avulso" ? <><p className="muted">Crie um combatente que não está no catálogo.</p>
        <div onSubmitCapture={e => setEntrou((e.target as HTMLFormElement).querySelector("input")?.value.trim() ?? "")}>{avulso}</div>
        {entrou && <p className="ac-entrou" role="status">{entrou} entrou no combate.</p>}</> : <>
        <label className="ac-busca">Buscar combatentes<input type="search" value={busca} placeholder="Personagens, monstros ou encontros…" onChange={e => setBusca(e.target.value)}/></label>
        {erro && <Aviso erro t={erro}/>}
        {!preparando && monstrosMarcados.length > 0 && <fieldset className="ac-iniciativa"><legend>Iniciativa das criaturas do Bestiário</legend>
          <label><input type="radio" name="ac-iniciativa" checked={modo === "rolar"} onChange={() => setModo("rolar")}/> Rolar d20 para cada</label>
          <label><input type="radio" name="ac-iniciativa" checked={modo === "definir"} onChange={() => setModo("definir")}/> Definir o valor</label>
          {modo === "definir" && <label>Valor<input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)}/></label>}
        </fieldset>}
        {mostraPessoas && <section aria-label="Personagens da campanha"><h3>Aventureiros</h3>
          {(listaPessoas.length > 0 || companheiros.length > 0) && alternarGrupo([...listaPessoas.map(p => `p:${p.id}`), ...companheiros.map(e => `n:${e.id}`)], "aventureiros")}
          {!fonte ? <p className="muted">Não foi possível acessar os personagens da campanha.</p>
            : pessoas === undefined ? <p className="muted" role="status">Carregando personagens…</p>
            : pessoas === "erro" ? <Aviso erro t="Não foi possível carregar os personagens da campanha." onRetry={() => setTentativa(n => n + 1)}/>
            : !listaPessoas.length && !listaNpcs.length && !companheiros.length ? <p className="muted">{busca ? "Nenhum resultado." : pessoas.length ? "Todos os aventureiros já estão no combate." : "Nenhum personagem nesta campanha."}</p> : null}
          <ul className="ac-lista">{listaPessoas.map(p => linha(`p:${p.id}`, p.nome, p.classe, <RetratoQuadrado tipo="personagem" tamanho={36} src={p.retratoUrl}/>, `${p.nome} (personagem)`, emCombate.has(`personagem:${p.id}`)))}</ul>
          {companheiros.length > 0 && <section aria-label="Companheiros"><h3>Companheiros</h3>
            {alternarGrupo(companheiros.map(e => `n:${e.id}`), "companheiros")}
            <ul className="ac-lista">{companheiros.map(e => linha(`n:${e.id}`, nomeDoRegistro(e), `Companheiro${vidas.estadoDe(e.id) === "morto" ? " · morto" : ""}`, <RetratoQuadrado tipo="npc" tamanho={36}/>, nomeDoRegistro(e), false))}</ul></section>}
          {listaNpcs.length > 0 && <section aria-label="NPCs aliados"><h3>NPCs aliados</h3>
            {alternarGrupo(listaNpcs.map(e => `n:${e.id}`), "NPCs aliados")}
            <ul className="ac-lista">{listaNpcs.map(npcLinha)}</ul></section>}
          {haMortos && <label className="cd-check"><input type="checkbox" checked={mortos} onChange={e => setMortos(e.target.checked)}/> Incluir mortos</label>}
        </section>}
        {mostraMonstros && <section aria-label="Bestiário"><h3>Bestiário</h3>
          {vendo && <FichaDaInstancia monstroId={vendo.id} nome={vendo.nome} instancia={{}} onFechar={() => setVendo(undefined)} rodape={<button type="button" className="btn-primary" onClick={() => { if (!marcado(`m:${vendo.id}`)) marcar(`m:${vendo.id}`, true); setVendo(undefined); }}><Plus size={14} aria-hidden="true"/> Selecionar {vendo.nome}</button>}/>}
          {monstros === undefined ? <p className="muted" role="status">Carregando o Bestiário…</p> : monstros === "erro" ? <Aviso erro t="Não foi possível carregar o Bestiário." onRetry={() => setTentativa(n => n + 1)}/> : !listaMonstros.length ? <p className="muted">Nenhum resultado.</p> : null}
          <ul className="ac-lista">{listaMonstros.map(m => linha(`m:${m.id}`, m.nome, `PV ${m.pv} · CA ${m.ca}`, <RetratoDeCriatura id={m.id} tipoCriatura={m.tipo} tamanho={36}/>, `${m.nome} do Bestiário`, false, <span className="ac-extra">
            {marcado(`m:${m.id}`) && <ControleDeQuantidade valor={quantos[m.id] ?? 1} min={1} max={20} rotulo={m.nome} atraso={0} onAjustar={d => setQuantos(a => ({ ...a, [m.id]: Math.min(20, Math.max(1, (a[m.id] ?? 1) + d)) }))}/>}
            <button type="button" className="icon-btn" aria-label={`Ver ficha de ${m.nome}`} title="Ver ficha" onClick={() => setVendo(m)}><Eye size={15} aria-hidden="true"/></button></span>))}</ul>
          {todosMonstros.length > listaMonstros.length && <p className="muted">Mostrando {listaMonstros.length} de {todosMonstros.length}. Pesquise para ver outras.</p>}
        </section>}
        {aba === "Todos" && !q && <p className="muted">Pesquise para encontrar criaturas do Bestiário.</p>}
        {mostraEncontros && (aba !== "Todos" || encontros === null || listaEncontros.length > 0) && <section aria-label="Encontros preparados"><h3>Encontros preparados</h3>
          {encontros === null ? <p className="muted" role="status">Carregando encontros…</p> : !encontros.length ? <p className="muted">Nenhum encontro preparado. Crie um em Encontros.</p> : null}
          <ul className="ac-lista">{listaEncontros.map(e => <li key={e.id}><button type="button" className="ac-linha ac-abrir" aria-label={`Selecionar encontro ${e.nome}`} onClick={() => setEncontro(e)}>
            <RetratoQuadrado tipo="monstro" tamanho={36} icone={Swords}/><span className="ac-nome"><strong>{e.nome}</strong><small>{e.participantes.reduce((n, p) => n + p.quantidade, 0)} criaturas · escolher quais entram</small></span></button></li>)}</ul>
        </section>}
        {encontro && <SeletorEncontro automatico emCombate={emCombate} encontros={[encontros?.find(e => e.id === encontro.id) ?? encontro]} onEnviar={e => { enviar(e); aoFechar(); }} aoFechar={() => setEncontro(null)}/>}
      </>}
    </div>
  </Modal>;
}
