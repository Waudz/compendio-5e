import { Carregando } from "./ui/Carregando";
import { Esqueleto } from "./ui/Esqueleto";
import { detalheDeFicha } from "./compendio/camposDePessoa";
import { compararPersonagens } from "./ordemPersonagens";
import { apresentarNome, alcunhaDoNpc, exibicaoDoNpc, nomeDoRegistro } from "./rules/nome-exibicao";
import { EstadoNoCartao } from "./npc/EstadoNoCartao";
import { useFichasComNpcs, useVidas } from "./npc/estado";
import { useComerciantes } from "./npc/comerciantes";
import { useOrdemDasListas } from "./ui/ordemDasListas";
import { useVitais } from "./vitais/loja";
import { useMaximos } from "./vitais/combate";
import { avisarConhecimento } from "./compendio/conhecimento";
import {useJogadoresCampanha} from "./jogadoresCampanha";
import { useCompanheirosDoGrupo } from "./compendio/companheirosDoGrupo";
import { useModoJogador } from "./modoJogador";
import {identidadeSpec} from "./compendio/navegacao";
import { RotuloVital } from "./npc/ControleVital";
import { origemPublica, rotuloClasse, rotuloRaca } from './criador/rotulos';
// Personagens da campanha: lista (retrato, nome, classe, nível) e perfil de cada um. Qualquer participante cria o seu; só o dono edita.
// Ficha completa só para dono/mestre; os demais consultam a identidade pública na carta compartilhada.
import { ROTULO_SITUACAO, useCiclo } from "./CicloPersonagens";
import { criacaoIncompleta } from "./criador/incompleta";
import { ArrowLeft, Backpack, ChevronsDownUp, ChevronsUpDown, Drama, ArrowDown, ArrowUp, Eye, EyeOff, FilePlus2, Pencil, Plus, Settings2, Trash2, UserRound, Users } from "lucide-react";
import type { AcaoDeMenu } from "./ui/MenuDeAcoes";
import { useDentroDoPainel } from "./PainelConsulta";
import { BotaoCriar, type OpcaoDeCriacao } from "./ui/BotaoCriar";
import { BarraDeSelecao, useSelecao } from "./ui/SelecaoMultipla";
import { BarraDeFiltros, BotaoDeSelecao } from "./ui/BarraDeFiltros";
import { CartoesCategoria } from "./compendio/ComponentesCategoria";
import { useAcoesDoRegistro } from "./compendio/acoesDoRegistro";
import { useLinhasCampanha, type LinhaCompendio } from "./compendio/consulta";
import { FiltroDeLocal, useLigadosAoLocal, type LocalEscolhido } from "./compendio/FiltroDeLocal";
import { EditorConhecimento } from "./compendio/RegistrosCampanha";
import { useCodexApi, useConhecimento } from "./compendio/conhecimento";
import { npcSpec, registroSpec } from "./compendio/navegacao";
import { aplicarDaCampanha, useDefinicoes } from "./compendio/definicoes";
import { formatarND } from "./catalogue/sistemas/dnd5e-2014/formatar";
import { rotuloTipoCriatura } from "./catalogue/sistemas/dnd5e-2014/rotulos";
import { normalizar } from "./catalogue/nucleo/busca";
import "./compendio/compendio-categorias.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Aviso } from "./Diario";
import { useAuth } from "./AuthContext";
import { limparRecuperacao, rascunhosPendentes } from "./criador/recuperacao";
import { useCampaigns } from "./CampaignsContext";
import { NIVEL_MAX, NIVEL_MIN, lerPerfil, validarPerfil } from "./perfilPersonagem";
import { validarCapa } from "./capa";
import type { Registro } from "./registros";
import { useCapa, useFichas, useRegistros } from "./RegistrosContext";
import { avisarRegistros, registrarTitulo, useVersaoRegistros } from "./registrosStore";
import { useUnsavedGuard } from "./unsaved";
import { armazenamentoLocalExperimental, type ResumoPersonagemGuiado } from "./criador/armazenamento";
import { CriadorGuiado } from "./criador/CriadorGuiado";
import { cartaoPublico, ehGuiado, type ResumoFicha } from "./fichas";
import { presentation } from "./rules/public-identity";
import { linhasDoNpc, funcaoQuebra } from "./compendio/linhasDoCartao";
import { fichasDaPrevia, listarPersonagens, rotuloPrivacidade, type ListaPersonagens, type PersonagemCampanha } from "./personagensCampanha";
import { RetratoQuadrado } from "./RetratoCombate";
import { ExploradorDeRegistros, useRegistroAberto, type PastaLateral } from "./ui/ExploradorDeRegistros";
import { useAcoesDeFixar, useFixados } from "./compendio/fixados";
import { useSecoesAbertas } from "./ui/secoesAbertas";
import { SecaoDePagina } from "./ui/SecaoDePagina";
import { pedirGrupoNaFicha } from "./ficha/recebidos";
import { AtalhoDoGrupo, InventarioDoGrupo, useInventarioDoGrupo } from "./grupo/InventarioDoGrupo";
import { JanelaDeGrupos, JanelaDosGruposDoNpc, JanelaNovoGrupo, avisarGrupos, useGruposDeNpcs } from "./compendio/gruposDeNpcs";
import { EditorEnquadramento } from "./imagem/EditorEnquadramento";
import { estiloEnquadramento, juntar, separar, type Enquadramento } from "./imagem/enquadramento";
import type { TabSpec } from "./workspace";
import { useConfirmar } from "./ui/Confirmar";

/** URL temporária de um caminho do armazenamento (o enquadramento no fim do caminho é aplicado na exibição). */
function useUrlDoCaminho(caminho: string | null) {
  const capa = useCapa(); const [url, setUrl] = useState<string | null>(null);
  const base = caminho ? separar(caminho).base : null;
  useEffect(() => { setUrl(null); if (!base || !capa) return; let vivo = true; void capa.urlDe(base).then(r => { if (vivo && r.ok) setUrl(r.data); }); return () => { vivo = false; }; }, [base, capa]);
  return url;
}
/** Retrato com URL temporária; sem retrato (ou se falhar) mostra a inicial. */
function Retrato({ caminho, nome, tamanho = 44 }: { caminho: string | null; nome: string; tamanho?: number }) {
  const url = useUrlDoCaminho(caminho);
  return url ? <span className="retrato retrato-enquadrado" style={{ width: tamanho, height: tamanho }}><img src={url} alt="" width={tamanho} height={tamanho} loading="lazy" decoding="async" style={estiloEnquadramento(separar(caminho!).enquadramento)}/></span> : <span className="retrato retrato-inicial" style={{ width: tamanho, height: tamanho }} aria-hidden="true">{nome.slice(0, 1).toLocaleUpperCase("pt-BR") || <UserRound size={18}/>}</span>;
}

/** Retrato somente leitura do perfil simples, ampliável. */
function RetratoDaFicha({ caminho, nome, tamanho }: { caminho: string | null; nome: string; tamanho: number }) {
  const url = useUrlDoCaminho(caminho);
  return url ? <RetratoQuadrado src={juntar(url, separar(caminho!).enquadramento)} tipo="personagem" tamanho={tamanho} ampliar={nome}/> : <Retrato caminho={null} nome={nome} tamanho={tamanho}/>;
}


/** Situação mostrada nos filtros. Quem está "só no Compêndio" não tem ficha e não aparece aqui. */
type Situacao = "todos" | "ativos" | "aguardando" | "arquivados";
const SITUACOES: [Situacao, string][] = [["todos", "Todos"], ["ativos", "Ativos"], ["aguardando", "Aguardando decisão"], ["arquivados", "Arquivados"]];
const situacaoDe = (p: PersonagemCampanha): Exclude<Situacao, "todos"> => (p.situacao === "aguardando" ? "aguardando" : p.situacao === "arquivado" ? "arquivados" : "ativos");
const FICHAS: ["todos" | "com" | "sem", string][] = [["todos", "Todas"], ["com", "Com ficha"], ["sem", "Sem ficha"]];
type Visao = "lista" | "grade";
const chaveDaVisao = (userId: string | null) => `compendio5e:personagens:visao:${userId ?? "anonimo"}`;
const lerVisao = (userId: string | null): Visao => { try { return localStorage.getItem(chaveDaVisao(userId)) === "grade" ? "grade" : "lista"; } catch { return "lista"; } };

/** Linha da lista: um personagem (ficha ou rascunho) ou um NPC do Compêndio com ficha. */
type LinhaDePersonagem = LinhaCompendio & { busca: string; situacaoDaLinha: Exclude<Situacao, "todos">; npc: boolean; semFicha?: boolean; personagem?: PersonagemCampanha };

/** NPCs criados no Compêndio com ficha de criatura. Só o mestre recebe essa informação do banco. */
const rotulosDoNpc = (e: { title: string; fields?: Record<string, string> }) => {
  const visto = apresentarNome(e.title, alcunhaDoNpc(e.fields), exibicaoDoNpc(e.fields));
  return { title: visto.nome, alcunha: visto.alcunha ?? undefined };
};
function useNpcsComFicha(ativo: boolean, fichasDeNpc?: ResumoFicha[], /** Jogador: só os NPCs que o servidor entrega, abertos na consulta pública. */ jogador = false): { linhas: LinhaDePersonagem[]; carregando: boolean } {
  const conhecimento = useConhecimento(), definicoes = useDefinicoes();
  const comFicha = ativo ? conhecimento.items.filter(e => e.category === "npc" && (!jogador || e.visible)) : [];   // todos os NPCs: o inventário e o comércio não dependem de ficha
  const precisa = comFicha.some(e => e.combatDefinitionId);
  const [padrao, setPadrao] = useState<Awaited<ReturnType<typeof import("./catalogue/contratos").todosOsMonstros>>>([]);
  useEffect(() => { if (!precisa) return; let vivo = true; void import("./catalogue/contratos").then(c => c.todosOsMonstros()).then(ms => { if (vivo) setPadrao(ms); }, () => {}); return () => { vivo = false; }; }, [precisa]);
  const monstros = useMemo(() => (padrao.length ? aplicarDaCampanha("monster", padrao, definicoes.lista) : padrao), [padrao, definicoes.lista]);
  return { carregando: ativo && conhecimento.loading, linhas: comFicha.map(e => {
    if (jogador) return { id: e.id, ...rotulosDoNpc(e), linhaQuebravel: funcaoQuebra(e, rotulosDoNpc(e).alcunha), linhasDoCartao: linhasDoNpc(e, rotulosDoNpc(e).alcunha, e.fields?.race?.trim() ?? ""), subtitle: [e.fields?.race, e.fields?.occupation, e.fields?.residence].filter(Boolean).join(" · "), category: "npc", body: "", entry: e, spec: registroSpec(e.id), busca: normalizar(`${e.title} ${e.fields?.nickname ?? ""}`), situacaoDaLinha: "ativos" as const, npc: true };
    if (e.characterSheet) {
      const f = fichasDeNpc?.find(x => x.id === e.id);
      const dados = f ? [f.classId ? rotuloClasse(f.classId) : null, f.nivel != null ? `nível ${f.nivel}` : null].filter(Boolean).join(" · ") : "";
      return { id: e.id, ...rotulosDoNpc(e), linhaQuebravel: funcaoQuebra(e, rotulosDoNpc(e).alcunha), linhasDoCartao: linhasDoNpc(e, rotulosDoNpc(e).alcunha, [e.fields?.race?.trim(), dados].filter(Boolean).join(" · ")), subtitle: dados, category: "npc", body: "", entry: e, image: f?.retrato ?? null,
        spec: { kind: "ficha" as const, ref: e.id, title: nomeDoRegistro(e) }, busca: normalizar(`${e.title} ${e.fields?.nickname ?? ""}`), situacaoDaLinha: "ativos" as const, npc: true };
    }
    if (!e.combatDefinitionId) return { id: e.id, ...rotulosDoNpc(e), linhaQuebravel: funcaoQuebra(e, rotulosDoNpc(e).alcunha), linhasDoCartao: linhasDoNpc(e, rotulosDoNpc(e).alcunha, e.fields?.race?.trim() ?? ""), subtitle: [e.fields?.occupation, e.fields?.race].filter(Boolean).join(" · "), category: "npc", body: "", entry: e, spec: registroSpec(e.id), busca: normalizar(`${e.title} ${e.fields?.nickname ?? ""}`), situacaoDaLinha: "ativos" as const, npc: true, semFicha: true };
    const m = monstros.find(x => x.id === e.combatDefinitionId);
    // a Função (e a raça) vêm antes do tipo e do ND, que só aparecem quando o NPC não tem nenhuma dessas informações
    const funcao = [e.fields?.occupation, e.fields?.race].map(v => v?.trim()).filter(Boolean).join(" · ");
    const detalhe = funcao || (m ? `${rotuloTipoCriatura(m.tipo)} · ND ${formatarND(m.nd)}` : "Criatura");
    const tipoENd = m ? `${rotuloTipoCriatura(m.tipo)} · ND ${formatarND(m.nd)}` : "Criatura";
    return { id: e.id, ...rotulosDoNpc(e), linhaQuebravel: funcaoQuebra(e, rotulosDoNpc(e).alcunha), linhasDoCartao: linhasDoNpc(e, rotulosDoNpc(e).alcunha, e.fields?.race?.trim() || (funcao ? "" : tipoENd)), subtitle: detalhe, category: "npc", body: "", entry: e, spec: npcSpec(e.id, e.title), busca: normalizar(`${e.title} ${e.fields?.nickname ?? ""}`), situacaoDaLinha: "ativos" as const, npc: true };
  }) };
}

/** Gerenciamento técnico das fichas: aventureiros e, para o mestre, os NPCs que têm ficha. A história de cada um fica no Compêndio. */
export function PersonagensPanel(props: { onOpenContent: (s: TabSpec) => void; somenteMeus?: boolean; /** Dentro de "Gerenciar personagens": o título é da janela. */ emJanela?: boolean }) {
  const { active } = useCampaigns(), api = useRegistros();
  if (!active) return <div className="content"><h1>Personagens</h1><Aviso t="Os personagens pertencem a uma campanha. Escolha uma campanha ativa na barra lateral."/></div>;
  if (!api) return <div className="content"><h1>Personagens</h1><Aviso t="Conta necessária para usar os personagens."/></div>;
  return <PersonagensConteudo {...props}/>;
}

/** Conteúdo: só monta com campanha e conta (os hooks nunca ficam depois de um return antecipado). */
function PersonagensConteudo({ onOpenContent, somenteMeus = false, emJanela = false }: { onOpenContent: (s: TabSpec) => void; somenteMeus?: boolean; /** Dentro de "Gerenciar personagens": o título é da janela. */ emJanela?: boolean }) {
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const noPainel = useDentroDoPainel();
  const api = useRegistros(), fichas = useFichas(), { active } = useCampaigns(), { user } = useAuth(), v = useVersaoRegistros(), codex = useCodexApi();
  const [dados, setDados] = useState<ListaPersonagens | null>(null), [erro, setErro] = useState<string | null>(null), [tentativa, setTentativa] = useState(0);
  const [aviso, setAviso] = useState<{ ok: boolean; t: string } | null>(null), [descartando, setDescartando] = useState<string | null>(null), [enviando, setEnviando] = useState<string | null>(null);
  const companheirosDoServidor = useCompanheirosDoGrupo(), consultar = onOpenContent, jogador = useJogadoresCampanha(), ciclo = useCiclo(), { ativa: previa } = useModoJogador();
  const [situacao, setSituacao] = useState<Situacao>("todos"), [criandoNpc, setCriandoNpc] = useState(false);
  const [categoriaNpc, setCategoriaNpc] = useState("todos"), [comFicha, setComFicha] = useState<"todos" | "com" | "sem">("todos"), [tipo] = useState<"todos" | "personagens" | "npcs">("todos");
  const cid = active?.campaign.id, userId = user?.id ?? null, mestre = active?.role === "mestre" && !previa;
  const [aberto, abrirAqui] = useRegistroAberto("personagens");
  const [pesquisa, setPesquisa] = useState(""), [ordem, setOrdem] = useState("nome"), [visao, setVisao] = useState<Visao>(() => lerVisao(userId));
  useEffect(() => { setVisao(lerVisao(userId)); }, [userId]);
  const locaisDaCampanha = useLinhasCampanha().rows.filter(r => r.category === "location");
  const [local, setLocal] = useState<LocalEscolhido | null>(null), ligados = useLigadosAoLocal(local?.id, locaisDaCampanha);
  const trocarVisao = (nova: Visao) => { setVisao(nova); try { localStorage.setItem(chaveDaVisao(userId), nova); } catch { /* só não lembra */ } };
  useEffect(() => { setDados(null); setErro(null); setAviso(null); setSituacao("todos"); setPesquisa(""); setCriandoNpc(false); setLocal(null); }, [cid]);   // nada de uma campanha aparece em outra
  useEffect(() => {
    if (!api || !cid) return; let vivo = true;
    listarPersonagens(cid, { registros: api, fichas: fichasDaPrevia(fichas, previa), userId }).then(r => { if (!vivo) return; if (r.ok) { setDados(r.data); setErro(null); } else setErro(r.error); }, () => { if (vivo) setErro("Não foi possível carregar os personagens."); });
    return () => { vivo = false; };
  }, [api, fichas, cid, userId, v, tentativa, previa]);
  const locais = useMemo<ResumoPersonagemGuiado[]>(() => { try { return userId && cid ? armazenamentoLocalExperimental(userId, cid).listar() : []; } catch { return []; } }, [userId, cid, v, tentativa]);
  useEffect(() => { locais.forEach(g => registrarTitulo(g.id, g.nome)); dados?.personagens.forEach(p => registrarTitulo(p.id, p.nome)); }, [locais, dados]);   // abas restauradas mostram o nome
  const { linhas: npcsDoCompendio, carregando: carregandoNpcs } = useNpcsComFicha(!somenteMeus, dados?.fichasDeNpc, !mestre);
  const selecaoDe = useSelecao(`${userId}:${cid}:${active?.role}`);
  const caminhos = useUrlsDosCaminhos(dados?.personagens ?? []);
  // PV e condições vêm da mesma fonte da ficha (e, nos NPCs de criatura, da mesma fila)
  const comerciantes = useComerciantes(!!mestre && !somenteMeus);
  const vidas = useVidas(), comNpcs = useFichasComNpcs(fichas, !!mestre && !somenteMeus);
  const idsComEstado = [
    ...(dados?.personagens ?? []).filter(p => p.comFicha && p.situacao !== "compendio" && (mestre || p.meu)).map(p => p.id),
    ...(dados?.fichasDeNpc ?? []).map(f => f.id), ...(somenteMeus ? [] : [...comNpcs.criaturas.keys()]),
  ];
  const vit = useVitais(comNpcs.api, idsComEstado, cid ?? null);
  const maximos = useMaximos(idsComEstado.flatMap(i => { const l = vit.ver(i); return l ? [l] : []; }));
  const { acoesDe, janelas, falha } = useAcoesDoRegistro(onOpenContent);
  // quem lê a ficha vê na lista se ela ainda está em criação; as regras só são carregadas quando há ficha para avaliar
  const [regras, setRegras] = useState<typeof import("./criador/regras-2014")>();
  const temFicha = idsComEstado.some(i => !!vit.ver(i)?.draft);
  useEffect(() => { if (!temFicha || regras) return; let vivo = true; void import("./criador/regras-2014").then(m => { if (vivo) setRegras(m); }, () => {}); return () => { vivo = false; }; }, [temFicha, regras]);
  const emCriacao = (id: string) => {
    const d = vit.ver(id)?.draft;
    if (!d || !regras || !regras.modern2014(d)) return false;
    try { return criacaoIncompleta(regras.sheet2014({ ...d, currentHp: 0 }), d); } catch { return false; }   // ficha que as regras não leem não é acusada
  };
  if (!active || !api) throw new Error("PersonagensConteudo exige campanha e conta");
  const campanhaId = active.campaign.id;
  const novo = () => onOpenContent({ kind: "criador", ref: `novo-${crypto.randomUUID()}`, title: "Novo personagem" });
  /** Criações interrompidas antes de chegarem à campanha (sem nome ou sem conexão): ficam à vista até a pessoa continuar ou excluir. */
  const emAndamento = fichas && userId ? rascunhosPendentes(userId, campanhaId) : [];
  /** Envio explícito de um rascunho local para a campanha: só apaga a cópia local DEPOIS que o servidor confirma. Falhou = continua só local. */
  const enviar = async (g: ResumoPersonagemGuiado) => {
    if (!fichas || !userId || enviando) return; setEnviando(g.id); setAviso(null);
    try {
      const loc = armazenamentoLocalExperimental(userId, campanhaId); const p = loc.carregar(g.id);
      if (!p) { setAviso({ ok: false, t: "O rascunho local não foi encontrado." }); return; }
      if (!p.draft.name.trim()) { setAviso({ ok: false, t: "Dê um nome ao personagem (abra o rascunho e salve) antes de enviá-lo." }); return; }
      const source = origemPublica(p.draft, p.draft.catalogueVersion === 'character-srd-2014-v2' ? rotuloRaca(p.draft.raceId) : 'Anão', rotuloClasse(p.draft.classId));
      const r = await fichas.criar(campanhaId, { ...p.draft, publicLabels: { race: source.race, characterClass: source.characterClass } }, { identity: p.identity, source });
      if (!r.ok) { setAviso({ ok: false, t: `${r.error} O rascunho continua guardado neste navegador.` }); return; }
      loc.excluir(g.id); avisarRegistros(); setTentativa(n => n + 1);
      setAviso({ ok: true, t: `“${p.draft.name}” foi enviado para a campanha e a cópia deste navegador foi removida. Os outros jogadores veem só a apresentação dele.` });
    } catch (e) { setAviso({ ok: false, t: `${e instanceof Error ? e.message : "Não foi possível enviar."} O rascunho continua guardado neste navegador.` }); }
    finally { setEnviando(null); }
  };
  const descartar = (g: ResumoPersonagemGuiado) => { if (!userId) return; try { armazenamentoLocalExperimental(userId, campanhaId).excluir(g.id); } catch { /* ignora */ } setDescartando(null); avisarRegistros(); setTentativa(n => n + 1); setAviso({ ok: true, t: `Rascunho “${g.nome}” removido deste navegador.` }); };

  const comCiclo = ciclo.disponivel && !!dados?.ciclo;
  const todos = dados?.personagens ?? [];
  const abreFicha = (p: PersonagemCampanha) => p.situacao !== "compendio" && (p.meu || mestre);
  const linhaDe = (p: PersonagemCampanha): LinhaDePersonagem => {
    const npc = p.situacao === "npc";
    const responsavel = p.situacao === "ativo" ? jogador(p.ownerId) : undefined;
    const aviso = rotuloPrivacidade(p, mestre);
    const rodape = [!npc && p.situacao !== "ativo" ? ROTULO_SITUACAO[p.situacao] : null,
      p.pendenteDe ? `Transferência aguardando ${jogador(p.pendenteDe) ?? "aceite"}` : null, aviso].filter(Boolean).join(" · ");
    const dadosDaFicha = detalheDeFicha({ raca: p.raca, classe: p.classeNaLista ?? p.classe, nivel: p.nivel });
    const donoELinha = [p.meu && !npc ? "Eu" : responsavel, rodape].filter(Boolean).join(" · ");
    const linhasDoCartao = npc ? undefined : [p.alcunha?.trim(), dadosDaFicha, donoELinha].filter((v): v is string => !!v);
    return { id: p.id, title: p.nome, category: npc ? "npc" : "character", body: "", image: p.retratoUrl ?? caminhos.get(p.id) ?? null,
      alcunha: p.alcunha, linhasDoCartao, subtitle: [p.meu ? null : responsavel, p.raca, p.classeNaLista ?? p.classe, p.nivel != null ? `nível ${p.nivel}` : null].filter(Boolean).join(" · "),
      meu: !npc && p.meu, rodape: [!npc && p.meu ? "Meu personagem" : null, rodape].filter(Boolean).join(" · ") || undefined, spec: abreFicha(p) ? { kind: "ficha", ref: p.id, title: p.nome } : identidadeSpec(p.id, p.nome),
      busca: normalizar(`${p.nome} ${p.busca ?? p.alcunha ?? ""} ${responsavel ?? ""}`), situacaoDaLinha: situacaoDe(p), npc, personagem: p,
      ...(npc && mestre && comCiclo ? { seloManual: ciclo.visivelDe(p.id) ? undefined : { visivel: false, texto: "Oculto dos jogadores" } } : {}) };
  };
  // o jogador vê aventureiros em jogo, os NPCs que conhece e os personagens que viraram NPC e o mestre mostrou (ex.: companheiros); o resto é assunto do mestre
  const doGrupo = todos.filter(p => p.situacao !== "compendio" && (somenteMeus ? p.meu : mestre || p.situacao === "ativo" || (p.situacao === "npc" && ciclo.visivelDe(p.id))));
  const rascunhos: LinhaDePersonagem[] = (fichas ? [] : locais).map(g => ({ id: g.id, title: g.nome, category: "character", body: "", subtitle: `${rotuloClasse(g.classId)} · nível ${g.nivel} · guiado (neste navegador)`,
    rodape: "Rascunho", spec: { kind: "criador", ref: g.id, title: g.nome }, busca: normalizar(g.nome), situacaoDaLinha: "ativos", npc: false }));
  const fx = useFixados("personagens"), acoesDeFixar = useAcoesDeFixar();
  // grupos de NPCs (0057): só filtram a lista; quem vê cada grupo e cada NPC dentro dele é decidido pelo servidor
  const gp = useGruposDeNpcs(), [categoria, setCategoria] = useState<string | null>(null), [gerenciandoGrupos, setGerenciandoGrupos] = useState(false), [gruposDoNpc, setGruposDoNpc] = useState<{ id: string; nome: string } | null>(null);
  // a categoria escolhida na lateral filtra a página: "aventureiros", "fixados", "semgrupo" ou o id de um grupo
  const grupo = gp.grupos.find(g => g.id === categoria), emGrupo = new Set(grupo?.members), abertas = useSecoesAbertas("personagens"), [novoGrupo, setNovoGrupo] = useState(false);
  const idsFixos = new Set(fx.ids), idsEmGrupo = new Set(gp.grupos.flatMap(g => g.members));
  const passaNaCategoria = (l: LinhaDePersonagem) => !categoria || (categoria === "aventureiros" ? !l.npc : !l.npc ? false : categoria === "fixados" ? idsFixos.has(l.id) : categoria === "companheiros" ? ehCompanheiro(l) : categoria === "comerciantes" ? comerciantes.has(l.id) : categoria === "semgrupo" ? !idsEmGrupo.has(l.id) : emGrupo.has(l.id));
  const grupoInv = useInventarioDoGrupo(), noGrupo = categoria === "inventario-do-grupo";
  // jogador com personagem: o grupo é uma seção do Inventário dele; o mestre (sem personagem) usa a página do grupo
  const meuPersonagem = !mestre ? todos.find(p => p.meu && p.comFicha) : undefined;
  const abrirGrupoNaFicha = () => { if (!meuPersonagem || !userId || !cid) return false; pedirGrupoNaFicha(`${userId}:${cid}:${meuPersonagem.id}`); abrir({ kind: "ficha", ref: meuPersonagem.id, title: meuPersonagem.nome }); return true; };
  const abrirGrupo = () => { if (!abrirGrupoNaFicha()) setCategoria("inventario-do-grupo"); };
  const tituloDaCategoria = noGrupo ? "Inventário do grupo" : categoria === "aventureiros" ? "Aventureiros" : categoria === "fixados" ? "NPCs fixados" : categoria === "companheiros" ? "Companheiros" : categoria === "comerciantes" ? "Comerciantes" : categoria === "semgrupo" ? (gp.grupos.length ? "Sem vínculo" : "NPCs") : grupo?.name;
  const [grupoEditado, setGrupoEditado] = useState<string | undefined>();
  // quem virou NPC no Compêndio (mesmo registro) aparece só como NPC, mesmo que a ficha ainda conste como aventureiro
  const idsDeNpc = new Set(npcsDoCompendio.map(l => l.id));
  const universo = [...doGrupo.filter(p => !idsDeNpc.has(p.id)).map(linhaDe), ...rascunhos, ...npcsDoCompendio];
  const termos = normalizar(pesquisa).split(/\s+/).filter(Boolean);
  const ehCompanheiro = (l: LinhaDePersonagem) => l.npc && (l.entry?.fields?.companion === "sim" || companheirosDoServidor?.has(l.id) || (!l.entry && ciclo.companheiroDe(l.id)));
  const comEstado = (l: LinhaDePersonagem): LinhaDePersonagem => {
    const vital = vit.ver(l.id), vitalidade = vidas.estadoDe(l.id);
    if (l.npc) { const selos: ("comerciante" | "companheiro")[] = [...(comerciantes.has(l.id) ? ["comerciante" as const] : []), ...(ehCompanheiro(l) ? ["companheiro" as const] : [])]; if (selos.length) l = { ...l, selos }; }
    if (!l.npc && emCriacao(l.id)) l = { ...l, rodape: [l.rodape, "Em criação"].filter(Boolean).join(" · ") };
    // morto é só a caveira no canto do cartão: nenhum texto nem linha a mais, vivo e morto têm o mesmo desenho
    const morto = vitalidade === "morto", incerto = vitalidade === "desconhecido";
    // companheiro com ficha mostra a vida como um aventureiro; os demais NPCs só avisam quando o estado é incerto
    if (l.npc && ehCompanheiro(l) && (vital || incerto)) return { ...l, morto, estado: <EstadoNoCartao vital={vital} maximo={maximos.get(l.id)} vitalidade={vitalidade ?? "vivo"}/> };
    if (l.npc) return { ...l, morto, estado: incerto ? <RotuloVital estado={vitalidade}/> : undefined };
    return vital || incerto ? { ...l, morto, estado: <EstadoNoCartao vital={vital} maximo={maximos.get(l.id)} vitalidade={vitalidade ?? "vivo"}/> } : { ...l, morto };
  };
  // com um local escolhido, cada cartão diz por que apareceu
  const comMotivo = (l: LinhaDePersonagem): LinhaDePersonagem => {
    if (!local) return l;
    const motivos = (ligados?.get(l.id) ?? []).join(" · ");
    return { ...l, rodape: [l.rodape, motivos].filter(Boolean).join(" · "), linhasDoCartao: l.linhasDoCartao && motivos ? [...l.linhasDoCartao, motivos] : l.linhasDoCartao };
  };
  const todasLinhas = universo.map(comEstado).filter(l => (!local || !!ligados?.has(l.id)) && (tipo === "todos" || (tipo === "npcs") === l.npc) && (situacao === "todos" || l.situacaoDaLinha === situacao) && (categoriaNpc === "todos" || (l.npc && l.entry?.fields?.tier === categoriaNpc)) && (comFicha === "todos" || !!l.semFicha === (comFicha === "sem")) && termos.every(t => l.busca.includes(t)))
    .sort((a, b) => compararPersonagens({ nome: a.title, meu: !a.npc && a.personagem?.meu }, { nome: b.title, meu: !b.npc && b.personagem?.meu }, ordem === "inverso")).map(comMotivo);
  // a página mostra só o grupo escolhido; a lateral continua com tudo
  const linhas = categoria ? todasLinhas.filter(passaNaCategoria) : todasLinhas;
  // NPCs fixados vêm antes dos demais NPCs; aventureiros ficam sempre acima de todos os NPCs e não se fixam
  // companheiros do grupo ficam sempre numa seção própria, fixados ou não
  const companheiros = linhas.filter(ehCompanheiro);
  const npcsFixos = fx.ordenar(linhas.filter(l => l.npc && !ehCompanheiro(l))), fixosIds = new Set(npcsFixos.map(l => l.id)), npcsResto = linhas.filter(l => l.npc && !ehCompanheiro(l) && !fixosIds.has(l.id));
  // dentro de uma lista escolhida na lateral (Companheiros, Comerciantes, um vínculo…) todo NPC da lista aparece, companheiro ou não
  const fixosDaLista = fx.ordenar(linhas.filter(l => l.npc)), idsFixosDaLista = new Set(fixosDaLista.map(l => l.id));
  const planas = categoria === "aventureiros" ? linhas : categoria ? [...fixosDaLista, ...linhas.filter(l => l.npc && !idsFixosDaLista.has(l.id))] : tipo === "npcs" ? [...npcsFixos, ...npcsResto] : linhas;
  const mostraSecoes = !somenteMeus && tipo === "todos" && !categoria;
  // lateral: aventureiros, NPCs fixados, grupos e NPCs sem grupo (só os grupos que o usuário enxerga)
  const latMeus = todasLinhas.filter(l => !l.npc && !!l.meu), latOutros = todasLinhas.filter(l => !l.npc && !l.meu);
  const latFixos = fx.ordenar(todasLinhas.filter(l => l.npc && !ehCompanheiro(l)));
  const latCompanheiros = todasLinhas.filter(ehCompanheiro), latComerciantes = todasLinhas.filter(l => l.npc && comerciantes.has(l.id));
  // quem está em "NPCs fixados" não se repete em "Sem grupo" (a página já separa assim)
  const idsFixados = new Set(latFixos.map(l => l.id));
  const latSemGrupo = todasLinhas.filter(l => l.npc && !idsEmGrupo.has(l.id) && !idsFixados.has(l.id));
  // as mesmas opções do menu ⋮ do cartão valem no botão direito da lateral
  const itensDe = (rows: LinhaDePersonagem[]) => rows.filter(l => !!l.spec && l.spec.kind !== "criador").map(l => ({ id: l.id, nome: l.title, spec: l.spec!, acoes: extrasDe(l) }));
  const meus = linhas.filter(l => !l.npc && !!l.meu), outros = linhas.filter(l => !l.npc && !l.meu), tituloOutros = meus.length ? "Outros aventureiros" : "Aventureiros";
  const vazio = !!dados && universo.length === 0;
  // elegível: quem o usuário pode gerenciar E está visível com os filtros e a pesquisa atuais
  const podeSelecionar = mestre && comCiclo && !somenteMeus;
  // aventureiros e NPCs juntos; cada tipo é excluído pela sua própria operação
  const selecionavel = (l: LinhaDePersonagem) => !!l.personagem || (l.npc && !!l.entry);
  const selecao = selecaoDe(podeSelecionar ? linhas.filter(selecionavel).map(l => l.id) : []);
  const marcadosDe = (comCicloProprio: boolean) => linhas.filter(l => selecao.marcado(l.id) && !!l.personagem === comCicloProprio);
  const [confirmar, pedirConfirmacao] = useConfirmar();
  const excluirNpcs = () => {
    const alvo = marcadosDe(false);
    if (!codex || !alvo.length) return;
    pedirConfirmacao({ titulo: "Excluir NPCs", texto: `Excluir ${alvo.length} NPC(s) do Compêndio? NPC com ficha própria precisa ter a ficha removida antes.`, acao: "Excluir", perigo: true, fazer: () => excluirConfirmados(alvo) });
  };
  const excluirConfirmados = async (alvo: ReturnType<typeof marcadosDe>) => {
    if (!codex) return;
    const falhas: string[] = [];
    for (const l of alvo) { try { await codex.remove(campanhaId, l.id, l.entry!.version); } catch (e) { falhas.push(`${l.title}: ${e instanceof Error ? e.message : "não foi possível excluir"}`); } }
    selecao.cancelar(); avisarConhecimento(); avisarRegistros();
    setAviso(falhas.length ? { ok: false, t: `${alvo.length - falhas.length} excluído(s). Não excluídos — ${falhas.join("; ")}` } : { ok: true, t: `${alvo.length} NPC(s) excluído(s).` });
  };

  const extrasDe = (linha: LinhaCompendio) => {
    const l = linha as LinhaDePersonagem;
    const grupos: AcaoDeMenu[] = mestre && l.npc && gp.disponivel ? [{ rotulo: "Vínculo…", icone: Users, acao: () => setGruposDoNpc({ id: l.id, nome: l.title }) }] : [];
    const base = extrasBase(linha), fim = base.findIndex(a => a.perigo);
    // Excluir fica por último e separado das demais ações
    if (fim < 0) return [...base, ...grupos];
    return [...base.slice(0, fim), ...grupos, { ...base[fim], separa: true }, ...base.slice(fim + 1)];
  };
  const extrasBase = (linha: LinhaCompendio): AcaoDeMenu[] => {
    const l = linha as LinhaDePersonagem, p = l.personagem;
    if (!p) return l.entry ? acoesDe({ titulo: l.title, entry: l.entry }) : [];
    const fixar = l.npc ? acoesDeFixar({ id: l.id, category: "npc" }) : [];
    if (!comCiclo) return fixar;
    if (mestre) {
      const comp = ciclo.companheiroDe(p.id);
      const visivel = { rotulo: ciclo.visivelDe(p.id) ? "Ocultar dos jogadores" : "Mostrar aos jogadores", icone: ciclo.visivelDe(p.id) ? EyeOff : Eye, acao: () => { void ciclo.alternarAparece(p.id); } };
      const companheiro = { rotulo: comp ? "Remover de companheiros" : "Marcar como companheiro", icone: Users, acao: () => { void ciclo.marcarCompanheiro(p.id, !comp); } };
      // mesma ordem do menu de NPC com página: fixar, conhecimento (visibilidade), ficha (gerenciar personagem), companheiro, grupos
      const editar = { rotulo: "Editar", icone: Pencil, acao: () => onOpenContent({ kind: "criador", ref: p.id, title: p.nome }) };
      const excluir = { rotulo: "Excluir", icone: Trash2, perigo: true, acao: () => ciclo.excluirVarios([p.id]) };
      return l.npc ? [...fixar, editar, visivel, { rotulo: "Gerenciar ficha", icone: FilePlus2, acao: () => ciclo.gerenciar(p.id) }, companheiro, excluir]
        : [...fixar, { rotulo: "Gerenciar personagem", icone: Settings2, acao: () => ciclo.gerenciar(p.id) }];
    }
    return p.meu && p.comFicha ? [{ rotulo: "Excluir personagem", icone: Trash2, perigo: true, acao: () => ciclo.pedirRenuncia(p.id) }] : fixar;
  };
  const marcacao = selecao.ativa && podeSelecionar ? { pode: (l: LinhaCompendio) => selecionavel(l as LinhaDePersonagem), marcado: (l: LinhaCompendio) => selecao.marcado(l.id), alternar: (l: LinhaCompendio) => selecao.alternar(l.id) } : undefined;
  // ficha própria ou do mestre abre direto; os demais consultam a apresentação na carta do Compêndio
  const abrir = (s: TabSpec) => (s.kind === "criador" || (emJanela && s.kind !== "identidade") ? onOpenContent(s) : emJanela ? consultar(s) : abrirAqui(s));
  const cartoes = (rows: LinhaDePersonagem[], rotulo: string) => <CartoesCategoria rows={rows} view={noPainel ? "lista" : visao} onOpen={abrir} listLabel={rotulo} extrasDe={extrasDe} marcacao={marcacao} enxuto padraoPersonagem/>;
  // sob o título "Meus personagens" a marca em cada cartão só repetiria o agrupamento
  const semMarca = (rows: LinhaDePersonagem[]) => rows.map(l => ({ ...l, meu: false, rodape: l.rodape?.replace(/^Meu personagem( · )?/, "") || undefined }));
  const excluirGrupo = (id: string, nome: string) => pedirConfirmacao({ titulo: "Excluir vínculo", texto: `Excluir o vínculo ${nome}? Os NPCs e seus vínculos não são excluídos.`, acao: "Excluir vínculo", perigo: true,
    fazer: async () => { try { await codex?.excluirGrupoDeNpcs?.(campanhaId, id); if (categoria === id) setCategoria(null); avisarGrupos(); } catch (e) { setAviso({ ok: false, t: e instanceof Error ? e.message : "Não foi possível excluir o grupo." }); } } });
  const criacao: OpcaoDeCriacao[] = [{ rotulo: "Criar aventureiro", icone: UserRound, acao: novo },
    ...(mestre && codex && !somenteMeus ? [{ rotulo: "Criar NPC", icone: Drama, acao: () => setCriandoNpc(true) }] : []),
    ...(mestre && gp.disponivel && !somenteMeus ? [{ rotulo: "Vínculos dos NPCs", icone: Users, acao: () => setGerenciandoGrupos(true) }] : [])];

  const ordemListas = useOrdemDasListas("personagens");
  // Seções da página principal: as mesmas listas da lateral, na mesma ordem e com as mesmas regras (ocultas e vazias não aparecem).
  const npcsDaPagina = linhas.filter(l => l.npc), muitosNpcs = npcsDaPagina.length > 12;
  const listasDaPagina: { id: string; titulo: string; rows: LinhaDePersonagem[] }[] = [
    { id: "companheiros", titulo: "Companheiros", rows: companheiros },
    { id: "comerciantes", titulo: "Comerciantes", rows: linhas.filter(l => l.npc && comerciantes.has(l.id)) },
    { id: "fixados", titulo: "NPCs fixados", rows: npcsFixos },
    ...(gp.disponivel ? gp.grupos.map(g => ({ id: g.id, titulo: g.name, rows: linhas.filter(l => l.npc && g.members.includes(l.id)) })) : []),
    { id: "semgrupo", titulo: gp.grupos.length ? "Sem vínculo" : "NPCs", rows: linhas.filter(l => l.npc && !idsEmGrupo.has(l.id) && !fixosIds.has(l.id)) }];
  const ordemDaPagina = ordemListas.ordenar([{ id: "aventureiros" }, ...listasDaPagina.map(x => ({ id: x.id }))]).filter(x => !ordemListas.oculta(x.id));
  const secaoDeLista = (id: string) => {
    if (id === "aventureiros") return <div key={id}>
      {meus.length > 0 && <section aria-label="Meus personagens"><h2 className="personagens-secao">{meus.length === 1 ? "Meu personagem" : "Meus personagens"}</h2>{cartoes(semMarca(meus), "Meus personagens")}</section>}
      {outros.length > 0 && <section aria-label={tituloOutros}><h2 className="personagens-secao">{tituloOutros}</h2>{cartoes(outros, tituloOutros)}</section>}</div>;
    const x = listasDaPagina.find(y => y.id === id);
    if (!x || !x.rows.length || !(mestre || linhas.some(l => l.npc))) return null;
    const chave = "pagina:" + id, padrao = !muitosNpcs;
    return <SecaoDePagina key={id} titulo={x.titulo} quantidade={x.rows.length} aberta={abertas.aberta(chave, padrao)} aoAlternar={() => abertas.alternar(chave, padrao)}>{cartoes(x.rows, x.titulo)}</SecaoDePagina>;
  };
  const pagina = <div className={"content personagens cd-page pagina-gestao" + (noPainel ? " no-painel" : "")}>
    {confirmar}
    {!noPainel && <div className="row-between">{emJanela ? <span/> : <h1 className="titulo-repetido">{somenteMeus ? "Meus personagens" : tituloDaCategoria ?? "Personagens"}</h1>}<BotaoCriar opcoes={criacao}/></div>}
    {aviso && <Aviso erro={!aviso.ok} t={aviso.t}/>}
    {erro && <Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/>}
    {dados?.avisoFichas && <Aviso erro t={`${dados.avisoFichas} A lista pode estar incompleta.`} onRetry={() => setTentativa(n => n + 1)}/>}
    {noGrupo ? <><button type="button" className="btn-link grupo-atalho" onClick={() => setCategoria(null)}><ArrowLeft size={16} aria-hidden="true"/> {somenteMeus ? "Meus personagens" : "Personagens"}</button>
      <InventarioDoGrupo dados={grupoInv} onOpenContent={onOpenContent}/></> : <>
    {grupoInv.disponivel && <AtalhoDoGrupo grupo={grupoInv.grupo} onAbrir={abrirGrupo}/>}
    {!dados && !erro && <Esqueleto forma="grade" n={8} texto="Carregando personagens…"/>}
    {ciclo.ofertas.map(o => <p key={o.id} className="notice" role="note">O mestre quer transferir <strong>{o.title}</strong> para você.{" "}<button type="button" className="btn-secondary" onClick={() => ciclo.abrirOferta(o)}>Responder</button></p>)}
    <BarraDeFiltros busca={pesquisa} aoBuscar={setPesquisa} rotuloBusca="Pesquisar por personagem ou jogador" placeholder="Pesquisar por personagem ou jogador…" ordem={ordem} aoOrdenar={setOrdem} visao={visao} aoVisao={trocarVisao}
      filtros={mestre && !somenteMeus && comCiclo ? [
        { id: "ficha", rotulo: "Ficha", valor: comFicha, padrao: "todos", opcoes: FICHAS, aoMudar: v => setComFicha(v as typeof comFicha) },
        ...(mestre ? [{ id: "categoria-npc", rotulo: "Categoria", valor: categoriaNpc, padrao: "todos", opcoes: [["todos", "Todas"], ["Recorrentes", "Recorrentes"], ["Secundários", "Secundários"], ["Reserva", "Reserva"]] as [string, string][], aoMudar: (v: string) => setCategoriaNpc(v) }] : []),
        { id: "situacao", rotulo: "Situação", valor: situacao, padrao: "todos", opcoes: SITUACOES, aoMudar: v => setSituacao(v as Situacao), oculto: categoria === "fixados" || categoria === "semgrupo" || !!grupo },
        // no celular não há lateral: o grupo de NPCs vira um filtro (a lateral do computador continua igual)
        ...(gp.disponivel && gp.grupos.length > 0 ? [{ id: "grupo-npcs", rotulo: "Vínculo", valor: grupo?.id ?? "todos", padrao: "todos", opcoes: [["todos", "Todos"] as [string, string], ...gp.grupos.map(g => [g.id, g.name] as [string, string])], aoMudar: (v: string) => setCategoria(v === "todos" ? null : v) }] : [])] : []}
      personalizados={[{ id: "local", rotulo: "Local", texto: local?.nome, controle: <FiltroDeLocal locais={locaisDaCampanha} valor={local} onEscolher={setLocal}/>, limpar: () => setLocal(null) }]}
      selecao={podeSelecionar && !selecao.ativa && selecao.total ? <BotaoDeSelecao rotulo="Selecionar personagens" aoEntrar={selecao.entrar}/> : undefined}
      barraDeSelecao={podeSelecionar ? <BarraDeSelecao compacta selecao={selecao} rotulo="Seleção de personagens" entrada="Selecionar personagens" acoes={<>{marcadosDe(true).length > 0 && <button type="button" className="btn-secondary danger" onClick={() => ciclo.excluirVarios(marcadosDe(true).map(l => l.id))}>Excluir selecionados ({marcadosDe(true).length})</button>}
        {marcadosDe(false).length > 0 && <button type="button" className="btn-secondary danger" onClick={excluirNpcs}>Excluir NPCs ({marcadosDe(false).length})</button>}</>}/> : undefined}/>
    {vazio && !dados?.avisoFichas && <p className="muted" data-testid="personagens-vazio">Nenhum personagem ainda. Crie o primeiro.</p>}
    {local && !ligados && <p className="muted" role="status">Procurando vínculos de {local.nome}…</p>}
    {!!dados && !vazio && !linhas.length && (!local || !!ligados) && <p className="muted" role="status">{local ? `Nenhum personagem ligado a ${local.nome} neste filtro.` : termos.length ? "Nenhum personagem encontrado nesta pesquisa." : "Nenhum personagem neste filtro."}</p>}
    <section className="personagens-lista" aria-label="Personagens da campanha">
      {mostraSecoes ? <>
        {ordemDaPagina.map(x => secaoDeLista(x.id))}
        {!!dados && !vazio && !npcsDaPagina.length && !carregandoNpcs && mestre && <p className="muted personagens-sem-npc">{termos.length || local || situacao !== "todos" ? "Nenhum NPC neste filtro." : "Nenhum NPC ainda."}</p>}
      </> : cartoes(somenteMeus ? semMarca(linhas) : planas, somenteMeus ? "Meus personagens" : tituloDaCategoria ?? "Aventureiros")}
    </section>
    {emAndamento.length > 0 && <div data-testid="em-criacao"><h2 className="personagens-secao">Em criação</h2>
      <p className="muted">Ainda não chegaram à campanha. Dê um nome para o personagem passar a ser salvo nela.</p>
      <ul className="criador-locais">{emAndamento.map(g => <li key={g.tab}><span><strong>{g.nome}</strong> <small className="muted">nível {g.nivel} · {new Date(g.em).toLocaleString("pt-BR")}</small></span>
        <span className="row"><button type="button" className="btn-primary" onClick={() => onOpenContent({ kind: "criador", ref: g.tab, title: g.nome })} aria-label={`Continuar criação: ${g.nome}`}>Continuar criação</button>
          {excluindo === g.tab ? <><button type="button" className="btn-secondary danger" onClick={() => { limparRecuperacao(userId!, campanhaId, g.tab); setExcluindo(null); }}>Confirmar exclusão</button><button type="button" className="btn-secondary" onClick={() => setExcluindo(null)}>Cancelar</button></>
            : <button type="button" className="btn-secondary danger" onClick={() => setExcluindo(g.tab)} aria-label={`Excluir rascunho: ${g.nome}`}>Excluir rascunho</button>}</span></li>)}</ul></div>}
    {fichas && locais.length > 0 && <div data-testid="rascunhos-locais"><h2>Rascunhos neste navegador <small className="muted">(experimental)</small></h2>
      <p className="muted">Criados antes do salvamento na campanha. Nada é enviado nem apagado sozinho: envie cada um quando quiser; a cópia local só é removida depois que o servidor confirmar.</p>
      <ul className="criador-locais">{locais.map(g => <li key={g.id}><span><strong>{g.nome}</strong> <small className="muted">nível {g.nivel}</small></span>
        <span className="row"><button type="button" className="btn-secondary" onClick={() => onOpenContent({ kind: "criador", ref: g.id, title: g.nome })} aria-label={`Revisar rascunho local ${g.nome}`}>Revisar</button>
          <button type="button" className="btn-primary" onClick={() => void enviar(g)} disabled={enviando !== null} aria-label={`${enviando === g.id ? "Enviando…" : "Enviar para a campanha"}: ${g.nome}`}>{enviando === g.id ? "Enviando…" : "Enviar para a campanha"}</button>
          {descartando === g.id ? <><button type="button" className="btn-secondary danger" onClick={() => descartar(g)}>Confirmar descarte</button><button type="button" className="btn-secondary" onClick={() => setDescartando(null)}>Cancelar</button></>
            : <button type="button" className="btn-secondary danger" onClick={() => setDescartando(g.id)} aria-label={`Descartar rascunho local ${g.nome}`}>Descartar</button>}</span></li>)}</ul></div>}
    </>}
    {criandoNpc && <EditorConhecimento category="npc" entry={null} onDone={id => { setCriandoNpc(false); avisarRegistros(); if (!id) return; avisarConhecimento(); setAviso(null); onOpenContent(registroSpec(id)); }}/>}
    {(gerenciandoGrupos || grupoEditado) && <JanelaDeGrupos inicial={grupoEditado} onFechar={() => { setGerenciandoGrupos(false); setGrupoEditado(undefined); }} npcs={universo.filter(l => l.npc)}/>}
    {novoGrupo && <JanelaNovoGrupo onFechar={() => setNovoGrupo(false)} onCriado={id => { setCategoria(id); abertas.definir(id, true); abrirAqui(undefined); setGrupoEditado(id); }}/>}
    {gruposDoNpc && <JanelaDosGruposDoNpc npc={gruposDoNpc} onFechar={() => setGruposDoNpc(null)}/>}
    {falha && <Aviso erro t={falha}/>}{janelas}
  </div>;
  // Todas as listas da lateral são do mesmo tipo (pasta): o mestre ou jogador escolhe a ordem e quais ocultar, neste aparelho.
  const abrirLista = (id: string) => () => { abrirAqui(undefined); setCategoria(id); };
  const listasPadrao: (Omit<PastaLateral, "aberta" | "aoAlternar"> & { propria?: boolean })[] = somenteMeus ? [] : [
    { id: "aventureiros", nome: "Aventureiros", quantidade: latMeus.length + latOutros.length, itens: itensDe([...latMeus, ...latOutros]) },
    ...(latCompanheiros.length ? [{ id: "companheiros", nome: "Companheiros", quantidade: latCompanheiros.length, itens: itensDe(latCompanheiros) }] : []),
    ...(latComerciantes.length ? [{ id: "comerciantes", nome: "Comerciantes", quantidade: latComerciantes.length, itens: itensDe(latComerciantes) }] : []),
    ...(latFixos.length ? [{ id: "fixados", nome: "NPCs fixados", quantidade: latFixos.length, itens: itensDe(latFixos), ordenar: { mover: fx.mover, reordenar: fx.reordenar } }] : []),
    ...(gp.disponivel ? gp.grupos.map(g => ({ id: g.id, nome: g.name, propria: true, quantidade: universo.filter(l => l.npc && g.members.includes(l.id)).length, privado: mestre && g.visibility === "mestre", itens: itensDe(todasLinhas.filter(l => l.npc && g.members.includes(l.id))),
      acoes: mestre ? [{ rotulo: "Gerenciar vínculo", icone: Pencil, acao: () => setGrupoEditado(g.id) }, { rotulo: "Excluir vínculo", icone: Trash2, perigo: true, acao: () => excluirGrupo(g.id, g.name) }] : undefined })) : []),
    ...(latSemGrupo.length ? [{ id: "semgrupo", nome: gp.grupos.length ? "Sem vínculo" : "NPCs", quantidade: latSemGrupo.length, itens: itensDe(latSemGrupo) }] : [])];
  const idsVisiveis = ordemListas.ordenar(listasPadrao).filter(x => !ordemListas.oculta(x.id)).map(x => x.id);
  const pastasDasListas: PastaLateral[] = ordemListas.ordenar(listasPadrao).filter(x => !ordemListas.oculta(x.id)).map((x, i) => ({
    ...x, aberta: abertas.aberta(x.id, x.id === "aventureiros" || x.id === "companheiros" || x.id === "comerciantes" || x.id === "semgrupo"), atual: x.id === categoria && !aberto,
    aoAlternar: () => abertas.alternar(x.id, x.id === "aventureiros" || x.id === "companheiros" || x.id === "comerciantes" || x.id === "semgrupo"), aoEscolher: abrirLista(x.id),
    acoes: [...(x.acoes ?? []), { rotulo: "Mover para cima", icone: ArrowUp, separa: !!x.acoes?.length, desabilitada: i === 0, acao: () => ordemListas.mover(idsVisiveis, x.id, -1) },
      { rotulo: "Mover para baixo", icone: ArrowDown, desabilitada: i === idsVisiveis.length - 1, acao: () => ordemListas.mover(idsVisiveis, x.id, 1) },
      { rotulo: "Ocultar lista", icone: EyeOff, acao: () => { if (categoria === x.id) setCategoria(null); ordemListas.ocultar(x.id); } }] }));
  if (emJanela) return pagina;
  return <ExploradorDeRegistros rotuloLista={somenteMeus ? "Todos os meus personagens" : "Todos os personagens"} id="personagens" titulo={somenteMeus ? "Meus personagens" : "Personagens"} aberto={aberto} abrir={abrirAqui} onOpenContent={onOpenContent}
    busca={pesquisa} onBusca={setPesquisa} rotuloBusca="Buscar personagem"
    listaAtiva={!categoria} aoLista={() => setCategoria(null)}
    grupos={somenteMeus ? [{ titulo: "Jogadores", itens: itensDe(todasLinhas.filter(l => !l.npc)) }] : [
      ...(grupoInv.disponivel ? [{ titulo: "Grupo", itens: [], pastas: [{ id: "inventario-do-grupo", nome: "Inventário do grupo", folha: true, icone: Backpack, aberta: false, itens: [], quantidade: (grupoInv.grupo?.items.length ?? 0) + (grupoInv.grupo?.mounts.length ?? 0),
        atual: noGrupo && !aberto, aoAlternar: () => undefined, aoEscolher: () => { if (!abrirGrupoNaFicha()) { abrirAqui(undefined); setCategoria("inventario-do-grupo"); } } }] }] : []),
      { titulo: "Listas", itens: [], pastas: pastasDasListas,
        ...(mestre && gp.disponivel ? { novo: { rotulo: "Novo vínculo", aoClicar: () => setNovoGrupo(true) } } : {}),
        acoesDoTitulo: [
          ...(mestre && gp.disponivel ? [{ rotulo: "Novo vínculo", icone: Plus, acao: () => setNovoGrupo(true) }, { rotulo: "Gerenciar vínculos", icone: Settings2, acao: () => setGerenciandoGrupos(true) }] : []),
          { rotulo: "Expandir todas", icone: ChevronsUpDown, separa: mestre && gp.disponivel, acao: () => listasPadrao.forEach(x => abertas.definir(x.id, true)) }, { rotulo: "Recolher todas", icone: ChevronsDownUp, acao: () => listasPadrao.forEach(x => abertas.definir(x.id, false)) },
          ...(ordemListas.quantasOcultas(listasPadrao.map(x => x.id)) > 0 ? [{ rotulo: `Mostrar listas ocultas (${ordemListas.quantasOcultas(listasPadrao.map(x => x.id))})`, icone: Eye, separa: true, acao: ordemListas.mostrarTodas }] : []),
          { rotulo: "Restaurar ordem padrão", icone: Settings2, acao: ordemListas.restaurar }] }]}>
    {pagina}
  </ExploradorDeRegistros>;
}

/** Retratos de perfis simples, guardados no armazenamento da campanha. */
function useUrlsDosCaminhos(personagens: PersonagemCampanha[]): ReadonlyMap<string, string> {
  const capa = useCapa(), [urls, setUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const pedidos = personagens.filter(p => !p.retratoUrl && p.retratoCaminho).map(p => `${p.id} ${p.retratoCaminho}`).join("\n");
  useEffect(() => {
    if (!capa || !pedidos) { setUrls(new Map()); return; }
    let vivo = true;
    void Promise.all(pedidos.split("\n").map(async linha => { const [id, caminho] = linha.split(" "), { base, enquadramento } = separar(caminho), u = await capa.urlDe(base); return u.ok ? [id, juntar(u.data, enquadramento)] as const : null; }))
      .then(r => { if (vivo) setUrls(new Map(r.flatMap(x => (x ? [x] : [])))); }, () => {});
    return () => { vivo = false; };
  }, [capa, pedidos]);
  return urls;
}

/** Identidade pública de um personagem guiado, para quem NÃO é o dono: só o que o jogador publicou (nunca nível, PV, inventário ou escolhas). */
function CartaoPublicoGuiado({ reg }: { reg: Registro }) {
  const c = cartaoPublico(reg.meta);
  if (!c) return <div className="content"><h1>{reg.title}</h1><Aviso t="Apresentação indisponível."/></div>;
  const visto = presentation(c);
  return <div className="content ficha" data-testid="cartao-publico"><div className="eyebrow">PERSONAGEM</div>
    <div className="ficha-topo"><RetratoQuadrado tipo="personagem" src={c.imageUrl} tamanho={96} ampliar={visto.nome}/><div><h1>{visto.nome}</h1>{visto.alcunha && <p className="identidade-alcunha"><em>{visto.alcunha}</em></p>}</div></div>
    {c.race && <p>Raça: {c.race}</p>}{c.characterClass && <p>Classe: {c.characterClass}</p>}{c.level && <p>Nível: {c.level}</p>}{c.description && <p>{c.description}</p>}
    <p className="muted">Os detalhes da ficha são privados do jogador e do mestre.</p></div>;
}

/** Aba `ficha:<id>`: perfil do personagem. Dono edita; os demais só leem. */
export function FichaPagina({ id, onOpenContent }: { id: string; onOpenContent?: (s: TabSpec) => void }) {
  const api = useRegistros(), capa = useCapa(), { user } = useAuth(), fichasApi = useFichas(), { active } = useCampaigns();
  const mestreComFichas = active?.role === "mestre" && !!fichasApi;
  const [reg, setReg] = useState<Registro | null | undefined>(undefined), [erro, setErro] = useState<string | null>(null), [tentativa, setTentativa] = useState(0);
  const [nome, setNome] = useState(""), [classe, setClasse] = useState(""), [nivel, setNivel] = useState("1"), [publico, setPublico] = useState(false), [retrato, setRetrato] = useState<string | null>(null);
  const [subsecao, setSubsecao] = useState<"ficha" | "inventario">("ficha");
  const [inventario, setInventario] = useState<string[]>([]);
  const [novoItem, setNovoItem] = useState("");
  const toque = useRef<{ x: number; y: number } | null>(null);
  const gesto = {
    onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => { const t = e.touches[0]; toque.current = { x: t.clientX, y: t.clientY }; },
    onTouchEnd: (e: React.TouchEvent<HTMLDivElement>) => {
      if (!toque.current || window.matchMedia("(min-width:701px)").matches) return;
      const t = e.changedTouches[0], dx = t.clientX - toque.current.x, dy = t.clientY - toque.current.y;
      toque.current = null;
      if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,[contenteditable],button")) return;
      setSubsecao(dx < 0 ? "inventario" : "ficha");
    }
  };
  const secoes = <nav className="ficha-subnav" aria-label="Seções da ficha"><button type="button" className={subsecao === "ficha" ? "active" : ""} onClick={() => setSubsecao("ficha")}>Ficha</button><button type="button" className={subsecao === "inventario" ? "active" : ""} onClick={() => setSubsecao("inventario")}>Inventário</button></nav>;
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false), [confirmar, setConfirmar] = useState(false);
  const [novoRetrato, setNovoRetrato] = useState<{ arquivo: File; url: string } | null>(null), [ajustando, setAjustando] = useState(false);
  const urlRetrato = useUrlDoCaminho(retrato);
  const aplicar = useCallback((r: Registro) => {
    const p = lerPerfil(r.meta); setReg(r); registrarTitulo(id, r.title); setNome(r.title); setClasse(p.classe); setNivel(String(p.nivel)); setPublico(r.visibility === "campaign"); setRetrato(p.retrato); setInventario(Array.isArray(r.meta.inventario) ? r.meta.inventario.filter((x): x is string => typeof x === "string") : []);
  }, [id]);
  useEffect(() => {
    if (!api) return; let vivo = true;
    api.get(id).then(r => { if (!vivo) return; if (!r.ok) { setErro(r.error); return; } setErro(null); if (r.data && r.data.kind === "character") aplicar(r.data); else setReg(null); });
    return () => { vivo = false; };
  }, [api, id, aplicar, tentativa]);
  const dono = !!reg && reg.ownerId === user?.id;
  const original = reg ? lerPerfil(reg.meta) : null;
  const sujo = !!reg && dono && (nome !== reg.title || classe !== original!.classe || nivel !== String(original!.nivel) || publico !== (reg.visibility === "campaign") || retrato !== original!.retrato || JSON.stringify(inventario) !== JSON.stringify(Array.isArray(reg.meta.inventario) ? reg.meta.inventario : []));
  useUnsavedGuard(`ficha:${id}`, sujo);

  if (!api) return <div className="content"><Aviso t="Conta necessária."/></div>;
  if (erro) return <div className="content"><Aviso erro t={erro} onRetry={() => setTentativa(n => n + 1)}/></div>;
  if (reg === undefined) return <Carregando texto="Carregando personagem…" forma="ficha"/>;
  if (reg === null && mestreComFichas) return <CriadorGuiado id={id} onOpenContent={onOpenContent ?? (() => {})} initialView/>;
  if (reg === null) return <div className="content"><h1>Personagem</h1><Aviso t="Personagem não encontrado, excluído ou sem permissão para vê-lo."/></div>;

  if (ehGuiado(reg.meta)) return dono || (mestreComFichas && reg.campaignId === active?.campaign.id) ? <CriadorGuiado id={reg.id} onOpenContent={onOpenContent ?? (() => {})} initialView/> : <CartaoPublicoGuiado reg={reg}/>;   // ficha guiada: editor do dono; os demais só o cartão público
  if (!dono) {
    const p = lerPerfil(reg.meta);
    return <div className="content ficha" {...gesto}><div className="eyebrow">PERSONAGEM</div>
      <div className="ficha-topo"><RetratoDaFicha caminho={p.retrato} nome={reg.title} tamanho={72}/><div><h1>{reg.title}</h1><p>{p.classe || "Sem classe"} · nível {p.nivel}</p></div></div>{secoes}{subsecao === "inventario" && <ul>{inventario.map((item, i) => <li key={i}>{item}</li>)}</ul>}</div>;
  }
  const salvar = async (): Promise<boolean> => {
    const n = Number(nivel); const bad = validarPerfil(nome, classe, n); if (bad) { setMsg({ ok: false, t: bad }); return false; }
    setBusy(true); setMsg(null);
    const r = await api.update(reg.id, reg.version, { title: nome, visibility: publico ? "campaign" : "private", meta: { ...reg.meta, classe: classe.trim(), nivel: n, retrato, inventario } });
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, t: r.error }); return false; }
    aplicar(r.data); setMsg({ ok: true, t: "Personagem salvo." }); avisarRegistros(); return true;
  };
  const escolherRetrato = (f: File | undefined) => {
    if (!f || !capa) return; const bad = validarCapa(f); if (bad) { setMsg({ ok: false, t: bad }); return; }
    setMsg(null); setNovoRetrato({ arquivo: f, url: URL.createObjectURL(f) });
  };
  const fecharNovo = () => { if (novoRetrato) URL.revokeObjectURL(novoRetrato.url); setNovoRetrato(null); };
  const enviarRetrato = async (e: Enquadramento) => {
    if (!novoRetrato || !capa) return;
    setBusy(true); const r = await capa.enviar(reg.campaignId, novoRetrato.arquivo); setBusy(false);
    if (r.ok) setRetrato(juntar(r.data, e)); else setMsg({ ok: false, t: r.error });   // vale ao salvar; o arquivo anterior é apagado depois do salvamento
    fecharNovo();
  };
  const excluir = async () => { setBusy(true); const r = await api.remove(reg.id); setBusy(false); if (!r.ok) { setMsg({ ok: false, t: r.error }); return; } if (original?.retrato && capa) void capa.apagar(separar(original.retrato).base); setReg(null); avisarRegistros(); };
  return <div className="content ficha auth wide" {...gesto}><div className="eyebrow">PERSONAGEM · {reg.visibility === "campaign" ? "VISÍVEL PARA A CAMPANHA" : "PRIVADO (SÓ VOCÊ VÊ)"}</div>
    {secoes}
    <form noValidate onSubmit={e => { e.preventDefault(); void salvar().then(ok => { if (ok && original?.retrato && (!retrato || separar(retrato).base !== separar(original.retrato).base) && capa) void capa.apagar(separar(original.retrato).base); }); }}>
      {subsecao === "ficha" && <><div className="ficha-topo"><Retrato caminho={retrato} nome={nome} tamanho={72}/>
        <div className="row"><label className="btn-secondary file-btn">{retrato ? "Trocar retrato" : "Adicionar retrato"}<input type="file" className="arquivo-invisivel" accept="image/jpeg,image/png,image/webp" disabled={busy || !capa} onChange={e => { escolherRetrato(e.target.files?.[0]); e.target.value = ""; }}/></label>
          {retrato && <button type="button" className="btn-secondary" disabled={!urlRetrato} onClick={() => setAjustando(true)}>Ajustar enquadramento</button>}
          {retrato && <button type="button" className="btn-secondary" onClick={() => setRetrato(null)}>Remover retrato</button>}</div></div>
      {novoRetrato && <EditorEnquadramento titulo="Enquadrar retrato" src={novoRetrato.url} proporcao={1} previas={[96, 56]} ocupado={busy} confirmar="Usar esta imagem" onConfirmar={e => void enviarRetrato(e)} onCancelar={fecharNovo}/>}
      {ajustando && retrato && urlRetrato && <EditorEnquadramento titulo="Ajustar enquadramento do retrato" src={urlRetrato} inicial={separar(retrato).enquadramento} proporcao={1} previas={[96, 56]}
        onConfirmar={e => { setRetrato(juntar(retrato, e)); setAjustando(false); }} onCancelar={() => setAjustando(false)}/>}
      <label>Nome<input name="nome" autoComplete="off" value={nome} maxLength={120} onChange={e => setNome(e.target.value)}/></label>
      <label>Classe<input name="classe" autoComplete="off" value={classe} maxLength={40} onChange={e => setClasse(e.target.value)} placeholder="Ex.: Clériga"/></label>
      <label>Nível<input type="number" inputMode="numeric" min={NIVEL_MIN} max={NIVEL_MAX} value={nivel} onChange={e => setNivel(e.target.value)}/></label>
      <label className="check"><input type="checkbox" checked={publico} onChange={e => setPublico(e.target.checked)}/> Visível para a campanha (aparece em Aventureiros no Início)</label>
      </>}
      {subsecao === "inventario" && <section className="ficha-inventario">
        <h2>Inventário</h2>
        <p>Itens carregados pelo personagem. Salve para sincronizar entre dispositivos.</p>
        {publico && <p className="notice" role="note">Atenção: nesta ficha simples o inventário é gravado junto do perfil e fica visível para a campanha enquanto estiver publicada. Para um inventário privado, use o criador guiado.</p>}
        <ul>{inventario.map((item, i) => <li key={i}><span>{item}</span><button type="button" className="btn-secondary" onClick={() => setInventario(items => items.filter((_, j) => j !== i))}>Remover</button></li>)}</ul>
        <div className="row"><input aria-label="Nome do item" placeholder="Novo item" value={novoItem} onChange={e => setNovoItem(e.target.value)}/><button type="button" className="btn-secondary" onClick={() => { if (novoItem.trim()) { setInventario(items => [...items, novoItem.trim()]); setNovoItem(""); } }}>Adicionar</button></div>
      </section>}
      <div className="row"><button type="submit" className="btn-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
        {!confirmar ? <button type="button" className="btn-secondary danger" onClick={() => setConfirmar(true)}><Trash2 size={15} aria-hidden="true"/> Excluir</button>
          : <><button type="button" className="btn-secondary danger" disabled={busy} onClick={() => void excluir()}>Confirmar exclusão</button><button type="button" className="btn-secondary" onClick={() => setConfirmar(false)}>Cancelar</button></>}</div>
      {msg && <Aviso erro={!msg.ok} t={msg.t}/>}
    </form></div>;
}
