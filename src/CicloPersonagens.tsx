import { Carregando } from "./ui/Carregando";
// Ciclo de vida dos personagens na interface: situação, ofertas e avisos da campanha ativa, e as janelas de renúncia, gestão pelo
// mestre, exclusão em lote e aceite de transferência. Quem pode o quê é decidido no banco (0021); sem ela nada disto é oferecido.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { useCampaigns } from "./CampaignsContext";
import { useFichas, useRegistros } from "./RegistrosContext";
import { avisarRegistros, useVersaoRegistros } from "./registrosStore";
import { avisarConhecimento, type Conhecimento } from "./compendio/conhecimento";
import { GerenciarConhecimento } from "./compendio/GerenciarConhecimento";
import { limparRecuperacao } from "./criador/recuperacao";
import { fichasDaPrevia, listarPersonagens, type PersonagemCampanha } from "./personagensCampanha";
import { useModoJogador } from "./modoJogador";
import { useJogadoresCampanha } from "./jogadoresCampanha";
import { CONFIRMACAO_DE_EXCLUSAO, type ConhecimentoDoCiclo, type AcaoCiclo, type AvisoPersonagem, type OfertaPersonagem, type Situacao } from "./cicloPersonagem";
import type { Member } from "./campaigns";
import type { Kind } from "./workspace";
import { Modal } from "./ui/Modal";
import { useVidas, VITALIDADES, type EstadoVitalidade } from "./npc/estado";
import type { Historia } from "./ficha/lugares";
import { OlhosDoMestreContext } from "./ficha/olhosDoMestre";

/** Pede ao workspace (computador e celular) que feche as páginas que o usuário não pode mais acessar. */
export const CICLO_ACESSO = "compendio:ciclo-acesso";
export type DetalheAcesso = { campaignId: string; ids: string[]; kinds: Kind[] };

export const ROTULO_SITUACAO: Record<Situacao, string> = { ativo: "Ativo", aguardando: "Aguardando decisão", arquivado: "Arquivado", npc: "NPC", compendio: "Só no Compêndio" };

type Janela =
  | { tipo: "renuncia"; id: string }
  | { tipo: "gestao"; id: string }
  | { tipo: "conhecimento"; id: string }
  | { tipo: "lote"; ids: string[] }
  | { tipo: "oferta"; oferta: OfertaPersonagem };

type Ciclo = {
  /** O banco tem a 0021. */ disponivel: boolean;
  ofertas: OfertaPersonagem[]; avisos: AvisoPersonagem[];
  /** Situação atual do personagem (ausente se a lista ainda não chegou ou ele não existe mais para quem pergunta). */ situacaoDe: (id: string) => Situacao | undefined;
  lerAvisos: (ids: number[]) => Promise<boolean>;
  pedirRenuncia: (id: string) => void;
  gerenciar: (id: string) => void;
  /** Janela "Gerenciar conhecimento" do personagem que virou NPC: só Oculto ou Visível aos jogadores. */
  conhecimento: (id: string) => void;
  /** Personagem que virou NPC e foi marcado como companheiro. */ companheiroDe: (id: string) => boolean;
  marcarCompanheiro: (id: string, valor: boolean) => Promise<boolean>;
  /** Personagem que virou NPC e foi mostrado aos jogadores. */ visivelDe: (id: string) => boolean;
  marcarVisivel: (id: string, valor: boolean) => Promise<boolean>;
  /** 0085: nível e informações liberadas do personagem que virou NPC (só o mestre); `null` = banco sem a 0085. */
  lerConhecimento: (id: string) => Promise<ConhecimentoDoCiclo | null>;
  gravarConhecimento: (id: string, d: ConhecimentoDoCiclo) => Promise<boolean>;
  /** 0086: aplica à identidade pública o que o mestre liberou; devolve o erro, ou vazio se deu certo. */
  gravarIdentidade: (id: string, liberado: string[]) => Promise<string>;
  /** 0095: a História liberada do personagem que virou NPC; `disponivel` falso = banco sem a 0095. */
  lerHistoria: (id: string) => Promise<{ disponivel: boolean; texto: string | null }>;
  /** 0096: nome e raça públicos (só o mestre grava) e o estado vital liberado; `disponivel` falso = banco sem a 0096. */
  gravarNomes: (id: string, nome: string, raca: string) => Promise<boolean>;
  lerEstado: (id: string) => Promise<{ disponivel: boolean; estado: string | null }>;
  excluirVarios: (ids: string[]) => void;
  abrirOferta: (o: OfertaPersonagem) => void;
};
const Ctx = createContext<Ciclo>({ disponivel: false, ofertas: [], avisos: [], situacaoDe: () => undefined, lerAvisos: async () => true, pedirRenuncia() {}, gerenciar() {}, conhecimento() {}, companheiroDe: () => false, marcarCompanheiro: async () => false, visivelDe: () => false, marcarVisivel: async () => false, lerConhecimento: async () => null, gravarConhecimento: async () => false, gravarIdentidade: async () => "indisponível", lerHistoria: async () => ({ disponivel: false, texto: null }), gravarNomes: async () => false, lerEstado: async () => ({ disponivel: false, estado: null }), excluirVarios() {}, abrirOferta() {} });
export const useCiclo = () => useContext(Ctx);

export function CicloProvider({ children }: { children: ReactNode }) {
  const fichas = useFichas(), { active } = useCampaigns(), { user } = useAuth(), versao = useVersaoRegistros();
  const api = fichas?.ciclo, cid = active?.campaign.id, souMestre = active?.role === "mestre";
  const escopo = `${user?.id}:${cid}:${active?.role}`;
  const [estado, setEstado] = useState<{ escopo: string; disponivel: boolean; ofertas: OfertaPersonagem[]; avisos: AvisoPersonagem[]; situacoes?: Map<string, Situacao>; companheiros?: Set<string>; visiveis?: Set<string> }>();
  const [janela, setJanela] = useState<Janela | null>(null), [volta, setVolta] = useState(0);
  const assinatura = useRef<{ escopo: string; valor: string }>();
  const escopoAtual = useRef(escopo); escopoAtual.current = escopo;
  useEffect(() => { setJanela(null); }, [escopo]);
  useEffect(() => {
    if (!api) return;
    // reserva do tempo real: a cada 2 min com a aba à vista; voltar à aba só relê se a última leitura tem mais de 20 s
    let ultima = Date.now();
    const reler = () => { if (document.visibilityState !== "hidden") { ultima = Date.now(); setVolta(v => v + 1); } };
    const aoFocar = () => { if (Date.now() - ultima > 20_000) reler(); };
    window.addEventListener("focus", aoFocar);
    const timer = setInterval(reler, 120000);
    return () => { window.removeEventListener("focus", aoFocar); clearInterval(timer); };
  }, [api]);
  useEffect(() => {
    if (!api || !cid) return;
    let vivo = true;
    void (async () => {
      const s = await api.situacoes(cid);
      if (!vivo || !s.ok) return;
      if (s.data === null) { setEstado({ escopo, disponivel: false, ofertas: [], avisos: [] }); return; }
      const [o, a] = await Promise.all([api.ofertas(cid), api.avisos(cid)]);
      if (!vivo) return;
      setEstado({ escopo, disponivel: true, ofertas: o.ok ? o.data : [], avisos: a.ok ? a.data : [], situacoes: new Map(s.data.map(x => [x.id, x.state as Situacao])), companheiros: new Set(s.data.filter(x => x.companion).map(x => x.id)), visiveis: new Set(s.data.filter(x => x.visible).map(x => x.id)) });
      // outro aparelho (ou o mestre) mudou a situação: atualiza listas e, para o jogador, fecha a ficha que saiu do alcance dele
      const valor = JSON.stringify([s.data, o.ok ? o.data.map(x => x.id) : []]);
      const anterior = assinatura.current;
      assinatura.current = { escopo, valor };
      if (anterior?.escopo === escopo && anterior.valor !== valor) { avisarRegistros(); avisarConhecimento(); }
      const fora = souMestre ? [] : s.data.filter(x => x.state !== "ativo").map(x => x.id);
      if (fora.length) window.dispatchEvent(new CustomEvent<DetalheAcesso>(CICLO_ACESSO, { detail: { campaignId: cid, ids: fora, kinds: ["ficha", "criador"] } }));
    })().catch(() => {});
    return () => { vivo = false; };
  }, [api, cid, escopo, souMestre, versao, volta]);

  const atual = estado?.escopo === escopo ? estado : undefined;
  const lerAvisos = useCallback(async (ids: number[]) => {
    if (!api || !ids.length) return true;
    const r = await api.lerAvisos(ids);
    if (r.ok) setEstado(e => e && { ...e, avisos: e.avisos.map(a => (ids.includes(a.id) && !a.readAt ? { ...a, readAt: new Date().toISOString() } : a)) });
    return r.ok;
  }, [api]);
  const fechar = () => setJanela(null);
  /** Depois de uma operação confirmada pelo banco: fecha o que saiu do alcance, descarta cópias locais e recarrega as telas. */
  const concluir = (ids: string[], fecharAbas: Kind[]) => {
    if (!cid || escopoAtual.current !== escopo) return;
    if (fecharAbas.length) {
      if (user) ids.forEach(id => limparRecuperacao(user.id, cid, id));
      window.dispatchEvent(new CustomEvent<DetalheAcesso>(CICLO_ACESSO, { detail: { campaignId: cid, ids, kinds: fecharAbas } }));
    }
    setJanela(null); setVolta(v => v + 1); avisarRegistros(); avisarConhecimento();
  };

  const valor: Ciclo = {
    disponivel: !!atual?.disponivel, ofertas: atual?.ofertas ?? [], avisos: atual?.avisos ?? [], situacaoDe: id => atual?.situacoes?.get(id), lerAvisos,
    pedirRenuncia: id => setJanela({ tipo: "renuncia", id }),
    gerenciar: id => setJanela({ tipo: "gestao", id }),
    conhecimento: id => setJanela({ tipo: "conhecimento", id }),
    companheiroDe: id => !!atual?.companheiros?.has(id),
    visivelDe: id => !!atual?.visiveis?.has(id),
    marcarVisivel: async (id, v) => {
      if (!api?.visivel || !cid) return false;
      const r = await api.visivel(cid, id, v);
      if (r.ok) { setVolta(x => x + 1); avisarRegistros(); avisarConhecimento(); }
      return r.ok;
    },
    lerConhecimento: async id => {
      if (!api?.lerConhecimento || !cid) return null;
      const r = await api.lerConhecimento(cid, id);
      return r.ok ? r.data : null;
    },
    gravarConhecimento: async (id, d) => {
      if (!api?.gravarConhecimento || !cid) return false;
      const r = await api.gravarConhecimento(cid, id, d);
      if (r.ok) { setVolta(x => x + 1); avisarRegistros(); avisarConhecimento(); }
      return r.ok;
    },
    gravarNomes: async (id, nome, raca) => {
      if (!api?.gravarNomes || !cid) return false;
      return (await api.gravarNomes(cid, id, nome, raca)).ok;
    },
    lerEstado: async id => {
      if (!api?.lerEstado || !cid) return { disponivel: false, estado: null };
      const r = await api.lerEstado(cid, id);
      return r.ok ? { disponivel: true, estado: r.data } : { disponivel: false, estado: null };
    },
    lerHistoria: async id => {
      if (!api?.lerHistoria || !cid) return { disponivel: false, texto: null };
      const r = await api.lerHistoria(cid, id);
      return r.ok ? { disponivel: true, texto: r.data } : { disponivel: false, texto: null };
    },
    gravarIdentidade: async (id, liberado) => {
      if (!api?.gravarIdentidade || !cid) return "O banco ainda não foi atualizado para esta ação.";
      const r = await api.gravarIdentidade(cid, id, liberado);
      if (r.ok) { setVolta(x => x + 1); avisarRegistros(); avisarConhecimento(); }
      return r.ok ? "" : r.error;
    },
    marcarCompanheiro: async (id, v) => {
      if (!api?.companheiro || !cid) return false;
      const r = await api.companheiro(cid, id, v);
      if (r.ok) { setVolta(x => x + 1); avisarRegistros(); avisarConhecimento(); }
      return r.ok;
    },
    excluirVarios: ids => setJanela({ tipo: "lote", ids }),
    abrirOferta: oferta => setJanela({ tipo: "oferta", oferta }),
  };
  return <Ctx.Provider value={valor}>{children}
    {janela?.tipo === "renuncia" && <Renuncia key={janela.id} id={janela.id} onFechar={fechar} onFeito={() => concluir([janela.id], ["ficha", "criador"])}/>}
    {janela?.tipo === "gestao" && <Gestao key={janela.id} id={janela.id} onFechar={fechar} onFeito={kinds => concluir([janela.id], kinds)}/>}
    {janela?.tipo === "conhecimento" && <ConhecimentoDoCiclo key={janela.id} id={janela.id} onFechar={fechar}/>}
    {janela?.tipo === "lote" && <Lote key={janela.ids.join()} ids={janela.ids} onFechar={fechar} onFeito={() => concluir(janela.ids, ["ficha", "criador", "identidade"])}/>}
    {janela?.tipo === "oferta" && <Oferta key={janela.oferta.id} oferta={janela.oferta} onFechar={fechar} onFeito={() => concluir([janela.oferta.characterId], [])}/>}
  </Ctx.Provider>;
}

/** Lê de novo os personagens ao abrir a janela: a revisão conferida pelo banco é a que a pessoa está vendo. */
function usePersonagensAtuais() {
  const registros = useRegistros(), fichas = useFichas(), { active } = useCampaigns(), { user } = useAuth(), previa = useModoJogador().ativa;
  const [r, setR] = useState<{ lista?: PersonagemCampanha[]; erro?: string }>({});
  const cid = active?.campaign.id, uid = user?.id ?? null;
  useEffect(() => {
    if (!registros || !cid) return;
    let vivo = true;
    listarPersonagens(cid, { registros, fichas: fichasDaPrevia(fichas, previa), userId: uid }).then(x => { if (vivo) setR(x.ok ? { lista: x.data.personagens } : { erro: x.error }); }, () => { if (vivo) setR({ erro: "Não foi possível carregar o personagem." }); });
    return () => { vivo = false; };
  }, [registros, fichas, cid, uid, previa]);
  return r;
}

/** Uma operação por janela: repetir depois de uma falha de rede usa o mesmo identificador. */
function useOperacao() {
  const fichas = useFichas(), { active } = useCampaigns();
  const id = useRef<{ acao: string; operacao: string }>();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const executar = async (ids: string[], acao: AcaoCiclo, revisoes: Record<string, number>, destino?: string) => {
    if (!fichas?.ciclo || !active || ocupado) return false;
    const chave = JSON.stringify([ids, acao, destino]);
    if (id.current?.acao !== chave) id.current = { acao: chave, operacao: crypto.randomUUID() };
    setOcupado(true); setErro("");
    try {
      // só se chega aqui pela exclusão depois da confirmação explícita da própria janela
      const r = await fichas.ciclo.agir({ campaignId: active.campaign.id, ids, acao, operacao: id.current.operacao, revisoes, destino, ...(acao === "excluir" ? { confirmacao: CONFIRMACAO_DE_EXCLUSAO } : {}) });
      if (!r.ok) { setErro(r.error); return false; }
      return true;
    } catch { setErro("Não foi possível confirmar a operação. Confira a lista antes de tentar de novo."); return false; }
    finally { setOcupado(false); }
  };
  return { executar, ocupado, erro, setErro };
}
const revisoesDe = (ps: PersonagemCampanha[]) => Object.fromEntries(ps.flatMap(p => (p.revisao !== undefined ? [[p.id, p.revisao]] : [])));

function Renuncia({ id, onFechar, onFeito }: { id: string; onFechar: () => void; onFeito: () => void }) {
  const { lista, erro: falhaDeLeitura } = usePersonagensAtuais(), op = useOperacao();
  const p = lista?.find(x => x.id === id), [ciente, setCiente] = useState(false);
  return <Modal titulo="Excluir personagem" onFechar={onFechar} ocupado={op.ocupado} acoes={<>
    <button type="button" className="btn-secondary" data-foco disabled={op.ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-secondary danger" disabled={!p || !p.meu || !ciente || op.ocupado} onClick={() => void op.executar([id], "renunciar", revisoesDe(p ? [p] : [])).then(ok => { if (ok) onFeito(); })}>{op.ocupado ? "Excluindo…" : "Excluir personagem"}</button></>}>
    {!lista && !falhaDeLeitura && <Carregando texto="Carregando personagem…" forma="ficha"/>}
    {falhaDeLeitura && <p role="alert">{falhaDeLeitura}</p>}
    {lista && (!p || !p.meu) && <p role="alert">Este personagem não está mais sob o seu controle.</p>}
    {p?.meu && <>
      <p>Você vai perder o controle de <strong>{p.nome}</strong> nesta campanha: a ficha sai da sua lista e você não poderá mais abri-la nem editá-la.</p>
      <p>O mestre será avisado e decide o destino do personagem. Ele pode preservar a ficha, o inventário, o progresso, a identidade e os vínculos. Alterações ainda não salvas são descartadas. Você pode criar outro personagem em seguida.</p>
      <label className="check ciclo-confirmo"><input type="checkbox" checked={ciente} disabled={op.ocupado} onChange={e => setCiente(e.target.checked)}/> Entendo que vou perder o controle deste personagem</label>
    </>}
    {op.erro && <p role="alert">{op.erro}</p>}
  </Modal>;
}

type Opcao = { acao: AcaoCiclo; titulo: string; texto: string };
const OPCOES: Opcao[] = [
  { acao: "compendio", titulo: "Manter apenas no Compêndio", texto: "Remove a ficha técnica; a identidade e os vínculos continuam no Compêndio. Uma cópia privada fica guardada por 30 dias para recuperação pelo responsável do sistema." },
  { acao: "arquivar", titulo: "Arquivar personagem", texto: "Preserva a ficha inteira e os vínculos, sem prazo, enquanto a campanha existir. Sai das listas de ativos." },
  { acao: "npc", titulo: "Converter em NPC", texto: "A ficha completa passa ao seu controle, no mesmo registro, listado entre os NPCs." },
  { acao: "reativar", titulo: "Reativar", texto: "Volta a ser um personagem ativo, sob o seu controle. Para devolver a um jogador, transfira." },
  { acao: "transferir", titulo: "Transferir para outro jogador", texto: "Quem receber precisa aceitar. Ficha, inventário, progresso, identidade e vínculos vão junto." },
  { acao: "excluir", titulo: "Excluir definitivamente", texto: "Apaga a ficha e a cópia de recuperação, o registro no Compêndio e os vínculos. Ficam só os documentos e históricos. Não há como recuperar; cópias em backups técnicos expiram no prazo do provedor." },
];
const opcoesPara = (p: PersonagemCampanha): Opcao[] => OPCOES.filter(o => {
  if (o.acao === "excluir") return true;
  if (!p.guiado || p.situacao === "compendio") return false;
  if (o.acao === "arquivar") return p.situacao !== "arquivado";
  if (o.acao === "npc") return p.situacao !== "npc";
  if (o.acao === "reativar") return p.situacao !== "ativo";
  return true;
});

function useParticipantes() {
  const { api, active } = useCampaigns(), cid = active?.campaign.id;
  const [membros, setMembros] = useState<Member[]>([]);
  useEffect(() => {
    if (!api || !cid || typeof api.members !== "function") return;
    let vivo = true;
    void api.members(cid).then(r => { if (vivo && r.ok) setMembros(r.data); }, () => {});
    return () => { vivo = false; };
  }, [api, cid]);
  return membros;
}

function Gestao({ id, onFechar, onFeito }: { id: string; onFechar: () => void; onFeito: (fecharAbas: Kind[]) => void }) {
  const { lista, erro: falhaDeLeitura } = usePersonagensAtuais(), op = useOperacao(), membros = useParticipantes(), jogador = useJogadoresCampanha(), { user } = useAuth();
  const p = lista?.find(x => x.id === id);
  const [escolha, setEscolha] = useState<AcaoCiclo | "">(""), [destino, setDestino] = useState(""), [confirmado, setConfirmado] = useState(false);
  const destrutiva = escolha === "excluir" || escolha === "compendio";
  const pronto = !!p && !!escolha && (!destrutiva || confirmado) && (escolha !== "transferir" || !!destino);
  const confirmar = () => {
    if (!p || !escolha) return;
    void op.executar([id], escolha, revisoesDe([p]), escolha === "transferir" ? destino : undefined)
      .then(ok => { if (ok) onFeito(escolha === "excluir" ? ["ficha", "criador", "identidade"] : escolha === "compendio" ? ["ficha", "criador"] : []); });
  };
  const nomeDe = (uid: string) => jogador(uid) ?? membros.find(m => m.user_id === uid)?.display_name ?? "participante";
  return <Modal titulo="Gerenciar personagem" largura={560} onFechar={onFechar} ocupado={op.ocupado} acoes={<>
    <button type="button" className="btn-secondary" data-foco disabled={op.ocupado} onClick={onFechar}>{p?.situacao === "aguardando" ? "Decidir depois" : "Fechar"}</button>
    <button type="button" className={destrutiva ? "btn-secondary danger" : "btn-primary"} disabled={!pronto || op.ocupado} onClick={confirmar}>{op.ocupado ? "Aplicando…" : escolha === "excluir" ? "Excluir definitivamente" : "Confirmar"}</button></>}>
    {!lista && !falhaDeLeitura && <Carregando texto="Carregando personagem…" forma="ficha"/>}
    {falhaDeLeitura && <p role="alert">{falhaDeLeitura}</p>}
    {lista && !p && <p role="alert">Este personagem não está mais disponível nesta campanha.</p>}
    {p && <div className="ciclo-gestao">
      <p><strong>{p.nome}</strong> · {ROTULO_SITUACAO[p.situacao]}{p.ownerId && p.ownerId !== user?.id ? ` · Jogador: ${nomeDe(p.ownerId)}` : ""}</p>
      {p.pendenteDe && <p className="notice" role="note">Transferência aguardando o aceite de {nomeDe(p.pendenteDe)}.{" "}
        <button type="button" className="btn-link" disabled={op.ocupado} onClick={() => void op.executar([id], "cancelar-transferencia", {}).then(ok => { if (ok) onFeito([]); })}>Cancelar transferência</button></p>}
      <fieldset className="ciclo-opcoes" disabled={op.ocupado}><legend>O que fazer com este personagem?</legend>
        {opcoesPara(p).map(o => <label key={o.acao} className={"ciclo-opcao" + (o.acao === "excluir" ? " perigo" : "")}>
          <input type="radio" name="ciclo-acao" value={o.acao} checked={escolha === o.acao} onChange={() => { setEscolha(o.acao); setConfirmado(false); op.setErro(""); }}/>
          <span><strong>{o.titulo}</strong><small>{o.texto}</small></span></label>)}
      </fieldset>
      {escolha === "transferir" && <label>Novo jogador<select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Selecione</option>
        {membros.filter(m => m.user_id !== p.ownerId).map(m => <option key={m.user_id} value={m.user_id}>{m.display_name}{m.user_id === user?.id ? " (você, sem precisar de aceite)" : ""}</option>)}</select></label>}
      {destrutiva && <label className="check ciclo-confirmo"><input type="checkbox" checked={confirmado} onChange={e => setConfirmado(e.target.checked)}/>
        {escolha === "excluir" ? `Confirmo a exclusão definitiva de ${p.nome}, sem cópia de recuperação` : `Confirmo a remoção da ficha técnica de ${p.nome}`}</label>}
    </div>}
    {op.erro && <p role="alert">{op.erro}</p>}
  </Modal>;
}

function Lote({ ids, onFechar, onFeito }: { ids: string[]; onFechar: () => void; onFeito: () => void }) {
  const { lista, erro: falhaDeLeitura } = usePersonagensAtuais(), op = useOperacao();
  const alvos = lista?.filter(p => ids.includes(p.id)) ?? [], [texto, setTexto] = useState("");
  const completos = !!lista && alvos.length === ids.length;
  return <Modal titulo="Excluir personagens" largura={520} onFechar={onFechar} ocupado={op.ocupado} acoes={<>
    <button type="button" className="btn-secondary" data-foco disabled={op.ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-secondary danger" disabled={!completos || texto.trim() !== "EXCLUIR" || op.ocupado} onClick={() => void op.executar(ids, "excluir", revisoesDe(alvos)).then(ok => { if (ok) onFeito(); })}>{op.ocupado ? "Excluindo…" : `Excluir ${ids.length}`}</button></>}>
    {!lista && !falhaDeLeitura && <Carregando texto="Carregando personagens…"/>}
    {falhaDeLeitura && <p role="alert">{falhaDeLeitura}</p>}
    {lista && !completos && <p role="alert">A lista mudou. Feche esta janela e selecione de novo.</p>}
    {completos && <>
      <p>Excluir definitivamente {alvos.length === 1 ? "este personagem" : `estes ${alvos.length} personagens`}? Fichas (sem cópia de recuperação), registros no Compêndio e vínculos são apagados. Ficam só os documentos e históricos. Se um falhar, nenhum é excluído.</p>
      <ul className="ciclo-alvos" aria-label="Personagens a excluir">{alvos.map(p => <li key={p.id}>{p.nome} <small className="muted">{ROTULO_SITUACAO[p.situacao]}</small></li>)}</ul>
      <label>Digite EXCLUIR para confirmar<input value={texto} autoComplete="off" disabled={op.ocupado} onChange={e => setTexto(e.target.value)}/></label>
    </>}
    {op.erro && <p role="alert">{op.erro}</p>}
  </Modal>;
}

function Oferta({ oferta, onFechar, onFeito }: { oferta: OfertaPersonagem; onFechar: () => void; onFeito: () => void }) {
  const fichas = useFichas(), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const responder = async (aceitar: boolean) => {
    if (!fichas?.ciclo || ocupado) return;
    setOcupado(true); setErro("");
    try { const r = await fichas.ciclo.responder(oferta.id, aceitar); if (r.ok) onFeito(); else setErro(r.error); }
    catch { setErro("Não foi possível responder. Confira sua conexão e tente novamente."); }
    finally { setOcupado(false); }
  };
  return <Modal titulo="Transferência de personagem" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" disabled={ocupado} onClick={() => void responder(false)}>Recusar</button>
    <button type="button" className="btn-primary" disabled={ocupado} onClick={() => void responder(true)}>Aceitar personagem</button></>}>
    <p>O mestre quer transferir <strong>{oferta.title}</strong> para você.</p>
    <p className="muted">Ao aceitar, você passa a controlar a ficha, com inventário e progresso. Fechar esta janela deixa o pedido pendente.</p>
    {erro && <p role="alert">{erro}</p>}
  </Modal>;
}

/** "Gerenciar conhecimento" do personagem que virou NPC: ele não tem níveis, só aparece ou não aos jogadores. Os dados continuam como estão. */
function ConhecimentoDoCiclo({ id, onFechar }: { id: string; onFechar: () => void }) {
  const ciclo = useCiclo(), { lista } = usePersonagensAtuais(), p = lista?.find(x => x.id === id);
  // 0085: a janela completa dos NPCs (níveis, "O jogador vê", Avançado). Sem a 0085 no banco, cai na janela simples de antes.
  const [dados, setDados] = useState<ConhecimentoDoCiclo | null | undefined>(undefined), [gravando, setGravando] = useState(false), [erroCompleto, setErroCompleto] = useState("");
  // 0095: o texto da ficha (naturalidade, residência, descrição, história) que o mestre pode liberar; sem a 0095 a janela fica como era
  const fichas = useFichas(), [historia, setHistoria] = useState<Historia | null | undefined>(undefined);
  useEffect(() => { let vivo = true; void ciclo.lerConhecimento(id).then(d => { if (vivo) setDados(d); }); return () => { vivo = false; }; }, [id]);
  useEffect(() => {
    let vivo = true;
    void ciclo.lerHistoria(id).then(async h => {
      if (!h.disponivel || !fichas) { if (vivo) setHistoria(null); return; }
      const r = await fichas.carregar(id);
      if (vivo) setHistoria(r.ok && r.data ? (r.data.ficha.draft.story ?? {}) : null);
    }, () => { if (vivo) setHistoria(null); });
    return () => { vivo = false; };
  }, [id, fichas]);
  // 0096: nome e raça públicos e estado vital; sem a 0096 estes controles não aparecem
  const vidas = useVidas(), [estadoInicial, setEstadoInicial] = useState<EstadoVitalidade | null | undefined>(undefined), [estado, setEstado] = useState<EstadoVitalidade>("vivo");
  const [nomePublico, setNomePublico] = useState<string | null>(null), [racaPublica, setRacaPublica] = useState<string | null>(null);
  useEffect(() => { let vivo = true; void ciclo.lerEstado(id).then(e => { if (!vivo) return; const v = e.disponivel ? (e.estado as EstadoVitalidade | null) ?? "vivo" : null; setEstadoInicial(v); if (v) setEstado(v); }); return () => { vivo = false; }; }, [id]);
  if (dados === undefined || historia === undefined || estadoInicial === undefined) return null;
  const comNomes = !!dados && "nomePublico" in dados;
  const nomeAtual = nomePublico ?? dados?.nomePublico ?? "", racaAtual = racaPublica ?? dados?.racaPublica ?? "";
  const mudouNomes = comNomes && (nomeAtual !== (dados?.nomePublico ?? "") || racaAtual !== (dados?.racaPublica ?? "")), mudouEstado = !!estadoInicial && estado !== estadoInicial;
  if (dados) {
    // "Função" é a escrita na ficha; classe e nível são um campo à parte. Quem tinha liberado a "Função" antiga (classe e nível) segue liberando a classe.
    const liberado = dados.liberado.includes("occupation") && !dados.liberado.includes("class") ? [...dados.liberado, "class"].sort() : dados.liberado;
    const entry = { id, category: "npc", systemId: "dnd5e-2014", title: p?.nome ?? "Personagem", version: 0, visible: dados.visivel, revealed: liberado, knowledgeLevel: dados.nivel ?? undefined,
      fields: { race: p?.raca ?? "", class: [p?.classeNaLista ?? p?.classe, p?.nivel != null ? `nível ${p.nivel}` : ""].filter(Boolean).join(" · "),
        ...(historia?.ocupacao?.trim() ? { occupation: historia.ocupacao.trim() } : {}),
        ...(historia?.naturalidade?.trim() ? { birthplace: historia.naturalidade.trim() } : {}), ...(historia?.residencia?.trim() ? { residence: historia.residencia.trim() } : {}), ...(historia?.historia?.trim() ? { history: historia.historia.trim() } : {}) },
      ...(estadoInicial ? { vitalStatus: estado } : {}),
      description: historia?.descricao?.trim() ? [{ type: "paragraph", content: [{ type: "text", text: historia.descricao.trim() }] }] : [], registered: true } as unknown as Conhecimento;
    return <GerenciarConhecimento entry={entry} extras={[{ id: "class", label: "Classe e nível" }]} alteradoExtra={mudouNomes || mudouEstado}
      acima={(comNomes || estadoInicial) ? <div className="cd-form">
        {comNomes && <><label>Nome público<input maxLength={120} value={nomeAtual} placeholder="Igual ao nome" onChange={e => setNomePublico(e.target.value)}/></label>
          <label>Raça pública<input maxLength={120} value={racaAtual} placeholder="Igual à raça" onChange={e => setRacaPublica(e.target.value)}/>
          <small className="muted">Como os jogadores veem nome e raça quando liberados abaixo. Vazio: o nome e a raça reais.</small></label></>}
        {estadoInicial && <label>Estado<select value={estado} onChange={e => setEstado(e.target.value as EstadoVitalidade)}>{VITALIDADES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>}
      </div> : undefined} links={[]} origem={`ciclo:${id}`} busy={gravando} erro={erroCompleto} onCancelar={onFechar}
      aviso={`Ao salvar, o que não estiver marcado deixa de aparecer aos jogadores: Nome (e alcunha), Raça, Classe e nível${historia ? ", Função, Naturalidade, Residência, Descrição e História" : ""}. O retrato segue como está.`}
      onSalvar={r => {
        setGravando(true); setErroCompleto("");
        const identidade = historia ? identidadeDaLista(r.revealed) : identidadeDaLista(r.revealed).filter(k => k === "name" || k === "race" || k === "class");
        void ciclo.gravarConhecimento(id, { nivel: r.level ?? null, liberado: r.revealed, visivel: r.visible })
          .then(async ok => {
            if (!ok) return "Não foi possível salvar. Tente de novo.";
            if (mudouNomes && !(await ciclo.gravarNomes(id, nomeAtual, racaAtual))) return "Não foi possível salvar o nome e a raça públicos. Tente de novo.";
            if (mudouEstado && !(await vidas.definir(id, estado))) return "Não foi possível alterar o estado. Tente de novo.";
            return ciclo.gravarIdentidade(id, identidade);
          })
          .then(erro => { setGravando(false); if (!erro) onFechar(); else setErroCompleto(erro); });
      }}/>;
  }
  return <ConhecimentoSimplesDoCiclo id={id} onFechar={onFechar}/>;
}
function ConhecimentoSimplesDoCiclo({ id, onFechar }: { id: string; onFechar: () => void }) {
  const ciclo = useCiclo(), { lista } = usePersonagensAtuais(), p = lista?.find(x => x.id === id);
  const atual = ciclo.visivelDe(id), [valor, setValor] = useState<boolean | null>(null), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const escolha = valor ?? atual;
  const salvar = async () => { setOcupado(true); setErro(""); const ok = await ciclo.marcarVisivel(id, escolha); setOcupado(false); if (ok) onFechar(); else setErro("Não foi possível salvar. Tente de novo."); };
  return <Modal titulo="Gerenciar conhecimento" largura={440} onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={ocupado || escolha === atual} onClick={() => void salvar()}>Salvar</button></>}>
    <div className="cd-form">
      <p><strong>{p?.nome ?? "Personagem"}</strong></p>
      <label className="check"><input type="radio" name="conhecimento-ciclo" checked={!escolha} onChange={() => setValor(false)}/> Oculto dos jogadores</label>
      <label className="check"><input type="radio" name="conhecimento-ciclo" checked={escolha} onChange={() => setValor(true)}/> Visível aos jogadores</label>
      {erro && <p role="alert">{erro}</p>}
    </div>
  </Modal>;
}

/** Identidade pública que o servidor aplica a partir da lista liberada de um personagem que virou NPC (o mesmo cálculo da janela "Gerenciar conhecimento"). */
export const identidadeDaLista = (liberado: readonly string[]) => [...(liberado.includes("name") ? ["name"] : []), ...(liberado.includes("race") ? ["race"] : []), ...(liberado.includes("class") ? ["class"] : []),
  ...(["occupation", "birthplace", "residence", "description"] as const).filter(k => liberado.includes(k))];

/** Na edição da ficha de um personagem que virou NPC, o mestre mostra ou esconde cada campo com o olho (a janela "Gerenciar conhecimento" segue para níveis e visível/oculto). */
export function OlhosDoCiclo({ id, children }: { id: string; children: ReactNode }) {
  const ciclo = useCiclo(), { active } = useCampaigns();
  const ehNpc = active?.role === "mestre" && ciclo.situacaoDe(id) === "npc";
  const [dados, setDados] = useState<ConhecimentoDoCiclo | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (ehNpc) void ciclo.lerConhecimento(id).then(d => { if (vivo) setDados(d); });
    return () => { vivo = false; };
  }, [id, ehNpc]);
  if (!ehNpc || !dados) return <>{children}</>;
  const liberadas = dados.liberado.includes("occupation") && !dados.liberado.includes("class") ? [...dados.liberado, "class"] : dados.liberado;
  const trocar = async (k: string) => {
    if (ocupado) return;
    setOcupado(true);
    const novo = (liberadas.includes(k) ? liberadas.filter(x => x !== k) : [...liberadas, k]).sort();
    const ok = await ciclo.gravarConhecimento(id, { ...dados, liberado: novo });
    if (ok) { await ciclo.gravarIdentidade(id, identidadeDaLista(novo)); setDados({ ...dados, liberado: novo }); }
    setOcupado(false);
  };
  return <OlhosDoMestreContext.Provider value={{ liberadas, trocar: k => void trocar(k) }}>{children}</OlhosDoMestreContext.Provider>;
}
