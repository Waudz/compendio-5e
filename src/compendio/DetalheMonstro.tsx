// Detalhe (ficha) de um monstro SRD 2014. Textos em português traduzidos pelo tradutor do Compêndio 1.0; o original em inglês fica disponível
// em cada característica/ação traduzida, e o que não pôde ser traduzido com segurança aparece no original, com aviso.
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import type { Monstro } from "../catalogue/sistemas/dnd5e-2014/esquemas";
import { formatarDeslocamento, formatarModificador, formatarSentidos, modificadorDe } from "../catalogue/sistemas/dnd5e-2014/formatar";
import { rotuloAmbiente, rotuloGrupoAcao, rotuloPericia, tamanhoDoTipo, rotuloTipoCriatura, siglaAtributo } from "../catalogue/sistemas/dnd5e-2014/rotulos";
import { MolduraAtributo } from "../dnd/elementos";
import { RolagensDeAtaque } from "../dnd/CartaoAtaque";
import { formulaDaOpcao, lerAtaque } from "../dnd/rolagens";
import { LinhaHabilidade } from "../ficha/LinhaHabilidade";
import { ROTULO_ACAO, type TipoAcao } from "../ficha/regrasFicha";
import { rotuloAtributo } from "../criador/rotulos";

const ORDEM = ["str", "dex", "con", "int", "wis", "cha"] as const;
const GRUPOS = ["ACTION", "BONUS_ACTION", "REACTION", "LEGENDARY_ACTION", "LAIR_ACTION"] as const;
const ACAO_DO_GRUPO: Record<(typeof GRUPOS)[number], TipoAcao | null> = { ACTION: "acao", BONUS_ACTION: "bonus", REACTION: "reacao", LEGENDARY_ACTION: "especial", LAIR_ACTION: "especial" };
type Texto = Monstro["tracos"][number];

const ehLetra = (c: string | undefined) => c !== undefined && /\p{L}|-/u.test(c);

/** Transforma os nomes das magias citadas (em minúsculas, como estão no texto) em botões que abrem a magia no catálogo. Texto sem `magias` volta inalterado. */
export function ligarMagias(texto: string, magias: Texto["magias"], onAbrir?: (id: string) => void): ReactNode[] {
  if (!magias || !onAbrir) return [texto];
  const porNome = new Map(magias.map(m => [m.nome, m.id]));
  const nomes = [...porNome.keys()].sort((a, b) => b.length - a.length);   // o nome mais longo primeiro ("detectar magia" antes de "magia")
  const partes: ReactNode[] = []; let ultimo = 0, i = 0;
  while (i < texto.length) {
    const nome = ehLetra(texto[i - 1]) ? undefined : nomes.find(n => texto.startsWith(n, i) && !ehLetra(texto[i + n.length]));
    if (!nome) { i++; continue; }
    if (i > ultimo) partes.push(texto.slice(ultimo, i));
    const id = porNome.get(nome)!;
    partes.push(<button key={`${i}-${id}`} type="button" className="splink" aria-label={`Abrir a magia ${nome}`} onClick={() => onAbrir(id)}>{nome}</button>);
    i += nome.length; ultimo = i;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

function Habilidade({ h, onAbrirMagia, acao = null }: { h: Texto; onAbrirMagia?: (id: string) => void; acao?: TipoAcao | null }) {
  const ataque = lerAtaque(h.t);
  const resumo = ataque ? `${ataque.bonus < 0 ? "−" : "+"}${Math.abs(ataque.bonus)} para atingir${ataque.dano[0] ? ` · ${formulaDaOpcao(ataque.dano[0])}` : ""}` : undefined;
  return <LinhaHabilidade rotulo={h.n} titulo={h.n} resumo={resumo} acao={acao}>
    <p className="ficha-texto">{h.magias ? h.t.split(/\n/).map((l, i) => <span key={i} className="cat-linha-magias">{ligarMagias(l, h.magias, onAbrirMagia)}</span>) : h.t}</p>
    {ataque && <RolagensDeAtaque nome={h.n} ataque={ataque}/>}
    {h.tr && h.orig && <details className="muted"><summary>Texto original (inglês)</summary><p>{h.orig}</p></details>}
    {!h.tr && <p className="muted cat-sem-traducao">Ainda sem tradução: texto original em inglês.</p>}
  </LinhaHabilidade>;
}

export const linhaDeTipo = (m: Monstro) => `${rotuloTipoCriatura(m.tipo)} ${tamanhoDoTipo(m.tipo, m.tamanho).toLocaleLowerCase("pt-BR")}${m.tendencia ? `, ${m.tendencia.toLocaleLowerCase("pt-BR")}` : ""}`;

/** Aba "Ficha": o que complementa o cabeçalho (atributos, salvaguardas, perícias, defesas, sentidos, idiomas). */
export function FichaDoMonstro({ monstro: m, semAtributos }: { monstro: Monstro; /** Visão do jogador sem esse bloco liberado. */ semAtributos?: boolean }) {
  const bonus = (r: Record<string, number> | undefined, nome: (id: string) => string) => Object.entries(r ?? {}).map(([a, v]) => [nome(a), formatarModificador(v)] as const);
  const salvaguardas = bonus(m.salvaguardas as Record<string, number> | undefined, siglaAtributo), pericias = bonus(m.pericias, rotuloPericia);
  const linhas: [string, string][] = [];
  if (m.defesas.vulnerabilidadesTexto) linhas.push(["Vulnerabilidades", m.defesas.vulnerabilidadesTexto]);
  if (m.defesas.resistenciasTexto) linhas.push(["Resistências", m.defesas.resistenciasTexto]);
  if (m.defesas.imunidadesTexto) linhas.push(["Imunidades a dano", m.defesas.imunidadesTexto]);
  if (m.defesas.condicoesTexto) linhas.push(["Imunidades a condições", m.defesas.condicoesTexto]);
  // a percepção passiva já está no cabeçalho
  const sentidos = formatarSentidos(m).replace(/(, )?Percepção passiva \d+$/, "");
  if (sentidos) linhas.push(["Sentidos", sentidos]);
  if (m.idiomas) linhas.push(["Idiomas", m.idiomas]);
  if (m.ambientes.length) linhas.push(["Ambientes", m.ambientes.map(rotuloAmbiente).join(", ")]);
  const pares = (lista: readonly (readonly [string, string])[]) => <ul className="ficha-duas-colunas">{lista.map(([r, v]) => <li key={r}><span className="ficha-marca ativa" aria-hidden="true"/><span>{r}</span><strong>{v}</strong></li>)}</ul>;
  return <>
    {!semAtributos && <section className="ficha-bloco ficha-bloco-aberto" aria-label="Atributos">
      <h2>Atributos</h2>
      <div className="ficha-atributos">{ORDEM.map(a => <MolduraAtributo key={a} nome={rotuloAtributo(a)} valor={m.atributos[a]} modificador={modificadorDe(m.atributos[a])}/>)}</div>
    </section>}
    {salvaguardas.length > 0 && <section className="ficha-bloco" aria-label="Testes de resistência"><h2>Testes de resistência</h2>{pares(salvaguardas)}</section>}
    {pericias.length > 0 && <section className="ficha-bloco" aria-label="Perícias"><h2>Perícias</h2>{pares(pericias)}</section>}
    {linhas.length > 0 && <section className="ficha-bloco" aria-label="Defesas, sentidos e idiomas">
      <h2>Defesas, sentidos e idiomas</h2>
      <dl className="ficha-dados">{linhas.map(([r, v]) => <div key={r} className="ficha-par"><dt>{r}</dt><dd>{v}</dd></div>)}</dl>
    </section>}
  </>;
}

/** Aba "Habilidades": características, ações por grupo e formas alternativas. */
/** Traços de conjuração (normal ou inata): é o que o bloco de estatísticas mostra na aba Magias. */
export const conjuraNoBloco = (m: Monstro) => m.tracos.some(t => /conjura/i.test(t.n));
export function HabilidadesDoMonstro({ monstro, onAbrirMagia, parte }: { monstro: Monstro; onAbrirMagia?: (id: string) => void; /** Na ficha em abas, a conjuração fica separada. */ parte?: "magias" | "resto" }) {
  const daParte = (t: Monstro["tracos"][number]) => !parte || /conjura/i.test(t.n) === (parte === "magias");
  const m = { ...monstro, tracos: monstro.tracos.filter(daParte), acoes: parte === "magias" ? [] : monstro.acoes, formas: parte === "magias" ? undefined : monstro.formas };
  // na aba Habilidades da ficha: a mesma pesquisa e o mesmo filtro por ação das habilidades de personagem
  const [busca, setBusca] = useState(""), [buscando, setBuscando] = useState(false), [filtro, setFiltro] = useState<TipoAcao | "todas">("todas");
  const naFicha = parte === "resto", termo = busca.trim().toLocaleLowerCase("pt-BR");
  const acaoDe = (a: Monstro["tracos"][number]) => ACAO_DO_GRUPO[a.grupo ?? "ACTION"];
  const presentes = new Set<TipoAcao>([...(m.tracos.length ? ["passiva" as const] : []), ...m.acoes.flatMap(a => acaoDe(a) ?? [])]);
  const tipos = (Object.keys(ROTULO_ACAO) as TipoAcao[]).filter(t => presentes.has(t));
  const passa = (a: Monstro["tracos"][number], acao: TipoAcao | null) => (filtro === "todas" || acao === filtro) && (!termo || a.n.toLocaleLowerCase("pt-BR").includes(termo));
  const tracos = m.tracos.filter(t => passa(t, "passiva")), acoes = m.acoes.filter(a => passa(a, acaoDe(a)));
  return <>
    {naFicha && m.tracos.length + m.acoes.length > 0 && <>
      <div className="hab-topo-aba"><h2>Habilidades</h2>
        <button type="button" className="ficha-acao-discreta" aria-label="Pesquisar habilidades" aria-expanded={buscando} onClick={() => { setBuscando(b => !b); setBusca(""); }}><Search size={15} aria-hidden="true"/></button></div>
      {buscando && <input type="search" className="ficha-busca" aria-label="Pesquisar nas habilidades" placeholder="Nome da habilidade" value={busca} onChange={e => setBusca(e.target.value)}/>}
      {tipos.length > 1 && <div className="ficha-filtro-acao" role="group" aria-label="Filtrar por tipo de ação">{(["todas", ...tipos] as const).map(t => <button key={t} type="button" className={filtro === t ? "ativo" : ""} aria-pressed={filtro === t} onClick={() => setFiltro(t)}>{t === "todas" ? "Todas" : ROTULO_ACAO[t]}</button>)}</div>}
      {tracos.length + acoes.length === 0 && <p className="muted" role="status">Nenhuma habilidade corresponde à pesquisa.</p>}
    </>}
    {tracos.length > 0 && <section aria-label="Características" className="ficha-bloco cat-texto"><h2>Características</h2><ul className="hab-lista">{tracos.map(t => <Habilidade key={m.tracos.indexOf(t)} h={t} onAbrirMagia={onAbrirMagia} acao="passiva"/>)}</ul></section>}
    {GRUPOS.map(g => { const lista = acoes.filter(a => (a.grupo ?? "ACTION") === g); return lista.length === 0 ? null :
      <section key={g} aria-label={rotuloGrupoAcao(g)} className="ficha-bloco cat-texto"><h2>{rotuloGrupoAcao(g)}</h2><ul className="hab-lista">{lista.map(a => <Habilidade key={m.acoes.indexOf(a)} h={a} onAbrirMagia={onAbrirMagia} acao={ACAO_DO_GRUPO[g]}/>)}</ul></section>; })}
    {m.formas && <section aria-label="Formas" className="ficha-bloco cat-texto sem-gesto"><h2>Formas</h2>
      <p className="muted">Esta ficha reúne todas as formas. Dados mecânicos de cada uma:</p>
      <div className="ficha-tabela"><table className="cat-formas"><thead><tr><th scope="col">Forma</th><th scope="col">CA</th><th scope="col">PV</th><th scope="col">Deslocamento</th><th scope="col">Ações</th></tr></thead>
        <tbody>{m.formas.map(f => <tr key={f.id}><th scope="row">{f.rotulo}</th><td>{f.ca}</td><td>{f.pv}</td><td>{formatarDeslocamento(f.deslocamento)}</td>
          <td>{f.acoes.length ? f.acoes.map(a => [...m.acoes, ...m.tracos].find(x => x.en === a)?.n ?? a).join(", ") : "nenhuma"}</td></tr>)}</tbody></table></div></section>}
  </>;
}

export function FonteDoMonstro({ monstro: m, personalizado = false }: { monstro: Monstro; personalizado?: boolean }) {
  if (personalizado) return null;
  // um só aviso, recolhido ao fim da ficha: origem, unidades e tradução
  return <details className="muted fonte"><summary>Fonte e tradução</summary>
    {m.origem === "legado"
      ? <p className="muted fonte" role="note">Origem: Compêndio 1.0 (legado). <strong>Não confirmado no SRD 5.1</strong>: não é tratado como conteúdo SRD até a origem e a licença serem esclarecidas · identificador <code>{`legado:monster:${m.id}:1`}</code>.</p>
      : <p className="muted fonte">Distâncias em metros (pés × 0,3).</p>}
    <p className="muted fonte" role="note">Tradução para o português produzida com apoio de IA (a partir do Compêndio 1.0 e de complementos), <strong>ainda sem revisão humana</strong>. Em caso de dúvida sobre uma regra, vale o texto original em inglês.</p>
  </details>;
}

/** Todas as partes em sequência (sem abas nem o cabeçalho da ficha). */
export function DetalheMonstro({ monstro, onAbrirMagia, personalizado = false }: { monstro: Monstro; onAbrirMagia?: (id: string) => void; personalizado?: boolean }) {
  return <><p className="muted cat-linha-tipo">{linhaDeTipo(monstro)}</p><FichaDoMonstro monstro={monstro}/><HabilidadesDoMonstro monstro={monstro} onAbrirMagia={onAbrirMagia}/><FonteDoMonstro monstro={monstro} personalizado={personalizado}/></>;
}
