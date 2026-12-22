import { CuraPelasMaos } from "./DialogosItem";
import { ERRO_SEM_CURA_NO_SERVIDOR } from "../fichas";
// Aba "Habilidades": favoritos, ataques e habilidades por origem. Cada habilidade tem UM cartão com ação, usos, efeitos e descrição.
// Recursos usados por várias habilidades têm um só contador. Magias ficam na aba Magias; aqui aparecem apenas as favoritas.
import { nivelNaClasse } from "../criador/classes-do-personagem";
import { RolagensDeAtaque } from "../dnd/CartaoAtaque";
import { LinhaHabilidade as Linha } from "./LinhaHabilidade";
import { Gift, Plus, Search, Star } from "lucide-react";
import { useState, type ReactNode } from "react";
import { srdItem } from "../catalogue/srd-2014-items";
import { resourceLabel2014, shortId, spells2014 } from "../criador/regras-2014";
import { rotuloAtributo } from "../criador/rotulos";
import { avisarAtencao, avisarSucesso } from "../ui/aviso";
import { ATRIBUTOS_CONJ, comEstado, concedidosAtivos, MAX_CONCEDIDOS, MAX_RECURSOS, recargaDoPersonagem, somaTemporaria, type Concedido, type RecursoPersonalizado, type TipoConcedido } from "./estadoJogo";
import { Favorito } from "./Favorito";
import { Marcadores } from "./Marcadores";
import { acoesDeClasse, espacoEmPontos, executarAcao, pontosEmEspaco, recuperacaoArcana, type AcaoDeClasse } from "./acoesDeClasse";
import { Usos } from "./magiasUI";
import { Minus, Plus as Mais } from "lucide-react";
import { municaoNoInventario } from "./municao";
import { changeInventoryInstanceQuantity } from "../rules/character-domain";
import { naOrdemDosFavoritos, OrdemDosFavoritos } from "./OrdemDosFavoritos";
import { caracteristicasDaFicha, dadosDaArma, formulaDano, ROTULO_ACAO, type Caracteristica, type OrigemCaracteristica, type TipoAcao } from "./regrasFicha";
import { novoId, sinal, type PropsAba } from "./tipos";

export type FiltroHab = "todas" | "favoritas" | TipoAcao;
const FILTROS_HAB: [FiltroHab, string][] = [["todas", "Todas"], ["favoritas", "Favoritas"], ["acao", ROTULO_ACAO.acao], ["bonus", ROTULO_ACAO.bonus], ["reacao", ROTULO_ACAO.reacao], ["passiva", ROTULO_ACAO.passiva], ["especial", ROTULO_ACAO.especial]];
/** Categorias das características, na ordem em que aparecem. */
const CATEGORIAS: { id: string; titulo: string; origens: OrigemCaracteristica[] }[] = [
  { id: "classe", titulo: "Habilidades de classe e subclasse", origens: ["Classe", "Subclasse"] },
  { id: "raca", titulo: "Habilidades raciais", origens: ["Raça"] },
  { id: "origem", titulo: "Habilidades de origem", origens: ["Origem"] },
  { id: "talentos", titulo: "Talentos", origens: ["Talento"] },
];
/** Característica que representa cada ação de classe (id curto do SRD). Sem correspondência, a ação ganha o próprio cartão. */
const CARACTERISTICA_DA_ACAO: Record<string, RegExp> = {
  "retomar-folego": /^second-wind$/, "surto-de-acao": /^action-surge/, indomavel: /^indomitable-\d/, "rajada-de-golpes": /^flurry-of-blows$/, "defesa-paciente": /^patient-defense$/,
  "passo-do-vento": /^step-of-the-wind$/, "ataque-atordoante": /^stunning-strike$/, furia: /^rage$/, "encerrar-furia": /^rage$/, "imposicao-das-maos": /^lay-on-hands$/, "sentido-divino": /^divine-sense$/, "golpe-divino": /^divine-smite$/,
  "canalizar-divindade": /^channel-divinity(-turn-undead)?$/, "preservar-a-vida": /^channel-divinity-preserve-life$/, "ira-da-tempestade": /^wrath-of-the-storm$/, "ira-destruidora": /^channel-divinity-destructive-wrath$/, "inspiracao-de-bardo": /^bardic-inspiration/, "forma-selvagem": /^wild-shape/, "recuperacao-arcana": /^arcane-recovery$/,
  "arma-sagrada": /^channel-divinity-sacred-weapon$/, "encerrar-arma-sagrada": /^channel-divinity-sacred-weapon$/, "expulsar-o-profano": /^channel-divinity-turn-the-unholy$/, "espaco-em-pontos": /^font-of-magic$/, "pontos-em-espaco": /^font-of-magic$/, "ataque-furtivo": /^sneak-attack/, "criar-protecao": /^arcane-ward$/, "registrar-presagio": /^portent$/, "colheita-novo-turno": /^grim-harvest$/, "absorver-protecao": /^arcane-ward$/, "recuperar-protecao": /^arcane-ward$/, "rolar-presagio": /^portent$/, "usar-presagio": /^portent$/, "colheita-sinistra": /^grim-harvest$/, "colheita-sinistra-necromancia": /^grim-harvest$/, "adivinhacao-especialista": /^expert-divination$/, sobrecarga: /^overchannel$/, "recuperar-transposicao": /^benign-transposition$/,
};
const ROTULO_CURTO: Record<string, string> = { "criar-protecao": "Criar barreira", "absorver-protecao": "Absorver", "recuperar-protecao": "Recuperar", "rolar-presagio": "Rolar d20", "registrar-presagio": "Registrar", "usar-presagio": "Usar dado", "colheita-sinistra": "Curar (2×)", "colheita-sinistra-necromancia": "Curar (3×)", "colheita-novo-turno": "Novo turno", "adivinhacao-especialista": "Recuperar espaço", sobrecarga: "Sobrecarregar", "recuperar-transposicao": "Recuperar uso" };
const TIPO_DA_ACAO: Record<AcaoDeClasse["tipo"], TipoAcao> = { acao: "acao", bonus: "bonus", reacao: "reacao", livre: "especial", especial: "especial" };
/** Característica que dá nome (e descrição) a um recurso compartilhado. */
const CARACTERISTICA_DO_RECURSO: Record<string, string> = { kiPoints: "ki", sorceryPoints: "font-of-magic", "channel-divinity": "channel-divinity", channelDivinityCharges: "channel-divinity-1-rest" };
/** Recursos que são uma reserva com várias formas de gastar: aparecem uma vez, em Recursos, mesmo que hoje só uma opção os use. */
const SEMPRE_COMPARTILHADOS = ["kiPoints", "channel-divinity", "channelDivinityCharges"];

export type PropsHabilidades = PropsAba & { curarComMaos?: (pontos: number, alvo: string | null, modo: "curar" | "neutralizar") => Promise<string | null>; campaignId?: string; personagemId?: string; pvMaximo?: number; /** Só o mestre entrega talentos, magias e habilidades. */ podeConceder?: boolean; filtro?: FiltroHab; onFiltro?: (f: FiltroHab) => void };

type Cartao = { chave: string; nome: string; origem: OrigemCaracteristica; carac?: Caracteristica; acoes: AcaoDeClasse[]; recursos: string[] };
type Entrada = { chave: string; nome: string; acao: TipoAcao | null; no: (local?: string) => ReactNode };

export function AbaHabilidades(p: PropsHabilidades) {
  const { draft, sheet, stats, estado, onChange, podeConceder = false, filtro: filtroDeFora, onFiltro } = p;
  const [filtroLocal, setFiltroLocal] = useState<FiltroHab>("todas");
  const [busca, setBusca] = useState(""), [buscando, setBuscando] = useState(false), [ordenando, setOrdenando] = useState(false);
  const escolhido = filtroDeFora ?? filtroLocal, filtro: FiltroHab = FILTROS_HAB.some(([v]) => v === escolhido) ? escolhido : "todas", escolherFiltro = onFiltro ?? setFiltroLocal;
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const semFiltro = filtro === "todas" && !termo;
  const concedidos = concedidosAtivos(draft, estado);
  const ataqueTemp = somaTemporaria(estado, "attacks");
  const remover = (id: string) => onChange(comEstado(draft, { concedidos: estado.concedidos.filter(c => c.id !== id) }));
  const favorito = (chave: string, nome: string) => <Favorito draft={draft} estado={estado} onChange={onChange} chave={chave} nome={nome}/>;

  // ------------------------------------------------------------ um cartão por habilidade, juntando característica, ações e recursos
  const cartoes: Cartao[] = caracteristicasDaFicha(draft, sheet, concedidos).map(c => ({ chave: `carac:${c.antes && estado.favoritos.includes(`carac:${c.antes}`) ? c.antes : c.chave}`, nome: c.nome, origem: c.origem, carac: c, acoes: [], recursos: [...c.recursos] }));
  for (const a of acoesDeClasse(draft, sheet)) {
    const re = CARACTERISTICA_DA_ACAO[a.id], furia = a.id === "encerrar-furia" ? "furia" : a.id;
    // várias faixas da mesma característica (Inspiração d6/d8...): vale a de nível mais alto
    let alvo = [...cartoes].reverse().find(c => c.carac && (re ? re.test(shortId(c.carac.chave)) : shortId(c.carac.chave) === a.id));
    alvo ??= cartoes.find(c => c.chave === `acao:${furia}`);
    if (!alvo) { alvo = { chave: `acao:${furia}`, nome: a.id === "encerrar-furia" ? "Fúria" : a.nome, origem: "Classe", acoes: [], recursos: [] }; cartoes.push(alvo); }
    // favorito guardado quando a ação ainda tinha cartão próprio continua valendo
    if (estado.favoritos.includes(`acao:${furia}`)) alvo.chave = `acao:${furia}`;
    alvo.acoes.push(a);
  }
  // o recurso fica no cartão que o usa; se vários o usam, o contador vira um cartão próprio (uma só fonte)
  const usadoPor = new Map<string, Cartao[]>();
  for (const c of cartoes) for (const a of c.acoes) { const r = a.recurso ?? (a.id === "encerrar-furia" ? "rageCount" : undefined); if (r) usadoPor.set(r, [...new Set([...(usadoPor.get(r) ?? []), c])]); }
  const compartilhados = [...usadoPor].filter(([r, l]) => l.length > 1 || SEMPRE_COMPARTILHADOS.includes(r)).map(([r]) => r);
  const donos = new Map(compartilhados.map(r => [r, cartoes.find(c => c.carac && shortId(c.carac.chave) === CARACTERISTICA_DO_RECURSO[r])] as const));
  for (const [r, l] of usadoPor) { for (const c of cartoes) c.recursos = c.recursos.filter(x => x !== r); if (!compartilhados.includes(r)) l[0].recursos.push(r); }
  for (const c of cartoes) c.recursos = c.recursos.filter(r => !compartilhados.includes(r));
  const soltos = Object.keys(sheet.resources).filter(id => id !== "hit-dice" && !id.startsWith("spell-slot-") && !compartilhados.includes(id) && !cartoes.some(c => c.recursos.includes(id)));

  const contador = (r: string) => <span key={r} className="row"><Usos draft={draft} sheet={sheet} onChange={onChange} id={r}/><small className="muted">{recargaDoPersonagem(r, draft) === "curto" ? "Descanso curto ou longo" : "Descanso longo"}</small></span>;
  const nomeDoRecurso = (r: string) => donos.get(r)?.nome ?? resourceLabel2014(r);
  const cartaoDeRecurso = (r: string) => { const dono = donos.get(r);
    return <Linha key={r} rotulo={nomeDoRecurso(r)} titulo={nomeDoRecurso(r)} resumo={dono?.carac?.valores[0] ?? "Recurso compartilhado"} acao={null} controles={contador(r)}>
      {dono?.carac && <p className="ficha-texto">{dono.carac.descricao || dono.carac.resumo}</p>}</Linha>; };

  const habilidade = (c: Cartao): Entrada => ({ chave: c.chave, nome: c.nome, acao: c.carac?.acao ?? (c.acoes[0] ? TIPO_DA_ACAO[c.acoes[0].tipo] : null),
    no: (local = "") => <CartaoDeHabilidade key={local + c.chave} {...p} item={c} favorito={favorito(c.chave, c.nome)} contador={contador} compartilhados={compartilhados}
      onRemover={podeConceder && estado.concedidos.some(x => x.id === c.carac?.chave) ? () => remover(c.carac!.chave) : undefined}/> });

  const furia = estado.furia ? Number(stats.classValues.find(v => v.chave === "furia-dano")?.valor ?? 0) : 0;
  const armasEquipadas = stats.attacks.filter(a => a.instanciaId);
  const sagradaId = estado.armaSagrada ? estado.armaSagradaItem ?? (armasEquipadas.length === 1 ? armasEquipadas[0].instanciaId : undefined) : undefined;
  const ataques: Entrada[] = [
    ...stats.attacks.map((arm, i): Entrada => { const dado = draft.inventory.find(x => x.id === arm.instanciaId)?.customName, a = dado ? { ...arm, name: dado } : arm, arma = dadosDaArma(a.id), tipoDoDano = a.tipo ?? arma?.tipo;
      // Fúria: só ataques corpo a corpo que usam Força
      const daFuria = furia && srdItem(a.id)?.arma?.alcance !== "ranged" && !(arma?.propriedades.includes("acuidade") && sheet.abilities.dex > sheet.abilities.str) ? furia : 0;
      const bonusDano = a.damageBonus + daFuria;
      const desarmadoFixo = a.id === "unarmed" && a.damage === "—";
      const formula = desarmadoFixo ? String(Math.max(0, bonusDano)) : formulaDano(a.damage, bonusDano);
      const duasMaos = a.duasMaos ?? arma?.duasMaos;
      const dano = `${formula}${tipoDoDano ? ` ${tipoDoDano}` : ""}`;
      const sagrada = sagradaId && a.instanciaId === sagradaId ? Math.max(1, Math.floor((sheet.abilities.cha - 10) / 2)) : 0;
      const acerto = a.bonus + ataqueTemp + sagrada;
      const municao = arma?.propriedades.includes("munição") ? municaoNoInventario(draft, a.id) : null;
      return { chave: `ataque:${a.id}`, nome: a.name, acao: "acao", no: (local = "") => <Linha key={local + a.id + i} rotulo={`Ataque: ${a.name}`} titulo={a.name} resumo={`${sinal(acerto)} para atingir · ${dano}${daFuria ? " (com Fúria)" : ""}${sagrada ? " (Arma Sagrada)" : ""}`} acao="acao" favorito={favorito(`ataque:${a.id}`, a.name)} controles={municao && <span className="marcadores" role="group" aria-label={`Munição de ${a.name}: ${municao.total}`}>
          <button type="button" className="ficha-remover" disabled={municao.total === 0} aria-label={`Gastar 1 de munição de ${a.name}`} onClick={() => onChange(changeInventoryInstanceQuantity(draft, municao.entradas[municao.entradas.length - 1].id, -1))}><Minus size={14} aria-hidden="true"/></button>
          <span className="marcadores-texto"><span className="ficha-usos">{municao.total}</span><small className="muted">munição</small></span>
          <button type="button" className="ficha-remover" disabled={municao.total === 0} aria-label={`Recuperar 1 de munição de ${a.name}`} onClick={() => onChange(changeInventoryInstanceQuantity(draft, municao.entradas[0].id, 1))}><Mais size={14} aria-hidden="true"/></button></span>}>
        <RolagensDeAtaque desvantagem={estado.exaustao >= 3} nome={a.name} ataque={{ bonus: acerto, dano: [...(a.damage !== "—" || desarmadoFixo ? [{ parcelas: [{ formula, tipo: tipoDoDano ?? "" }] }] : []), ...(duasMaos ? [{ parcelas: [{ formula: formulaDano(duasMaos!, bonusDano), tipo: tipoDoDano ?? "" }], condicao: "com duas mãos" }] : [])] }}/>
        <ul className="ficha-valores"><li>Ataque {sinal(acerto)}</li><li>Dano {dano}</li>{duasMaos && <li>{formulaDano(duasMaos, bonusDano)} com duas mãos</li>}{arma?.alcance && <li>Alcance {arma.alcance}</li>}</ul>
        {arma && arma.propriedades.length > 0 && <p className="muted">{arma.propriedades.join(", ")}</p>}
        {a.notas && <p className="muted">{a.notas}</p>}
        {!a.proficient && <p className="muted">Sem proficiência com esta arma.</p>}
        {a.heavyDisadvantage && <p className="muted">Arma pesada: desvantagem para tamanho Pequeno.</p>}
      </Linha> }; }),
    ...estado.ataques.map((a): Entrada => ({ chave: `ataque:${a.id}`, nome: a.nome, acao: "acao", no: (local = "") => <Linha key={local + a.id} rotulo={`Ataque: ${a.nome}`} titulo={a.nome} resumo={[a.bonus && `${a.bonus} para atingir`, a.dano].filter(Boolean).join(" · ") || "Ataque personalizado"} acao="acao" favorito={favorito(`ataque:${a.id}`, a.nome)}
      rodape={<button type="button" className="ficha-link ficha-abrir" aria-label={`Remover ataque ${a.nome}`} onClick={() => onChange(comEstado(draft, { ataques: estado.ataques.filter(x => x.id !== a.id) }))}>Remover ataque</button>}>
      {ataqueDigitado(a.bonus, a.dano) && <RolagensDeAtaque desvantagem={estado.exaustao >= 3} nome={a.nome} ataque={ataqueDigitado(a.bonus, a.dano)!}/>}
      <ul className="ficha-valores">{a.bonus && <li>Ataque {a.bonus}</li>}{a.dano && <li>Dano {a.dano}</li>}</ul>
      {a.notas && <p className="muted">{a.notas}</p>}
    </Linha> })),
  ];

  const passa = (e: Entrada) => (filtro === "todas" || (filtro === "favoritas" ? estado.favoritos.includes(e.chave) : e.acao === filtro)) && (!termo || e.nome.toLocaleLowerCase("pt-BR").includes(termo));
  const favoritos = naOrdemDosFavoritos([...ataques, ...cartoes.map(habilidade)].filter(e => estado.favoritos.includes(e.chave) && passa(e)), estado.favoritos);
  // favorito sobe para a seção do topo e sai da categoria de origem (um cartão só)
  const fora = (e: Entrada) => passa(e) && !estado.favoritos.includes(e.chave);
  // contadores que os favoritos gastam, uma vez cada
  const recursosFavoritos = compartilhados.filter(r => (usadoPor.get(r) ?? []).some(c => favoritos.some(f => f.chave === c.chave)));

  const ataquesVisiveis = ataques.filter(fora);
  const ehDono = (c: Cartao) => [...donos.values()].includes(c);
  const categorias = CATEGORIAS.map(g => ({ ...g, entradas: cartoes.filter(c => g.origens.includes(c.origem) && !ehDono(c)).map(habilidade).filter(fora) }));
  const concedidas = cartoes.filter(c => c.origem === "Concedida").map(habilidade).filter(fora);
  const nada = !semFiltro && favoritos.length + ataquesVisiveis.length + concedidas.length + categorias.reduce((s, c) => s + c.entradas.length, 0) === 0;
  const porAcao = stats.classValues.find(v => v.chave === "ataques-por-acao")?.valor;
  const linhas = (l: Entrada[], local = "") => <ul className="hab-lista">{l.map(e => e.no(local))}</ul>;
  /** Dentro de cada origem: Recursos, Ações (ação, ação bônus, reação, outros usos) e Passivas. Grupo vazio não aparece. */
  const subtitulo = (t: string) => <li key={t} className="hab-grupo">{t}</li>;
  const agrupadas = (l: Entrada[], recursos: ReactNode[] = []) => {
    const ordem: (TipoAcao | null)[] = ["acao", "bonus", "reacao", "especial"];
    const acoes = l.filter(e => ordem.includes(e.acao)).sort((a, b) => ordem.indexOf(a.acao) - ordem.indexOf(b.acao));
    const passivas = l.filter(e => !ordem.includes(e.acao));
    return <ul className="hab-lista">
      {recursos.length > 0 && <>{subtitulo("Recursos")}{recursos}</>}
      {acoes.length > 0 && <>{subtitulo("Ações")}{acoes.map(e => e.no())}</>}
      {passivas.length > 0 && <>{subtitulo("Passivas")}{passivas.map(e => e.no())}</>}
    </ul>;
  };
  const temPersonalizadas = concedidas.length > 0 || (semFiltro && (estado.recursos.length > 0 || podeConceder));

  return <div className="ficha-pilha">
    <div className="hab-topo-aba"><h2>Habilidades</h2>
      <button type="button" className="ficha-acao-discreta" aria-label="Pesquisar habilidades" aria-expanded={buscando} onClick={() => { setBuscando(b => !b); setBusca(""); }}><Search size={15} aria-hidden="true"/></button></div>
    {buscando && <input type="search" className="ficha-busca" autoFocus={!window.matchMedia("(max-width:700px)").matches} aria-label="Pesquisar nas habilidades" placeholder="Nome da habilidade" value={busca} onChange={e => setBusca(e.target.value)}/>}
    <div className="ficha-filtro-acao" role="group" aria-label="Filtrar por tipo de ação">{FILTROS_HAB.map(([v, r]) => <button key={v} type="button" className={filtro === v ? "ativo" : ""} aria-pressed={filtro === v} onClick={() => escolherFiltro(v)}>{r}</button>)}</div>
    {nada && <p className="muted" role="status">Nada deste tipo nas regras cadastradas para este personagem.</p>}

    {favoritos.length > 0 && <section className="ficha-bloco ficha-favoritos" aria-label="Favoritos"><h2><Star size={14} aria-hidden="true"/> Favoritos {favoritos.length > 1 && <button type="button" className="ficha-link" aria-pressed={ordenando} onClick={() => setOrdenando(v => !v)}>{ordenando ? "Concluir" : "Ordenar"}</button>}</h2>
      {ordenando && <OrdemDosFavoritos {...p} itens={favoritos}/>}
      {recursosFavoritos.map(r => <div key={r} className="ficha-recurso"><span>{nomeDoRecurso(r)} disponível</span>{contador(r)}</div>)}
      {!ordenando && linhas(favoritos, "fav:")}</section>}

    {(ataquesVisiveis.length > 0 || semFiltro) && <section className="ficha-bloco" aria-label="Ataques">
      <h2>Ataques {porAcao && <small className="muted">{porAcao} por ação Atacar</small>} {ataqueTemp !== 0 && <small className="ficha-temp">{sinal(ataqueTemp)} temporário no ataque</small>}</h2>
      {linhas(ataquesVisiveis)}
      {semFiltro && <NovoAtaque draft={draft} estado={estado} onChange={onChange}/>}
    </section>}

    {categorias.map(g => { const comRecursos = g.id === "classe" && semFiltro && compartilhados.length + soltos.length > 0;
      return (g.entradas.length > 0 || comRecursos) && <section key={g.id} className="ficha-bloco" aria-label={g.titulo}><h2>{g.titulo}</h2>
        {agrupadas(g.entradas, comRecursos ? [...compartilhados.map(cartaoDeRecurso), ...soltos.map(r => <Linha key={r} rotulo={resourceLabel2014(r)} titulo={resourceLabel2014(r)} acao={null} controles={contador(r)}/>)] : [])}
      </section>; })}

    {temPersonalizadas && <section className="ficha-bloco" aria-label="Habilidades e recursos personalizados">
      <h2>Habilidades e recursos personalizados</h2>
      {concedidas.length > 0 && agrupadas(concedidas)}
      {semFiltro && <RecursosDoMestre draft={draft} estado={estado} onChange={onChange} podeConceder={podeConceder}/>}
      {semFiltro && podeConceder && <Conceder draft={draft} estado={estado} onChange={onChange}/>}
    </section>}
  </div>;
}

/** O cartão: contador e botões ficam à vista; a descrição completa só ao expandir. */
function CartaoDeHabilidade({ draft, sheet, stats, onChange, vital, curarComMaos, campaignId, personagemId, pvMaximo, item, favorito, contador, compartilhados, onRemover }: PropsHabilidades & { item: Cartao; favorito: ReactNode; contador: (r: string) => ReactNode; compartilhados: string[]; onRemover?: () => void }) {
  const [valores, setValores] = useState<Record<string, string>>({}), [arcana, setArcana] = useState<number[]>([]), [golpe, setGolpe] = useState({ critico: false, maldito: false }), [maos, setMaos] = useState(false);
  const c = item.carac, ativa = item.acoes.some(a => a.encerra);
  const armas = stats.attacks.filter(a => a.instanciaId);
  const armaEscolhida = valores["arma-sagrada"] || (armas.length === 1 ? armas[0].instanciaId : undefined);
  const cd = stats.classValues.find(v => v.chave === "cd-ki")?.valor, furtivo = stats.classValues.find(v => v.chave === "furtivo")?.valor;
  const aplicar = (r: ReturnType<typeof executarAcao>) => { if (!r.ok) { avisarAtencao(r.motivo); return; } onChange(r.draft); if (r.cura) vital({ tipo: "cura", valor: r.cura, maximo: sheet.maxHp }); avisarSucesso(r.texto); };
  const rodar = (a: AcaoDeClasse) => {
    if (a.id === "imposicao-das-maos") return setMaos(true);
    const n = Number(valores[a.id]);
    if (a.id === "espaco-em-pontos") return aplicar(espacoEmPontos(draft, sheet, n));
    if (a.id === "pontos-em-espaco") return aplicar(pontosEmEspaco(draft, sheet, n));
    aplicar(executarAcao(draft, sheet, a.id, { valor: n, furtivo, cd: cd ? Number(cd) : undefined, critico: golpe.critico, maldito: golpe.maldito, armaId: armaEscolhida }));
  };
  const maosEmSi = async (pontos: number, modo: "curar" | "neutralizar") => {
    if (curarComMaos) { const r = await curarComMaos(pontos, null, modo); if (r !== ERRO_SEM_CURA_NO_SERVIDOR) { if (!r) avisarSucesso("Cura pelas Mãos aplicada."); return r; } }
    const r = executarAcao(draft, sheet, "imposicao-das-maos", { valor: pontos, neutralizar: modo === "neutralizar" });
    if (!r.ok) return r.motivo;
    aplicar(r); return null;
  };
  const gastos = Object.keys(sheet.resources).filter(id => id.startsWith("spell-slot-") && !id.includes("pacto") && (sheet.resources[id].spent ?? 0) > 0).map(id => Number(id.slice(11))).filter(n => n <= 5);
  const rotuloDoBotao = (a: AcaoDeClasse) => (a.encerra ? "Encerrar" : a.id === "furia" ? "Ativar Fúria" : a.id === "espaco-em-pontos" ? "Espaço em pontos" : a.id === "pontos-em-espaco" ? "Criar espaço" : ROTULO_CURTO[a.id] ?? "Usar");
  const custo = (a: AcaoDeClasse) => (a.recurso && a.custo && compartilhados.includes(a.recurso) ? (a.recurso === "kiPoints" ? `${a.custo} Chi` : `${a.custo} de ${resourceLabel2014(a.recurso)}`) : "");
  const furiaAtiva = item.acoes.some(a => a.id === "encerrar-furia");
  const resumo = furiaAtiva ? `Resistência a contundente, cortante e perfurante · vantagem em testes e salvaguardas de Força · ${c?.valores[0] ?? ""}`
    : [...new Set(item.acoes.map(custo).filter(Boolean)), c?.valores[0] ?? c?.resumo ?? item.acoes[0]?.descricao].filter(Boolean).join(" · ");
  const tipo = c?.acao ?? (item.acoes[0] ? TIPO_DA_ACAO[item.acoes[0].tipo] : null);
  const botoes = item.acoes.map(a => {
    if (a.id === "recuperacao-arcana") return <span key={a.id} className="row">{gastos.map(n => <label key={n} className="check"><input type="checkbox" checked={arcana.includes(n)} onChange={e => setArcana(l => (e.target.checked ? [...l, n] : l.filter(x => x !== n)))}/> {n}º</label>)}
      <button type="button" className="combate-botao" disabled={arcana.length === 0 || !nivelNaClasse(draft, "wizard")} onClick={() => { aplicar(recuperacaoArcana(draft, sheet, arcana)); setArcana([]); }}>Recuperar espaços</button></span>;
    const r = a.recurso ? sheet.resources[a.recurso] : null, sem = !!a.recurso && !!a.custo && (r?.remaining ?? 0) < a.custo;
    return <span key={a.id} className="row">
      {a.pedeValor && a.id !== "imposicao-das-maos" && <input type="number" min={1} max={a.pedeValor.max} aria-label={a.pedeValor.rotulo + ": " + a.nome} placeholder={a.pedeValor.rotulo} value={valores[a.id] ?? ""} onChange={e => setValores(v => ({ ...v, [a.id]: e.target.value }))}/>}
      {a.id === "arma-sagrada" && <select aria-label="Arma para Arma Sagrada" value={armaEscolhida ?? ""} onChange={e => setValores(v => ({ ...v, [a.id]: e.target.value }))}>
        <option value="">Escolher arma equipada</option>
        {armas.map(a => <option key={a.instanciaId} value={a.instanciaId}>{draft.inventory.find(x => x.id === a.instanciaId)?.customName || a.name}</option>)}
      </select>}
      {a.id === "golpe-divino" && <><label className="check"><input type="checkbox" checked={golpe.critico} onChange={e => setGolpe(g => ({ ...g, critico: e.target.checked }))}/> Crítico</label><label className="check"><input type="checkbox" checked={golpe.maldito} onChange={e => setGolpe(g => ({ ...g, maldito: e.target.checked }))}/> Morto-vivo ou ínfero</label></>}
      <button type="button" className="combate-botao" disabled={sem || (a.id === "arma-sagrada" && !armas.some(a => a.instanciaId === armaEscolhida))} aria-label={`Usar ${a.nome}`} onClick={() => rodar(a)}>{rotuloDoBotao(a)}</button></span>;
  });
  return <Linha rotulo={item.nome} titulo={item.nome} favorito={favorito} acao={tipo} resumo={resumo} ativa={ativa ? "Ativa" : undefined}
    selos={[c ? `${c.origem}${c.detalheOrigem && c.origem !== "Raça" ? ` · ${c.detalheOrigem}` : ""}` : "Classe"]}
    rodape={onRemover && <button type="button" className="ficha-link ficha-abrir" aria-label={`Retirar ${item.nome}`} onClick={onRemover}>Retirar concessão</button>}
    controles={(item.recursos.length > 0 || item.acoes.length > 0) && <>
      {item.recursos.length > 0 && <span className="hab-info">{item.recursos.map(contador)}</span>}
      {botoes}
    </>}>
    {c && c.valores.length > 0 && <ul className="ficha-valores">{c.valores.map(v => <li key={v}>{v}</li>)}</ul>}
    {item.acoes.map(a => <p key={a.id} className="muted">{a.descricao}</p>)}
    {maos && <CuraPelasMaos reserva={sheet.resources["lay-on-hands"]?.remaining ?? 0} vida={draft.currentHp} maximo={pvMaximo ?? sheet.maxHp} nomeProprio={draft.name.trim() || "este personagem"} campaignId={campaignId} personagemId={personagemId}
      onFechar={() => setMaos(false)} onProprio={maosEmSi} onEmOutro={curarComMaos ? (pontos, alvo, modo) => curarComMaos(pontos, alvo, modo) : undefined}/>}
    {c && (c.descricao || c.resumo) && <p className="ficha-texto">{c.descricao || c.resumo}</p>}
  </Linha>;
}

/** Recursos criados pelo mestre: usos que se gastam e voltam no descanso escolhido. O jogador usa; só o mestre cria e remove. */
function RecursosDoMestre({ draft, estado, onChange, podeConceder }: Pick<PropsAba, "draft" | "estado" | "onChange"> & { podeConceder: boolean }) {
  const [aberto, setAberto] = useState(false), [nome, setNome] = useState(""), [maximo, setMaximo] = useState("3"), [recarga, setRecarga] = useState<RecursoPersonalizado["recarga"]>("longo");
  const muda = (id: string, patch: Partial<RecursoPersonalizado>) => onChange(comEstado(draft, { recursos: estado.recursos.map(r => (r.id === id ? { ...r, ...patch } : r)) }));
  const n = Number(maximo), valido = nome.trim() && Number.isInteger(n) && n >= 1 && n <= 99 && estado.recursos.length < MAX_RECURSOS;
  if (estado.recursos.length === 0 && !podeConceder) return null;
  return <div className="ficha-pilha" role="group" aria-label="Recursos personalizados">
    {estado.recursos.length > 0 && <ul className="hab-recursos">{estado.recursos.map(r => <li key={r.id}><span><strong>{r.nome}</strong><small>{r.recarga === "nenhuma" ? "Sem recarga automática" : `Volta no descanso ${r.recarga}`}</small></span>
      <Marcadores rotulo={r.nome} maximo={r.maximo} disponiveis={r.maximo - r.usados} onUsar={d => muda(r.id, { usados: Math.min(r.maximo, Math.max(0, r.usados + d)) })}/>
      {podeConceder && <button type="button" className="ficha-link ficha-abrir" aria-label={`Remover recurso ${r.nome}`} onClick={() => onChange(comEstado(draft, { recursos: estado.recursos.filter(x => x.id !== r.id) }))}>Remover</button>}</li>)}</ul>}
    {podeConceder && (aberto
      ? <form className="ficha-campos" onSubmit={e => { e.preventDefault(); if (!valido) return; onChange(comEstado(draft, { recursos: [...estado.recursos, { id: novoId(), nome: nome.trim(), maximo: n, usados: 0, recarga }] })); setNome(""); setAberto(false); }}>
        <label>Nome<input aria-label="Nome do recurso" maxLength={60} placeholder="Dados de Superioridade" value={nome} onChange={e => setNome(e.target.value)}/></label>
        <label>Usos<input aria-label="Usos do recurso" type="number" min={1} max={99} value={maximo} onChange={e => setMaximo(e.target.value)}/></label>
        <label>Recarga<select aria-label="Recarga do recurso" value={recarga} onChange={e => setRecarga(e.target.value as RecursoPersonalizado["recarga"])}><option value="longo">Descanso longo</option><option value="curto">Descanso curto</option><option value="nenhuma">Manual</option></select></label>
        <div className="ficha-campo-largo row"><button type="submit" className="btn-primary" disabled={!valido}>Adicionar</button><button type="button" className="btn-secondary" onClick={() => setAberto(false)}>Cancelar</button></div></form>
      : <button type="button" className="btn-secondary ficha-discreto" onClick={() => setAberto(true)}><Plus size={14} aria-hidden="true"/> Recurso personalizado</button>)}
  </div>;
}

/** Ataque digitado pelo jogador: rolável quando o bônus é um número; o dano, quando começa por uma fórmula de dados. */
function ataqueDigitado(bonus: string, dano: string) {
  const b = bonus.trim().match(/^[+-]?\s*\d{1,3}$/), d = dano.trim().match(/^(\d{1,3}d\d{1,3}(?:\s*[+-]\s*\d{1,3})?)\s*(.*)$/);
  return b ? { bonus: Number(b[0].replace(/\s+/g, "")), dano: d ? [{ parcelas: [{ formula: d[1].replace(/\s+/g, ""), tipo: d[2] }] }] : [] } : null;
}

function NovoAtaque({ draft, estado, onChange }: Pick<PropsAba, "draft" | "estado" | "onChange">) {
  const [aberto, setAberto] = useState(false), [nome, setNome] = useState(""), [bonus, setBonus] = useState(""), [dano, setDano] = useState(""), [notas, setNotas] = useState("");
  if (!aberto) return <button type="button" className="btn-secondary ficha-discreto" onClick={() => setAberto(true)} disabled={estado.ataques.length >= 20}><Plus size={14} aria-hidden="true"/> Ataque personalizado</button>;
  return <form className="ficha-campos" onSubmit={e => { e.preventDefault(); if (!nome.trim()) return; onChange(comEstado(draft, { ataques: [...estado.ataques, { id: novoId(), nome: nome.trim(), bonus: bonus.trim(), dano: dano.trim(), ...(notas.trim() ? { notas: notas.trim() } : {}) }] })); setNome(""); setBonus(""); setDano(""); setNotas(""); setAberto(false); }}>
    <label>Nome<input aria-label="Nome do ataque" maxLength={60} value={nome} onChange={e => setNome(e.target.value)}/></label>
    <label>Bônus<input aria-label="Bônus de ataque" placeholder="+5" maxLength={20} value={bonus} onChange={e => setBonus(e.target.value)}/></label>
    <label>Dano<input aria-label="Dano do ataque" placeholder="1d8+3 cortante" maxLength={60} value={dano} onChange={e => setDano(e.target.value)}/></label>
    <label>Observações<input aria-label="Observações do ataque" maxLength={200} value={notas} onChange={e => setNotas(e.target.value)}/></label>
    <div className="ficha-campo-largo row"><button type="submit" className="btn-primary" disabled={!nome.trim()}>Adicionar</button><button type="button" className="btn-secondary" onClick={() => setAberto(false)}>Cancelar</button></div>
  </form>;
}

/** Entrega do mestre: talento, magia do catálogo ou habilidade, opcionalmente presa a um item do inventário. */
function Conceder({ draft, estado, onChange }: Pick<PropsAba, "draft" | "estado" | "onChange">) {
  const vazio = { tipo: "habilidade" as TipoConcedido, nome: "", magia: "", origem: "", descricao: "", atributo: "", cd: "", salvaguarda: "", efeito: "", item: "" };
  const [aberto, setAberto] = useState(false), [f, setF] = useState(vazio);
  const muda = (p: Partial<typeof vazio>) => setF(a => ({ ...a, ...p }));
  const magia = f.tipo === "magia" ? spells2014.find(s => s.name.toLocaleLowerCase("pt-BR") === f.magia.trim().toLocaleLowerCase("pt-BR")) : undefined;
  const nome = magia?.name ?? f.nome.trim(), valido = f.tipo === "magia" ? !!magia : !!nome;
  const cheio = estado.concedidos.length >= MAX_CONCEDIDOS;
  if (!aberto) return <button type="button" className="btn-secondary ficha-discreto" disabled={cheio} onClick={() => setAberto(true)}><Gift size={14} aria-hidden="true"/> Conceder talento, magia ou habilidade</button>;
  const enviar = () => {
    if (!valido) return;
    const cd = Number(f.cd);
    const novo: Concedido = { id: novoId(), tipo: f.tipo, nome, origem: f.origem.trim() || "Mestre", ...(magia ? { ref: magia.id } : {}), ...(f.descricao.trim() ? { descricao: f.descricao.trim() } : {}),
      ...(f.atributo ? { atributo: f.atributo as Concedido["atributo"] } : {}), ...(f.cd && Number.isInteger(cd) && cd >= 1 && cd <= 40 ? { cd } : {}), ...(f.salvaguarda ? { salvaguarda: f.salvaguarda } : {}), ...(f.efeito.trim() ? { efeito: f.efeito.trim() } : {}), ...(f.item ? { itemInstancia: f.item } : {}) };
    onChange(comEstado(draft, { concedidos: [...estado.concedidos, novo] })); setF(vazio); setAberto(false);
  };
  return <section className="ficha-bloco" aria-label="Conceder ao personagem">
    <h2>Conceder ao personagem</h2>
    <form className="ficha-campos" onSubmit={e => { e.preventDefault(); enviar(); }}>
      <label>Tipo<select aria-label="Tipo do que será concedido" value={f.tipo} onChange={e => muda({ tipo: e.target.value as TipoConcedido })}><option value="habilidade">Habilidade</option><option value="talento">Talento</option><option value="magia">Magia</option></select></label>
      {f.tipo === "magia" ? <label>Magia do catálogo<input aria-label="Magia concedida" list="ficha-magias" value={f.magia} onChange={e => muda({ magia: e.target.value })}/><datalist id="ficha-magias">{spells2014.map(s => <option key={s.id} value={s.name}/>)}</datalist></label>
        : <label>Nome<input aria-label="Nome do que será concedido" maxLength={80} value={f.nome} onChange={e => muda({ nome: e.target.value })}/></label>}
      <label>Origem<input aria-label="Origem da concessão" placeholder="Mestre, item, bênção..." maxLength={80} value={f.origem} onChange={e => muda({ origem: e.target.value })}/></label>
      <label>Vinculada ao item<select aria-label="Item vinculado" value={f.item} onChange={e => muda({ item: e.target.value })}><option value="">Nenhum (permanente)</option>{draft.inventory.map(i => <option key={i.id} value={i.id}>{i.customName?.toString() || nomeDoItem(i.itemId)}</option>)}</select></label>
      {f.tipo === "magia" && <label>Atributo<select aria-label="Atributo da magia concedida" value={f.atributo} onChange={e => muda({ atributo: e.target.value })}><option value="">O da classe do personagem</option>{ATRIBUTOS_CONJ.map(a => <option key={a} value={a}>{rotuloAtributo(a)}</option>)}</select></label>}
      <label>CD própria (opcional)<input aria-label="CD própria" type="number" min={1} max={40} value={f.cd} onChange={e => muda({ cd: e.target.value })}/></label>
      {f.tipo !== "magia" && <><label>Teste de resistência exigido<select aria-label="Teste de resistência exigido" value={f.salvaguarda} onChange={e => muda({ salvaguarda: e.target.value })}><option value="">Nenhuma</option>{ATRIBUTOS_CONJ.map(a => <option key={a} value={rotuloAtributo(a)}>{rotuloAtributo(a)}</option>)}</select></label>
        <label>Dano, cura ou valor<input aria-label="Efeito numérico" maxLength={200} value={f.efeito} onChange={e => muda({ efeito: e.target.value })}/></label>
        <label className="ficha-campo-largo">Descrição<textarea aria-label="Descrição do que será concedido" maxLength={2000} rows={3} value={f.descricao} onChange={e => muda({ descricao: e.target.value })}/></label></>}
      <div className="ficha-campo-largo row"><button type="submit" className="btn-primary" disabled={!valido}>Conceder</button><button type="button" className="btn-secondary" onClick={() => setAberto(false)}>Cancelar</button></div>
    </form>
  </section>;
}
const nomeDoItem = (id: string) => srdItem(id)?.nome ?? id;
