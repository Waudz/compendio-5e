import { limparLeiturasDoJogo } from "./leituras";
import type { ChaveMoeda } from "./moedas/moedas";
// Fichas PRIVADAS dos personagens guiados no Supabase (tabela `character_sheets`) + identidade pública na linha `notes` do personagem.
// Exige a migração `supabase/migrations/0008_character_sheets_persistencia.sql` (registrada no remoto em 21/11/2026; consulta de metadados em 22/11): sem ela as funções não existem e a
// interface mostra a mensagem de "atualização do banco necessária" (ERRO_SCHEMA), sem perder o que foi digitado.
// A autorização real é a RLS + as funções SECURITY INVOKER do banco; nada aqui concede acesso. Só a chave pública (anon) é usada no navegador.
import { nomeDeExibicao } from "./rules/nome-exibicao";
import { criarCicloApi, type CicloApi } from "./cicloPersonagem";
import type { SupabaseClient } from "@supabase/supabase-js";
import { erroCampanha, type Res } from "./campaigns";
import type { CharacterDraft } from "./rules/character-domain";
import { CAMPOS_PUBLICOS, CAMPOS_VISIVEIS, ehVisivel, publicIdentityCard, type Visibilidade, type CampoPublico, type PublicIdentity, type PublicIdentityCard, type SheetPublicSource } from "./rules/public-identity";
import { ERRO_MAXIMO_DO_ALVO } from "./ficha/inventarioAcoes";
import { vitaisDoDraft, type AcaoVital, type EstadoVital } from "./vitais/vitais";
import type { LinhaVital } from "./vitais/loja";

/** O que o servidor confirma ao gravar: o id definitivo (do servidor), a nova revisão e a data. */
export type GravacaoFicha = { id: string; revision: number; updatedAt: string };
export type FichaServidor = { id: string; campaignId: string; ownerId: string; revision: number; draft: CharacterDraft; updatedAt: string; /** Ficha de um NPC do Compêndio (0022): não tem identidade pública própria. */ npc?: boolean };
export type ResumoFicha = { id: string; ownerId: string; nome: string; nivel: number | null; classId?: string; racaId?: string; alcunha?: string; /** Preferência de exibição do nome. */ exibicao?: string; retrato?: string; revision: number; updatedAt: string; /** Ficha de um NPC do Compêndio (0022): nunca é um aventureiro. */ npc?: boolean };
/** Identidade pública lida de `notes.meta.identidadePublica`: as escolhas (sem nenhum valor privado) e o cartão já resolvido. */
export type IdentidadeGravada = { identity: PublicIdentity; card: PublicIdentityCard; publicada: boolean };
export type EntradaIdentidade = { identity: PublicIdentity; source: SheetPublicSource };
/** Resultado de uma operação de inventário feita no servidor: a ficha de quem pediu, já atualizada. */
export type ResultadoItem = EstadoVital & { draft: CharacterDraft; updatedAt: string };
export type FiltroAssinatura = { characterId: string } | { campaignId: string };

export type FichasApi = {
  /** Fichas que o usuário pode LER (as próprias; todas as da campanha para o mestre). A RLS decide; nada aqui filtra por segurança. */
  /** Ciclo de vida (0021): renúncia, arquivo, NPC, transferência e exclusão. */
  ciclo?: CicloApi;
  listar: (campaignId: string) => Promise<Res<ResumoFicha[]>>;
  /** `null`: não existe ou sem permissão (indistinguíveis de propósito). `identidade` é null quando a linha pública não é legível (ex.: mestre). */
  carregar: (id: string) => Promise<Res<{ ficha: FichaServidor; identidade: IdentidadeGravada | null } | null>>;
  criar: (campaignId: string, draft: CharacterDraft, identidade: EntradaIdentidade) => Promise<Res<GravacaoFicha>>;
  /** Controle de revisão: se outra gravação ocorreu antes, devolve o erro ERRO_CONFLITO_REVISAO e NÃO sobrescreve. `identidade` só vale para o dono. */
  salvar: (id: string, revisaoEsperada: number, draft: CharacterDraft, identidade?: EntradaIdentidade) => Promise<Res<GravacaoFicha>>;
  /** Estado vital (PV, temporários, condições, morte) das fichas que o usuário pode ler. Exige a migração 0014. */
  lerVitais: (ids: string[]) => Promise<Res<LinhaVital[]>>;
  /** Uma operação sobre o estado vital. Repetir o mesmo `operacao` não aplica de novo. */
  alterarVitais: (id: string, acao: AcaoVital, operacao: string) => Promise<Res<EstadoVital>>;
  /** Usa uma unidade de um item (com a cura informada), de forma atômica. */
  usarConsumivel: (id: string, instancia: string, cura: number, maximo: number, operacao: string) => Promise<Res<ResultadoItem>>;
  /** Registra o PV máximo calculado, sem avançar a revisão (0031). */
  publicarPvMaximo?: (id: string, maximo: number) => Promise<unknown>;
  /** Usa um item de `id` para curar `alvo`, de forma atômica (0031). Devolve a ficha de quem usou. */
  usarConsumivelEm?: (id: string, instancia: string, cura: number, alvo: string, operacao: string) => Promise<Res<ResultadoItem>>;
  /** Identificação e sintonização de um exemplar (0027). */
  /** Cura pelas Mãos (0042): reserva do paladino e PV do alvo na mesma operação. */
  curarComMaos?: (id: string, alvo: string, pontos: number, modo: "curar" | "neutralizar", operacao: string) => Promise<Res<ResultadoItem>>;
  identificarItem?: (id: string, instancia: string, operacao: string) => Promise<Res<ResultadoItem>>;
  sintonizar?: (id: string, instancia: string, ativa: boolean, operacao: string) => Promise<Res<ResultadoItem>>;
  /** Move unidades para outro personagem guiado da mesma campanha, de forma atômica. Devolve a ficha de ORIGEM. */
  transferirItem: (origem: string, destino: string, instancia: string, quantidade: number, operacao: string) => Promise<Res<ResultadoItem>>;
  /** Migração 0048: sem ela a janela de moedas continua desativada. */
  moedasTransferiveis?: () => Promise<boolean>;
  transferirMoedas?: (origem: string, destino: string, moeda: ChaveMoeda, quantidade: number, operacao: string) => Promise<Res<ResultadoItem>>;
  /** Tempo real: chama `aoMudar` quando uma ficha legível muda. Devolve a função que cancela. */
  assinar: (filtro: FiltroAssinatura, aoMudar: () => void) => () => void;
};
export const ERRO_ATUALIZAR_BANCO_VITAIS = "O banco precisa da atualização 0014 para sincronizar o estado do personagem.";

export const ERRO_CONFLITO_REVISAO = "Outra alteração desta ficha foi salva antes da sua (o mestre ou outro dispositivo). Nada foi sobrescrito.";
export const ehConflitoDeRevisao = (r: Res<unknown>) => !r.ok && r.error === ERRO_CONFLITO_REVISAO;
export const ERRO_SEM_FICHA = "Personagem não encontrado ou sem permissão para alterá-lo.";
export const MAX_META_IDENTIDADE = 12000;   // a coluna notes.meta aceita 16 KiB; sobra margem

/** Formato aceito pelo banco (migração 0008, `private.identidade_meta_valida`). É o ÚNICO ponto que conhece essas chaves:
 *  a alcunha usa `card.title` (resolvida) e `settings.surname` (escolha). Imagem e título digitado não existem no modelo e vão vazios. */
type CampoBanco = { mode: "real" | "custom" | "hidden"; customValue?: string };
export type ConfiguracaoBanco = { imageUrl: string | null; title: string; name: CampoBanco; surname: CampoBanco; race: CampoBanco; characterClass: CampoBanco; level: CampoBanco; description: string; visibility?: Visibilidade };
export type CartaoBanco = { imageUrl: string | null; title: string; name: string | null; surname: string | null; race: string | null; characterClass: string | null; level: string | null; description: string; occupation?: string; birthplace?: string; residence?: string; /** Derivado da ficha pelo servidor (0030); o cliente nunca envia. */ display?: "alias" | "both" };
const paraCampoBanco = (c: CampoPublico): CampoBanco => (c.mode === "custom" ? { mode: "custom", customValue: c.value ?? "" } : { mode: c.mode === "sheet" ? "real" : "hidden" });
const doCampoBanco = (c: unknown): CampoPublico | null => {
  const x = c as Partial<CampoBanco> | null | undefined;
  if (!x || (x.mode !== "real" && x.mode !== "custom" && x.mode !== "hidden")) return null;
  return x.mode === "custom" ? { mode: "custom", value: typeof x.customValue === "string" ? x.customValue : "" } : { mode: x.mode === "real" ? "sheet" : "hidden" };
};

/** Retrato aceito: endereço https sem espaços, ou arquivo enviado (`storage:<campanha>/<arquivo>`), como no banco. */
export const retratoValido = (u: unknown): u is string => typeof u === "string" && u.length <= 2000 && /^(https:\/\/\S+|storage:[\w-]{1,64}\/[\w-]{1,64}(#enq=\d+(\.\d+)?,\d+(\.\d+)?,\d+(\.\d+)?)?)$/.test(u);

/** Mesmas regras do servidor: ele recusa o que passar daqui, mas o jogador recebe a mensagem certa antes de enviar. */
export function validarIdentidade(identity: PublicIdentity, card: PublicIdentityCard) {
  const texto = (v: string | null | undefined, max: number, nome: string) => { if (typeof v === "string" && v.length > max) throw new Error(`${nome} passa de ${max} caracteres.`); };
  texto(card.name, 120, "O nome público"); texto(card.alias, 120, "A alcunha pública");
  texto(card.race, 120, "A raça pública"); texto(card.characterClass, 120, "A classe pública"); texto(card.description, 4000, "A descrição pública");
  for (const chave of CAMPOS_PUBLICOS) texto(identity[chave].value, 120, "O valor personalizado");
  if (card.imageUrl !== null && !retratoValido(card.imageUrl)) throw new Error("O retrato deve ser uma imagem enviada ou um endereço https:// sem espaços (até 2000 caracteres).");
}

/** Título e meta da linha PÚBLICA do personagem. Parte SÓ da identidade e dos campos de origem: nunca recebe a ficha. */
export function projetarIdentidade(e: Pick<EntradaIdentidade, "identity" | "source">): { titulo: string; meta: { identidadePublica: { settings: ConfiguracaoBanco; card: CartaoBanco } } } {
  const card = publicIdentityCard(e.identity, e.source);
  validarIdentidade(e.identity, card);
  const settings: ConfiguracaoBanco = { imageUrl: null, title: "", name: paraCampoBanco(e.identity.name), surname: paraCampoBanco(e.identity.alias), race: paraCampoBanco(e.identity.race), characterClass: paraCampoBanco(e.identity.characterClass), level: paraCampoBanco(e.identity.level), description: card.description };
  // só vai ao banco o que difere do padrão: sem escolha nova, o formato continua o de antes
  const escolhas = CAMPOS_VISIVEIS.filter(k => ehVisivel(e.identity, k) !== (k === "description"));
  if (escolhas.length) settings.visibility = Object.fromEntries(escolhas.map(k => [k, ehVisivel(e.identity, k)]));
  // exibição "só a alcunha": o nome não é mostrado, então também não vai no pacote público (mesma regra do servidor)
  const nomeNoPacote = e.source.display === "alias" && card.alias ? null : card.name;
  const gravado: CartaoBanco = { imageUrl: card.imageUrl, title: card.alias ?? "", name: nomeNoPacote, surname: null, race: card.race, characterClass: card.characterClass, level: card.level, description: card.description,
    ...(card.occupation ? { occupation: card.occupation } : {}), ...(card.birthplace ? { birthplace: card.birthplace } : {}), ...(card.residence ? { residence: card.residence } : {}) };
  const meta = { identidadePublica: { settings, card: gravado } };
  if (JSON.stringify(meta).length > MAX_META_IDENTIDADE) throw new Error("A identidade pública está grande demais. Reduza a descrição.");
  // o nome nunca é trocado pela alcunha sem que o dono tenha escolhido
  return { titulo: ((gravado.name ? nomeDeExibicao(gravado.name, card.alias, e.source.display) : gravado.title) || "Personagem").slice(0, 120), meta };   // a mesma derivação do servidor
}

export const ehGuiado = (meta: Record<string, unknown> | undefined) => !!meta && meta.guiado === true;
/** Cartão público de uma linha `notes` de personagem guiado (ou null se o formato for inesperado: nunca inventa dados). */
export function cartaoPublico(meta: Record<string, unknown> | undefined): PublicIdentityCard | null {
  const c = (meta as { identidadePublica?: { card?: unknown } } | undefined)?.identidadePublica?.card as Partial<CartaoBanco> | undefined;
  if (!c || typeof c !== "object" || typeof c.title !== "string" || typeof c.description !== "string") return null;
  const t = (v: unknown) => (typeof v === "string" && v ? v : null);
  return { name: t(c.name), alias: t(c.title), race: t(c.race), characterClass: t(c.characterClass), level: t(c.level), ...(c.display === "alias" || c.display === "both" ? { display: c.display } : {}), description: c.description,
    ...(t(c.occupation) ? { occupation: c.occupation } : {}), ...(t(c.birthplace) ? { birthplace: c.birthplace } : {}), ...(t(c.residence) ? { residence: c.residence } : {}), imageUrl: retratoValido(c.imageUrl) ? c.imageUrl : null };
}
export function identidadeDe(meta: Record<string, unknown> | undefined, publicada: boolean): IdentidadeGravada | null {
  const g = (meta as { identidadePublica?: { settings?: Partial<ConfiguracaoBanco> } } | undefined)?.identidadePublica?.settings;
  const card = cartaoPublico(meta);
  if (!g || !card) return null;
  const name = doCampoBanco(g.name), alias = doCampoBanco(g.surname), race = doCampoBanco(g.race), characterClass = doCampoBanco(g.characterClass);
  if (!name || !alias || !race || !characterClass) return null;
  return { identity: { name, alias, race, characterClass, level: doCampoBanco(g.level) ?? { mode: "sheet" }, description: typeof g.description === "string" ? g.description : "", ...(g.visibility && typeof g.visibility === "object" ? { visivel: g.visibility } : {}) }, card, publicada };
}

type FichaRow = { character_id: string; campaign_id: string; owner_id: string; revision: number; draft: CharacterDraft; updated_at: string };
const fromRow = (r: FichaRow): FichaServidor => ({ id: r.character_id, campaignId: r.campaign_id, ownerId: r.owner_id, revision: r.revision, draft: r.draft, updatedAt: r.updated_at });
const msg = (e: unknown) => {
  const m = ((e as { message?: string } | null)?.message ?? "").toLowerCase();
  if (m.includes("conflito_de_revisao")) return ERRO_CONFLITO_REVISAO;
  if (m.includes("ficha_nao_encontrada") || m.includes("nota_nao_encontrada")) return ERRO_SEM_FICHA;
  if (m.includes("aplicativo_desatualizado")) return "Esta página está desatualizada. Recarregue para continuar; nada foi sobrescrito.";
  if (m.includes("identidade_so_do_dono")) return "Só o dono do personagem altera a identidade pública.";
  if (m.includes("character_sheets_draft") || (m.includes("check constraint") && m.includes("character_sheets"))) return "A ficha é grande demais ou inválida para ser salva.";   // nome da restrição pode diferir do remoto
  if (m.includes("identidade_invalida") || m.includes("notes_guiado_meta_check")) return "A identidade pública contém dados não permitidos (confira a imagem https:// e o tamanho dos textos).";
  if (m.includes("personagem_guiado_nao_exclui")) return "Personagens salvos na campanha não podem ser excluídos por aqui.";
  if (m.includes("personagem_guiado_imutavel") || m.includes("campos_imutaveis")) return "Esta alteração não é permitida em um personagem salvo.";
  if (m.includes("usar_consumivel_em")) return "Curar outro personagem ainda não está disponível.";
  if (m.includes("curar_com_maos")) return ERRO_SEM_CURA_NO_SERVIDOR;
  if (m.includes("reserva_insuficiente")) return "A reserva de Cura pelas Mãos não tem pontos suficientes. Nada foi alterado.";
  if (m.includes("personagem_morto")) return "Este personagem está morto: um consumível não o traz de volta. Nada foi alterado.";
  if (m.includes("maximo_desconhecido")) return ERRO_MAXIMO_DO_ALVO;
  if (m.includes("alvo_invalido")) return "Este personagem não pode receber a cura. Nada foi alterado.";
  if (m.includes("limite_sintonia")) return "Limite de 3 itens sintonizados. Encerre uma sintonização antes.";
  if (m.includes("sintonia_repetida")) return "Não é possível sintonizar duas cópias do mesmo item.";
  if (m.includes("item_sem_sintonia")) return "Este item não exige sintonização.";
  if (m.includes("item_nao_identificado")) return "Identifique o item antes de sintonizar.";
  if (m.includes("item_ja_identificado")) return "Este item já foi identificado.";
  if (/codex_(identify_instance|attune)/.test(m)) return "Identificação e sintonização aguardam a atualização 0027 do banco.";
  if (m.includes("item_nao_autorizado")) return "Este item só pode ser entregue pelo mestre.";
  if (m.includes("concessao_so_do_mestre")) return "Só o mestre concede talentos, magias e habilidades.";
  if (m.includes("item_inexistente")) return "Este item não está mais no inventário. Nada foi alterado.";
  if (m.includes("quantidade_invalida")) return "Quantidade indisponível. Nada foi alterado.";
  if (m.includes("destino_invalido")) return "O destinatário não é um personagem desta campanha. Nada foi alterado.";
  if (m.includes("destino_cheio")) return "O destinatário não tem espaço para as concessões deste item. Nada foi alterado.";
  if (m.includes("operacao_invalida")) return "Operação inválida. Nada foi alterado.";
  if (m.includes("vitals_version") || /(alterar_vitais|usar_consumivel|transferir_item)/.test(m)) return ERRO_ATUALIZAR_BANCO_VITAIS;
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("load failed")) return "Sem conexão com o servidor.";
  return erroCampanha(e);
};
export const ERRO_SEM_CURA_NO_SERVIDOR = "Curar outro personagem com Cura pelas Mãos ainda não está disponível. Nada foi alterado.";
const run = async <T,>(fn: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<Res<T>> => {
  try { const { data, error } = await fn(); return error || data === null ? { ok: false, error: msg(error) } : { ok: true, data }; } catch (e) { return { ok: false, error: msg(e) }; }
};

type VitalRow = { character_id: string; revision: number; vitals_version: number | string; draft: CharacterDraft };
const linhaVital = (r: VitalRow): LinhaVital => ({ id: r.character_id, revision: r.revision, versao: Number(r.vitals_version), ...vitaisDoDraft(r.draft), draft: r.draft });
type RespostaVital = { id: string; revision: number; versao: number | string; pv: number; temp: number; condicoes: string[]; morte: { sucessos: number; falhas: number }; draft?: CharacterDraft; updatedAt?: string };
const estadoVital = (x: RespostaVital): EstadoVital => ({ id: x.id, revision: x.revision, versao: Number(x.versao), pv: x.pv, temp: x.temp, condicoes: x.condicoes.filter(c => typeof c === "string"), morte: x.morte });
const resultadoItem = (x: RespostaVital): ResultadoItem => ({ ...estadoVital(x), draft: x.draft!, updatedAt: x.updatedAt! });
let canais = 0;

/** Sinal de transporte: este aplicativo grava a ficha sabendo que o estado vital muda só por operações (0014). O banco o remove antes
 *  de guardar. Sem ele, uma gravação que mudaria PV, temporários, condições ou morte é recusada (aplicativo antigo). */
const comProtocolo = (draft: CharacterDraft) => ({ ...draft, _protocolo: 2 });

export function createFichasApi(client: SupabaseClient): FichasApi {
  // a apresentação é sempre da campanha; o banco (0013) recalcula o cartão a partir da ficha e destas escolhas
  const params = (e: EntradaIdentidade) => { const p = projetarIdentidade(e); return { p_title: p.titulo, p_meta: p.meta, p_publish: true }; };
  const funcao = <T,>(nome: string, args: Record<string, unknown>, ler: (x: RespostaVital) => T) => run<T>(async () => {
    const r = await client.rpc(nome, args);
    if (r.error) return { data: null, error: (r.error as { code?: string }).code === "PGRST202" ? { message: nome } : r.error };
    return r.data ? { data: ler(r.data as RespostaVital), error: null } : { data: null, error: { message: "ficha_nao_encontrada" } };
  });
  const vistas = new Map<string, VitalRow>();
  type Versoes = { revision: number; vitals_version?: number; updated_at: string };
  const abertas = new Map<string, FichaRow & Versoes>();
  return {
    ciclo: criarCicloApi(client),
    lerVitais: ids => run<LinhaVital[]>(async () => {
      // primeiro só as versões; o rascunho completo (grande) vem apenas das fichas que mudaram
      const v = await client.from("character_sheets").select("character_id, revision, vitals_version").in("character_id", ids);
      if (v.error) return { data: null, error: v.error };
      const versoes = v.data as unknown as Pick<VitalRow, "character_id" | "revision" | "vitals_version">[];
      const mudaram = versoes.filter(x => { const g = vistas.get(x.character_id); return !g || g.revision !== x.revision; }).map(x => x.character_id);
      // mesma revisão e outra versão vital = só PV, temporários, condições/morte ou PV máximo mudaram (0014/0031): vêm só esses campos
      const soVitais: string[] = versoes.filter(x => { const g = vistas.get(x.character_id); return g && g.revision === x.revision && g.vitals_version !== x.vitals_version; }).map(x => x.character_id);
      if (soVitais.length) {
        const r = await client.from("character_sheets").select("character_id, revision, vitals_version, pv:draft->currentHp, temp:draft->temporaryHp, max:draft->pvMaximo, play:draft->play").in("character_id", soVitais);
        if (r.error) return { data: null, error: r.error };
        for (const x of r.data as unknown as { character_id: string; revision: number; vitals_version: number; pv: unknown; temp: unknown; max: unknown; play: unknown }[]) {
          const g = vistas.get(x.character_id);
          if (!g || g.revision !== x.revision) { mudaram.push(x.character_id); continue; }   // a ficha mudou de novo no meio: vem inteira
          const draft: Record<string, unknown> = { ...(g.draft as unknown as Record<string, unknown>) };
          for (const [chave, valor] of [["currentHp", x.pv], ["temporaryHp", x.temp], ["pvMaximo", x.max], ["play", x.play]] as const) if (valor === null || valor === undefined) delete draft[chave]; else draft[chave] = valor;
          vistas.set(x.character_id, { ...g, vitals_version: x.vitals_version, draft: draft as unknown as CharacterDraft });
        }
      }
      if (mudaram.length) {
        const r = await client.from("character_sheets").select("character_id, revision, vitals_version, draft").in("character_id", mudaram);
        if (r.error) return { data: null, error: r.error };
        for (const linha of r.data as unknown as VitalRow[]) vistas.set(linha.character_id, linha);
      }
      return { data: versoes.flatMap(x => { const g = vistas.get(x.character_id); return g ? [linhaVital(g)] : []; }), error: null };
    }),
    alterarVitais: (id, acao, operacao) => funcao("alterar_vitais", { p_character_id: id, p_acao: acao, p_operacao: operacao }, estadoVital),
    usarConsumivel: (id, instancia, cura, maximo, operacao) => funcao("usar_consumivel", { p_character_id: id, p_instancia: instancia, p_cura: cura, p_maximo: maximo, p_operacao: operacao }, resultadoItem),
    publicarPvMaximo: async (id, maximo) => client.rpc("publicar_pv_maximo", { p_character_id: id, p_maximo: maximo }),
    usarConsumivelEm: (id, instancia, cura, alvo, operacao) => funcao("usar_consumivel_em", { p_character_id: id, p_instancia: instancia, p_cura: cura, p_alvo: alvo, p_operacao: operacao }, resultadoItem),
    curarComMaos: (id, alvo, pontos, modo, operacao) => funcao("curar_com_maos", { p_character_id: id, p_alvo: alvo, p_pontos: pontos, p_modo: modo, p_operacao: operacao }, resultadoItem),
    identificarItem: (id, instancia, operacao) => funcao("codex_identify_instance", { p_character_id: id, p_instancia: instancia, p_operacao: operacao }, resultadoItem),
    sintonizar: (id, instancia, ativa, operacao) => funcao("codex_attune", { p_character_id: id, p_instancia: instancia, p_ativa: ativa, p_operacao: operacao }, resultadoItem),
    transferirItem: (origem, destino, instancia, quantidade, operacao) => funcao("transferir_item", { p_origem: origem, p_destino: destino, p_instancia: instancia, p_quantidade: quantidade, p_operacao: operacao }, resultadoItem),
    moedasTransferiveis: async () => (await client.rpc("codex_coin_transfer_capability")).data === true,
    transferirMoedas: (origem, destino, moeda, quantidade, operacao) => funcao("codex_coin_transfer", { p_origem: origem, p_destino: destino, p_moeda: moeda, p_quantidade: quantidade, p_operacao: operacao }, resultadoItem),
    assinar: (filtro, aoMudar) => {
      try {
        const regra = "characterId" in filtro ? `character_id=eq.${filtro.characterId}` : `campaign_id=eq.${filtro.campaignId}`;
        const canal = client.channel(`fichas-${++canais}-${regra}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "character_sheets", filter: regra }, () => { limparLeiturasDoJogo(); aoMudar(); }).subscribe();
        return () => { void client.removeChannel(canal); };
      } catch { return () => {}; }   // sem Realtime: a releitura periódica cobre
    },
    listar: campaignId => run<ResumoFicha[]>(async () => {
      const r = await client.from("character_sheets").select("character_id, owner_id, revision, updated_at, nome:draft->>name, nivel:draft->>level, classe:draft->>classId, raca:draft->>raceId, alcunha:draft->>nickname, exibicao:draft->>nameDisplay, retrato:draft->>portrait, nota:notes!character_sheets_nota_campanha_fk(kind)").eq("campaign_id", campaignId).order("updated_at", { ascending: false });
      if (r.error) return { data: null, error: r.error };
      return { data: (r.data as unknown as { character_id: string; owner_id: string; revision: number; updated_at: string; nome: string | null; nivel: string | null; classe?: string | null; raca?: string | null; alcunha?: string | null; exibicao?: string | null; retrato?: string | null; nota?: { kind: string } | null }[])
        .map(x => ({ ...(x.nota?.kind === "npc" ? { npc: true } : {}), id: x.character_id, ownerId: x.owner_id, nome: (x.nome ?? "").trim() || "Sem nome", nivel: x.nivel !== null && Number.isInteger(Number(x.nivel)) ? Number(x.nivel) : null, ...(x.classe ? { classId: x.classe } : {}), ...(x.raca ? { racaId: x.raca } : {}), ...(x.alcunha?.trim() ? { alcunha: x.alcunha.trim() } : {}), ...(x.exibicao ? { exibicao: x.exibicao } : {}), ...(retratoValido(x.retrato) ? { retrato: x.retrato! } : {}), revision: x.revision, updatedAt: x.updated_at })), error: null };
    }),
    carregar: async id => {
      try {
        // primeiro só as versões: a ficha completa (grande) só vem quando mudou
        let guardada = abertas.get(id);
        if (guardada) {
          const v = await client.from("character_sheets").select("revision, vitals_version, updated_at").eq("character_id", id).maybeSingle();
          if (v.error) return { ok: false, error: msg(v.error) };
          const x = v.data as Versoes | null;
          if (!x || x.revision !== guardada.revision || x.vitals_version !== guardada.vitals_version || x.updated_at !== guardada.updated_at) guardada = undefined;
        }
        const s = guardada ? { data: guardada, error: null } : await client.from("character_sheets").select("character_id, campaign_id, owner_id, revision, vitals_version, draft, updated_at").eq("character_id", id).maybeSingle();
        if (s.error) return { ok: false, error: msg(s.error) };
        if (s.data) abertas.set(id, s.data as unknown as FichaRow & Versoes); else abertas.delete(id);
        if (!s.data) return { ok: true, data: null };
        const n = await client.from("notes").select("meta, visibility, kind").eq("id", id).maybeSingle();   // o mestre não lê a nota privada: identidade null
        const identidade = !n.error && n.data ? identidadeDe((n.data as { meta: Record<string, unknown> }).meta, (n.data as { visibility: string }).visibility === "campaign") : null;
        const npc = !n.error && (n.data as { kind?: string } | null)?.kind === "npc";
        return { ok: true, data: { ficha: { ...fromRow(s.data as FichaRow), ...(npc ? { npc: true } : {}) }, identidade } };
      } catch (e) { return { ok: false, error: msg(e) }; }
    },
    criar: async (campaignId, draft, identidade) => { let p: ReturnType<typeof params>; try { p = params(identidade); } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "Identidade pública inválida." }; }
      return run<GravacaoFicha>(async () => {
      const r = await client.rpc("create_guided_character", { p_campaign_id: campaignId, p_draft: comProtocolo(draft), ...p });
      if (r.error) return { data: null, error: r.error };
      const x = (r.data as { character_id: string; revision: number; updated_at: string }[] | null)?.[0];
      return x ? { data: { id: x.character_id, revision: x.revision, updatedAt: x.updated_at }, error: null } : { data: null, error: { message: "ficha_nao_encontrada" } };
    }); },
    salvar: async (id, esperada, draft, identidade) => { let p: ReturnType<typeof params> | object = {}; try { if (identidade) p = params(identidade); } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "Identidade pública inválida." }; }
      return run<GravacaoFicha>(async () => {
      const r = await client.rpc("save_guided_character", { p_id: id, p_expected_revision: esperada, p_draft: comProtocolo(draft), ...p });
      if (r.error) return { data: null, error: r.error };
      const x = (r.data as { revision: number; updated_at: string }[] | null)?.[0];
      return x ? { data: { id, revision: x.revision, updatedAt: x.updated_at }, error: null } : { data: null, error: { message: "ficha_nao_encontrada" } };
    }); },
  };
}
