import { limparImagens, limparLeituras } from "../leituras";
import { moverImagensAntigas, paraArquivo, servicosParaArquivo } from "../imagem/imagensNoStorage";
import type { InventarioDeNpc, ItemDeNpc } from "../npc/InventarioNpc";
import { nivelAntigo } from './niveis';
import { lembrarCategorias } from './secaoDaConsulta';
import type { Deposito, } from "../npc/Comercio";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {apiDePrevia} from "./apiDePrevia";
import {marcarLote} from "./notificacoesLote";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useAuth } from "../AuthContext";
import {  useCampaigns } from "../CampaignsContext";
import {useModoJogador} from "../modoJogador";
import type { LinhaDefinicao, } from "./definicoes";
import type { EstadoVitalidade, LinhaVida, } from "../npc/estado";
import type { Conhecimento, LugarDoPersonagem, Previa, OrigemDoMovimento, Movimentacao, ComercioPorOfertas, OrigemComercial, CodexLink, NotificationFeed, ObjetoDeDescoberta, Documento, VinculoDeDiario, ImagemDaGaleria, ImagemDeItem, CodexApi, GrupoDeNpcs } from "./conhecimentoTipos";
export type { PedidoDeDistribuicao, LoteDeTransferencia, CodexCategoria, Conhecimento, EdicaoConhecimento, Divulgacao, NovoVinculo, LugarDoPersonagem, Previa, CodexAviso, OrigemDoMovimento, Movimentacao, FiltroDeMovimentacoes, AparenciaDaLinha, ComercioPorOfertas, OfertaDoInventario, OrigemComercial, EdicaoDeOferta, ApiComercial, CodexLink, NotificationFeed, EdicaoVinculos, Mascara, ExtraDeDescoberta, ObjetoDeDescoberta, Documento, VinculoDeDiario, ImagemDaGaleria, ImagemDeItem, CodexApi, VisibilidadeDoGrupo, GrupoDeNpcs } from "./conhecimentoTipos";
export const ERRO_CODEX =
  "Não foi possível acessar o conhecimento da campanha. Verifique a conexão e a configuração da migração do Compêndio.";
function conferir<T>(r: { data: T | null; error: unknown }): T {
  const message = (r.error as { message?: string } | null)?.message ?? "";
  if (message.includes("conflito_de_versao"))
    throw Error(
      "Outra sessão alterou este registro. Recarregue antes de salvar.",
    );
  if (r.error || r.data === null) throw Error(ERRO_CODEX);
  return r.data;
}
function semErro(r: { error: unknown }): void {
  const message = (r.error as { message?: string } | null)?.message ?? "";
  if (message.includes("conflito_de_versao"))
    throw Error("Outra sessão alterou este registro. Recarregue antes de salvar.");
  if (message.includes("npc_invalido")) throw Error("Este personagem ainda não aceita vínculo: falta aplicar a atualização 0084 do banco.");
  if (r.error) throw Error(ERRO_CODEX);
}
export const VERSAO_BANCO_CODEX = 20;
const RECUSAS: [string, string][] = [
  ["hierarquia_circular", "Esses locais ficariam um dentro do outro. Escolha outro local superior."],
  ["hierarquia_incompativel", "Esse local superior é menor do que o local contido."],
  ["local_ja_tem_superior", "Este local já tem um local superior. Remova o vínculo atual antes de trocar."],
  ["local_incompativel", "Estabelecimentos não servem como naturalidade."],
  ["local_indisponivel", "Este local não está disponível para você."],
  ["cargo_invalido", "O cargo deve ter até 80 caracteres."],
];
const RECUSAS_0027: [string, string][] = [
  ["objeto_ja_registrado", "Este exemplar já pertence a outra Descoberta. Abra a existente."],
  ["objeto_ja_associado", "Esta Descoberta já tem um objeto."],
  ["objeto_inexistente", "Esta Descoberta ainda não tem um objeto de inventário."],
  ["destino_invalido", "O destinatário não é um personagem ou NPC desta campanha. Nada foi alterado."],
  ["npc_indisponivel", "O destinatário não é um personagem ou NPC desta campanha. Nada foi alterado."],
  ["item_inexistente", "Este item não está mais no inventário. Nada foi alterado."],
];
const RECUSAS_LOOT: [string, string][] = [
  ["objeto_com_outro_dono", "Este objeto já está com outro personagem ou NPC. Nada foi movido; transfira pela própria Descoberta se for o caso."],
  ["quantidade_insuficiente", "Não há mais essa quantidade neste loot. Nada foi movido."],
  ["loot_ja_distribuido", "Este loot já foi distribuído. Nada mudou."],
  ["loot_indisponivel", "Esta linha de loot não está salva no encontro. Aguarde o salvamento e tente de novo."],
  ["conflito_de_encontro", "Os encontros mudaram em outra sessão. Nada foi movido; recarregue e tente de novo."],
  ["encontro_indisponivel", "Este encontro não está salvo na campanha. Nada foi movido."],
];
const gravacao0027 = (r: { error: unknown }) => {
  const m = (r.error as { message?: string } | null)?.message ?? "";
  const recusa = RECUSAS_0027.find(([c]) => m.includes(c))?.[1] ?? recusaDoBanco(r.error);
  if (recusa) throw Error(recusa);
  semErro(r);
};
const RECUSAS_DE_COMERCIO: Record<string, string> = {
  moeda_desabilitada: "Esta moeda está desabilitada na campanha. O saldo antigo foi preservado; escolha uma denominação habilitada.",
  troco_indisponivel: "Não é possível dar troco exato nas moedas habilitadas. Ajuste o pagamento.",
  moedas_insuficientes: "Quem recebe não tem moedas suficientes. Nada foi alterado.",
  quantidade_insuficiente: "Não há essa quantidade. Nada foi alterado.",
  conflito_de_versao: "Outra sessão alterou este comércio ou recipiente. Confira e repita.",
  comercio_desatualizado: "O comércio mudou em outra sessão. Feche e abra novamente para atualizar.",
  saldo_comercial_invalido: "Escolha um inventário financeiro elegível, diferente do comprador.",
  exemplar_indisponivel: "O exemplar deixou de estar disponível neste inventário.",
  vinculos_invalidos: "Revise os NPCs e locais vinculados ao comércio.",
  servicos_invalidos: "Verifique os dados e preços dos serviços.",
  servico_indisponivel: "Este serviço foi removido. Reabra o comércio.",
  ilimitado_exige_venda: "Mercadoria ilimitada exige uma venda com preço maior que zero. Para transferir ou coletar, torne o estoque limitado primeiro.",
  ilimitado_somente_mundano: "Somente mercadorias mundanas sem propriedades especiais podem ter estoque ilimitado.",
  somente_comercio: "Serviços e estoque ilimitado são exclusivos de recipientes comerciais.",
  deposito_com_conteudo: "Esvazie antes de excluir.",
  deposito_indisponivel: "Este comércio ou recipiente não existe mais.",
  npc_indisponivel: "O NPC escolhido não está disponível.",
  local_indisponivel: "O local escolhido não está disponível.",
  conflito_de_encontro: "Os encontros mudaram em outra sessão. Nada foi retirado; recarregue e colete de novo.",
};
const SEM_ITEM_PROPRIO = "Itens personalizados ainda não podem passar por depósitos, comércio ou tesouros: falta uma atualização do banco. Nada foi alterado.";
function conferirComercio(r: { error: unknown }): void {
  const m = (r.error as { message?: string } | null)?.message;
  if (r.error) throw Error(Object.entries(RECUSAS_DE_COMERCIO).find(([k]) => m?.includes(k))?.[1] ?? "Não foi possível gravar. Nada foi alterado.");
}
const RECUSAS_DO_GRUPO: Record<string, string> = {
  quantidade_insuficiente: "Não há mais essa quantidade. O inventário foi atualizado.",
  moedas_insuficientes: "Não há moedas suficientes. Nada foi alterado.",
  personagem_indisponivel: "Você só pode mover itens dos seus próprios personagens.",
  destino_cheio: "O destino não comporta tantas moedas. Nada foi alterado.",
  sem_permissao: "Você não participa desta campanha.",
};
function conferirGrupo(r: { error: unknown }): void {
  const m = (r.error as { message?: string } | null)?.message;
  if (r.error) throw Error(Object.entries(RECUSAS_DO_GRUPO).find(([k]) => m?.includes(k))?.[1] ?? conferirComercioMensagem(m));
}
const conferirComercioMensagem = (m?: string) => Object.entries(RECUSAS_DE_COMERCIO).find(([k]) => m?.includes(k))?.[1] ?? "Não foi possível gravar. Nada foi alterado.";
const recusaDoInventario = (error: unknown) => {
  const m = (error as { message?: string } | null)?.message ?? "";
  if (m.includes("quantidade_insuficiente")) return "O NPC não tem mais essa quantidade. A lista foi atualizada.";
  if (m.includes("destino_invalido")) return "Este personagem não tem ficha para receber o item. Nada foi retirado.";
  if (m.includes("conflito_de_encontro")) return "Os encontros mudaram em outra sessão. Nada foi retirado; recarregue e colete de novo.";
  if (m.includes("encontro_indisponivel")) return "Este encontro não está salvo na campanha. Nada foi retirado.";
  return undefined;
};
export const recusaDoBanco = (error: unknown) => { const m = (error as { message?: string } | null)?.message ?? ""; return RECUSAS.find(([c]) => m.includes(c))?.[1]; };
const linhaDeVida = (x: { note_id: string; estado: EstadoVitalidade; pv: number | null; temp: number; condicoes: string[]; version: number }): LinhaVida =>
  ({ noteId: x.note_id, estado: x.estado, pv: x.pv, temp: x.temp, condicoes: x.condicoes, version: x.version });
import { caminhoDaMiniatura, reduzirParaEnvio } from "../imagem/reduzir";
import { aoRetomar } from "../ui/aoRetomar";
export function validarImagemConhecimento(file: File): void {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    !file.size ||
    file.size > 5242880
  )
    throw Error("Use JPEG, PNG ou WebP de até 5 MiB.");
}
export function createCodexApi(client: SupabaseClient): CodexApi {
  // Sem a 0052 o servidor descarta os dados próprios do item (categoria, peso, valor, imagem): a movimentação é recusada antes.
  const temItemProprio = async () => { const r = await client.rpc("codex_custom_item_capability"); return !r.error && r.data === true; };
  const protegerProprios = async (cid: string, origem: string, ids: string[]) => {
    if (!ids.length || await temItemProprio()) return;
    const r = await client.rpc("codex_holder", { p_campaign: cid, p_id: origem });
    conferirComercio(r);
    if ((r.data as { items?: { id: string; proprio?: unknown }[] } | null)?.items?.some(i => ids.includes(i.id) && i.proprio)) throw Error(SEM_ITEM_PROPRIO);
  };
  // aviso entre aparelhos, sem dados: quem recebe só relê o que o próprio servidor lhe permite
  let semCarimbo = false;   // banco sem a 0072: não pergunta de novo a cada minuto
  const canais = new Map<string, ReturnType<SupabaseClient["channel"]>>(), tema = (cid: string) => `conhecimento:${cid}`;
  const avisar = (cid: string) => { try { void (canais.get(cid) ?? client.channel(tema(cid))).send({ type: "broadcast", event: "mudou", payload: {} }); } catch { /* sem tempo real: vale a releitura periódica */ } };
  /** Grava uma imagem da campanha e avisa os outros aparelhos para baixarem de novo (eles guardam as imagens). */
  const comImagem = async <T,>(cid: string, gravar: () => Promise<T>) => { const r = await gravar(); try { void (canais.get(cid) ?? client.channel(tema(cid))).send({ type: "broadcast", event: "mudou", payload: { imagens: true } }); } catch { /* valem as validades */ } return r; };
  const exigirBanco = async () => {
    const capability = conferir(await client.rpc("codex_capabilities"));
    if (typeof capability !== "number" || capability < VERSAO_BANCO_CODEX)
      throw Error(`Atualização do banco necessária: migração 00${VERSAO_BANCO_CODEX}. Nada foi gravado.`);
  };
  // sem a 0022 a tabela do estado vital não existe: nada é consultado
  let versao: Promise<number> | null = null;
  const capacidade = () => (versao ??= Promise.resolve(client.rpc("codex_capabilities")).then(r => (typeof r.data === "number" ? r.data : 0), () => { versao = null; return 0; }));
  return {
    edicaoAtomica: async () => { const r=await client.rpc("codex_edit_capability"); return !r.error && r.data===true; },
    salvarEdicao: async (cid,id,version,data,links) => {
      if (!(await client.rpc("codex_edit_capability")).data) throw Error('Os vínculos aguardam a atualização 0023. Nada foi gravado.');
      const r = await client.rpc('codex_save_edit', {p_campaign:cid,p_entry:id,p_version:version,p_data:data,p_links:links});
      const recusa = recusaDoBanco(r.error); if (recusa) throw Error(recusa + ' Nada foi gravado.');
      return conferir(r) as string;
    },
    definitions: async (cid) => conferir(await client.rpc("codex_definitions_for", { p_campaign: cid })) as LinhaDefinicao[],
    grantItem: async (cid, character, definition, quantity, mask, operation) =>
      semErro(await client.rpc("codex_grant_item", { p_campaign: cid, p_character: character, p_definition_id: definition, p_quantity: quantity, p_mask: mask, p_operation: operation })),
    distribuicaoDoCatalogo: async () => { const r = await client.rpc("codex_grant_batch_capability"); return !r.error && r.data === true; },
    entregaANpc: async () => { const r = await client.rpc("codex_grant_batch_npc_capability"); return !r.error && r.data === true; },
    distribuirDoCatalogo: async (cid, p, operacao) => {
      const comNpc = p.itens.some(i => i.npc) || p.moedas.some(m => m.npc), destino = (x: { personagem: string; npc?: boolean }) => (x.npc ? { npc: x.personagem } : { character: x.personagem });
      const r = await client.rpc(comNpc ? "codex_grant_batch_npc" : "codex_grant_batch", { p_campaign: cid, p_items: p.itens.map(i => ({ ...destino(i), definition: i.definicao, quantity: i.quantidade, mask: i.mask })), p_coins: p.moedas.map(m => ({ ...destino(m), coins: m.moedas })), p_operation: operacao });
      const m = (r.error as { message?: string } | null)?.message ?? "";
      if (m.includes("destino_invalido")) throw Error("Um dos destinatários não tem ficha nesta campanha. Nada foi entregue.");
      if (m.includes("destino_cheio")) throw Error("Um personagem passaria do limite de moedas. Nada foi entregue.");
      if (m.includes("definicao_inexistente")) throw Error("Um dos itens não existe mais no catálogo da campanha. Nada foi entregue.");
      if (r.error) throw Error("Não foi possível distribuir. Nada foi entregue.");
    },
    procuraDeItens: async () => { const r = await client.rpc("codex_item_search_capability"); return !r.error && r.data === true; },
    procurarItem: async (cid, itemId) => { const r = await client.rpc("codex_item_search", { p_campaign: cid, p_item: itemId }); if (r.error) throw Error("Não foi possível procurar agora. Tente de novo."); return r.data; },
    fabricacao: async () => { const r = await client.rpc("codex_craft_capability"); return !r.error && r.data === true; },
    fabricar: async (cid, personagem, ingredientes, produto, operacao) => {
      const r = await client.rpc("codex_craft", { p_campaign: cid, p_character: personagem, p_ingredients: ingredientes.map(i => ({ itemId: i.itemId, quantity: i.quantidade })), p_product: { definition: produto.itemId, quantity: produto.quantidade }, p_operation: operacao });
      const m = (r.error as { message?: string } | null)?.message ?? "";
      if (m.includes("ingredientes_insuficientes")) throw Error("O personagem não tem todos os ingredientes (itens equipados não contam). Nada foi gasto.");
      if (m.includes("destino_invalido")) throw Error("Este personagem não tem ficha nesta campanha. Nada foi gasto.");
      if (m.includes("definicao_inexistente")) throw Error("O item produzido não existe mais no catálogo da campanha. Nada foi gasto.");
      if (r.error) throw Error("Não foi possível fabricar. Nada foi gasto.");
    },
    identifyItem: async (cid, token) => semErro(await client.rpc("codex_identify_item", { p_campaign: cid, p_token: token })),
    propriedadesDoExemplar: async () => { const r = await client.rpc("codex_item_props_capability"); return !r.error && r.data === true; },
    exemplarPersonalizavel: async () => { const r = await client.rpc("codex_exemplar_custom_capability"); return !r.error && r.data === true; },
    fixadosListar: async cid => { const r = await client.rpc("codex_pins_list", { p_campaign: cid }); return r.error || !r.data || typeof r.data !== "object" ? null : (r.data as Record<string, string[]>); },
    fixadosGravar: async (cid, secao, ids) => semErro(await client.rpc("codex_pins_save", { p_campaign: cid, p_section: secao, p_ids: ids })),
    locaisDoInicio: async cid => { const r = await client.rpc("codex_home_locations_list", { p_campaign: cid }); return r.error || !Array.isArray(r.data) ? null : (r.data as string[]); },
    companheirosDoGrupo: async cid => { const r = await client.rpc("codex_companions_list", { p_campaign: cid }); return r.error || !Array.isArray(r.data) ? null : (r.data as string[]); },
    locaisDoInicioGravar: async (cid, ids) => semErro(await client.rpc("codex_home_locations_save", { p_campaign: cid, p_ids: ids })),
    gruposDeNpcs: async cid => { const r = await client.rpc("codex_npc_groups_list", { p_campaign: cid }); return r.error || !Array.isArray(r.data) ? null : (r.data as GrupoDeNpcs[]); },
    salvarGrupoDeNpcs: async (cid, id, nome, visibilidade) => conferir(await client.rpc("codex_npc_group_save", { p_campaign: cid, p_id: id, p_name: nome, p_visibility: visibilidade })) as string,
    excluirGrupoDeNpcs: async (cid, id) => semErro(await client.rpc("codex_npc_group_delete", { p_campaign: cid, p_id: id })),
    ordenarGruposDeNpcs: async (cid, ids) => semErro(await client.rpc("codex_npc_group_order", { p_campaign: cid, p_ids: ids })),
    integrantesDoGrupo: async (cid, id, npcs) => semErro(await client.rpc("codex_npc_group_members_set", { p_campaign: cid, p_id: id, p_npcs: npcs })),
    ligarGrupoAoRegistro: async (cid, id, registro) => semErro(await client.rpc("codex_npc_group_link", { p_campaign: cid, p_id: id, p_record: registro })),
    saveDefinition: async (cid, d, sheet, baseName) =>
      conferir(await client.rpc("codex_definition_save", { p_campaign: cid, p_kind: d.kind, p_definition_id: d.definitionId, p_version: d.version, p_base_id: d.baseId ?? null, p_data: d.data, p_sheet: sheet, p_base_name: baseName ?? null })) as number,
    removeDefinition: async (cid, kind, id, version, sheet, originalName) => {
      const r = await client.rpc("codex_definition_remove", { p_campaign: cid, p_kind: kind, p_definition_id: id, p_version: version, p_sheet: sheet ?? null, p_original_name: originalName ?? null });
      if ((r.error as { message?: string } | null)?.message?.includes("definicao_em_uso"))
        throw Error("Há uma página da campanha ligada a esta criação. Remova a página antes de excluir.");
      semErro(r);
    },
    bancoDeNpcs: async () => (await capacidade()) >= 22,
    definirFichaNpc: async (cid, id, version, nova, pedido) => {
      const p_nova = !nova ? null : nova.tipo === "personagem" ? { tipo: "personagem", draft: { ...nova.draft, id, _protocolo: 2 } }
        : { tipo: "criatura", base: nova.base ?? null, definicao: nova.definicao, secoes: nova.secoes };
      // com a 0025, a troca leva itens e moedas na mesma transação; só a ausência comprovada da função permite o caminho antigo
      const capacidadeInventario = await client.rpc("codex_npc_inventory_capability");
      const semInventario = (capacidadeInventario.error as { code?: string } | null)?.code === "PGRST202";
      if (capacidadeInventario.error && !semInventario) throw Error("Não foi possível confirmar o banco antes de alterar a ficha. Nada foi alterado.");
      const r = await client.rpc(semInventario ? "codex_npc_sheet_set" : "codex_npc_sheet_replace", { p_campaign: cid, p_entry: id, p_version: version, p_nova, p_operation: pedido.operacao, p_revision: pedido.revisao ?? null, p_confirm: pedido.confirmar ? "remover-ficha" : null });
      const erro = r.error as { code?: string; message?: string } | null;
      if (erro?.code === "PGRST202") throw Error("O banco precisa da atualização 0022 para gerenciar fichas de NPC. Nada foi gravado.");
      if (erro?.message?.includes("conflito_de_revisao")) throw Error("A ficha mudou em outra sessão. Recarregue antes de substituir ou remover; nada foi alterado.");
      semErro(r);
      return (r.data ?? {}) as { revision?: number };
    },
    vidas: async (cid) => {
      if ((await capacidade()) < 22) return [];
      const r = await client.from("character_life").select("note_id, estado, pv, temp, condicoes, version").eq("campaign_id", cid);
      return (conferir(r) as unknown as { note_id: string; estado: EstadoVitalidade; pv: number | null; temp: number; condicoes: string[]; version: number }[]).map(linhaDeVida);
    },
    gravarVida: async (cid, noteId, patch, operacao, version) => {
      const r = await client.rpc("character_life_set", { p_campaign: cid, p_note: noteId, p_patch: patch, p_operation: operacao, p_version: version ?? null });
      semErro(r);
      return linhaDeVida(r.data as { note_id: string; estado: EstadoVitalidade; pv: number | null; temp: number; condicoes: string[]; version: number });
    },
    setCombatSheet: async (cid, id, version, definitionId) => {
      await exigirBanco();
      semErro(await client.rpc("codex_set_combat_sheet", { p_campaign: cid, p_entry: id, p_version: version, p_definition_id: definitionId }));
    },
    servicosComerciais: {
      avancado:async()=>{const r=await client.rpc('codex_commercial_v2_capability');return !r.error&&r.data===true;},
      preparar:async(cid,id)=>{const r=await client.rpc('codex_comercio_preparar',{p_campaign:cid,p_comercio:id});conferirComercio(r);return r.data as string;},
      importar:async(cid,d,m)=>conferirComercio(await client.rpc('codex_commercial_import',{p_campaign:cid,p_storage:d.id,p_version:d.version,p_items:m.items,p_prices:m.prices,p_services:await servicosParaArquivo(client,cid,m.services),p_unlimited:m.unlimited})),
      excluir:async(cid,d)=>conferirComercio(await client.rpc('codex_storage_delete',{p_campaign:cid,p_storage:d.id,p_version:d.version})),
      ilimitado:async(cid,id,oferta,valor)=>conferirComercio(await client.rpc('codex_comercio_unlimited',{p_campaign:cid,p_comercio:id,p_oferta:oferta,p_unlimited:valor})),
      excluirComercio:async(cid,c)=>conferirComercio(await client.rpc('codex_comercio_delete',{p_campaign:cid,p_comercio:c.id,p_version:c.version})),
      disponivel: async()=>{const r=await client.rpc('codex_services_capability');return !r.error&&r.data===true;},
      criar: async(cid,d)=>{const r=await client.rpc('codex_commercial_create',{p_campaign:cid,p_note:d.noteId,p_name:d.name,p_location:d.locationId,p_items:d.items,p_prices:d.prices,p_services:await servicosParaArquivo(client,cid,d.services),p_unlimited:d.unlimited,p_image:await paraArquivo(client,cid,d.image)});conferirComercio(r);return r.data as string;},
      salvar: async(cid,d,services,unlimited)=>conferirComercio(await client.rpc('codex_commercial_content',{p_campaign:cid,p_storage:d.id,p_version:d.version,p_services:await servicosParaArquivo(client,cid,services),p_unlimited:unlimited})),
      cobrar: async(cid,d,servico,preco,linhas,op)=>conferirComercio(await client.rpc('codex_service_charge',{p_campaign:cid,p_storage:d.id,p_version:d.version,p_service:servico,p_price:preco,p_lines:linhas,p_operation:op})),
    },
    bancoDeComercio: async () => { const r = await client.rpc("codex_trade_capability"); return !r.error && r.data === true; },
    depositos: async (cid, noteId, locationId) => {
      const q = client.from("codex_storages").select("*").eq("campaign_id", cid);
      const r = await (locationId ? q.eq("location_id", locationId) : q.eq("note_id", noteId!)).order("name");
      if (r.error) throw Error(ERRO_CODEX);
      return (r.data as unknown as (Omit<Deposito, "noteId" | "locationId"> & { note_id: string | null; location_id: string | null })[]).map(({ note_id, location_id, ...d }) => ({ ...d, noteId: note_id, locationId: location_id }));
    },
    entregaComercial: {
      disponivel: async () => { const r = await client.rpc("codex_entrega_comercial_capability"); return !r.error && r.data === true; },
      v0073: async () => { const r = await client.rpc("codex_comercio_0073_capability"); return !r.error && r.data === true; },
      v0075: async () => { const r = await client.rpc("codex_comercio_0075_capability"); return !r.error && r.data === true; },
      entregar: async (cid, origem, linhas, operacao, pagamentos) => conferirComercio(await client.rpc("codex_entrega_comercial_lote", {
        p_campaign: cid, p_comercio: origem.comercio ?? null, p_storage: origem.storage ?? null,
        p_version: origem.version, p_linhas: linhas, p_operation: operacao, p_pagamentos: pagamentos,
      })),
    },
    movimentacoes: {
      disponivel: async () => { const r = await client.rpc("codex_comercio_0075_capability"); return !r.error && r.data === true; },
      listar: async (cid, f) => {
        let q = client.from("codex_movimentacoes").select("id,alvo_tipo,alvo_id,alvo_nome,ator,origem,texto,tipo,chave,item,delta,antes,depois,em").eq("campaign_id", cid);
        if (f.alvo) q = q.eq("alvo_id", f.alvo);
        if (f.tipo) q = q.eq("tipo", f.tipo);
        if (f.origem) q = q.eq("origem", f.origem);
        if (f.desde) q = q.gte("em", f.desde);
        if (f.antesDe) q = q.lt("id", f.antesDe);
        const r = await q.order("id", { ascending: false }).limit(Math.min(200, f.limite ?? 60));
        if (r.error) throw Error(ERRO_CODEX);
        return (r.data as { id: number; alvo_tipo: Movimentacao["alvoTipo"]; alvo_id: string; alvo_nome: string; ator: string | null; origem: OrigemDoMovimento; texto: string; tipo: Movimentacao["tipo"]; chave: string; item: ItemDeNpc | null; delta: number; antes: number; depois: number; em: string }[])
          .map(x => ({ id: x.id, alvoTipo: x.alvo_tipo, alvoId: x.alvo_id, alvoNome: x.alvo_nome, ator: x.ator, origem: x.origem, texto: x.texto, tipo: x.tipo, chave: x.chave, item: x.item, delta: x.delta, antes: x.antes, depois: x.depois, em: x.em }));
      },
    },
    comercioPorOfertas: {
      listar: async (cid, registro) => {
        const r = await client.rpc("codex_comercio_listar", { p_campaign: cid, p_registro: registro });
        if (r.error?.code === "PGRST202") return undefined;
        conferirComercio(r);
        return r.data as ComercioPorOfertas[];
      },
      inventarios: async (cid, id) => {
        const r = await client.rpc("codex_comercio_inventarios", { p_campaign: cid, p_comercio: id });
        conferirComercio(r);
        return r.data as OrigemComercial[];
      },
      salvar: async (cid, c) => {
        const r = await client.rpc("codex_comercio_salvar", { p_campaign: cid, p_comercio: c.id, p_version: c.version, p_nome: c.nome, p_vinculos: c.vinculos, p_financeiro: c.financeiro });
        conferirComercio(r);
        return r.data as string;
      },
      ofertar: async (cid, c, linhas) => {
        const novas = linhas.filter(l => l.disponivel);
        if (novas.length && !(await temItemProprio())) {
          const r = await client.rpc("codex_comercio_inventarios", { p_campaign: cid, p_comercio: c.id });
          conferirComercio(r);
          if ((r.data as OrigemComercial[]).some(o => o.itens.some(i => novas.some(l => l.origem === o.id && l.exemplar === i.exemplar.id) && (i.exemplar as { proprio?: unknown }).proprio))) throw Error(SEM_ITEM_PROPRIO);
        }
        conferirComercio(await client.rpc("codex_comercio_ofertar", { p_campaign: cid, p_comercio: c.id, p_version: c.version, p_linhas: linhas }));
      },
      vender: async (cid, c, destino, linhas, pagar, operacao) => conferirComercio(await client.rpc("codex_comercio_vender", {
        p_campaign: cid, p_comercio: c.id, p_version: c.version, p_destino: destino, p_linhas: linhas, p_pagar: pagar, p_operation: operacao,
      })),
    },
    grupo: {
      disponivel: async () => { const r = await client.rpc("codex_grupo_capability"); return !r.error && r.data === true; },
      ler: async (cid) => { const r = await client.rpc("codex_grupo", { p_campaign: cid }); if (r.error) throw Error(ERRO_CODEX); return r.data as import("../grupo/tipos").InventarioDoGrupo; },
      mover: async (cid, personagem, pegar, linhas, moedas, operacao) => conferirGrupo(await client.rpc("codex_grupo_mover", { p_campaign: cid, p_personagem: personagem, p_pegar: pegar, p_lines: linhas.map(l => ({ item: l.item, quantity: l.quantidade })), p_coins: moedas && Object.values(moedas).some(v => (v ?? 0) > 0) ? moedas : null, p_operation: operacao })),
      consumir: async (cid, alvo, operacao) => conferirGrupo(await client.rpc("codex_grupo_consumir", { p_campaign: cid, p_item: alvo.item ?? null, p_quantity: alvo.item ? alvo.quantidade ?? 1 : null, p_coins: alvo.moedas ?? null, p_operation: operacao })),
      montarias: async (cid, ids) => conferirGrupo(await client.rpc("codex_grupo_montarias", { p_campaign: cid, p_mounts: ids })),
    },
    inventarioDosLocais: async () => { const r = await client.rpc("codex_location_inventory_capability"); return !r.error && r.data === true; },
    todosOsDepositos: async (cid) => {
      const r = await client.from("codex_storages").select("*").eq("campaign_id", cid).order("name");
      if (r.error) throw Error(ERRO_CODEX);
      return (r.data as unknown as (Omit<Deposito, "noteId" | "locationId"> & { note_id: string | null; location_id: string | null })[]).map(({ note_id, location_id, ...d }) => ({ ...d, noteId: note_id, locationId: location_id }));
    },
    armazenamentos: async () => { const r = await client.rpc("codex_storage_capability"); return !r.error && r.data === true; },
    vincularDeposito: async (cid, id, noteId, locationId) => conferirComercio(await client.rpc("codex_storage_link", { p_campaign: cid, p_storage: id, p_note: noteId, p_location: locationId })),
    coletarDoDeposito: async (cid, id, alvo, quantidade, operacao, encontro) => {
      await protegerProprios(cid, id, alvo.item ? [alvo.item] : []);
      const r = await client.rpc("codex_storage_loot_collect", { p_campaign: cid, p_storage: id, p_item: alvo.item ?? null, p_coin: alvo.moeda ?? null, p_quantity: quantidade, p_operation: operacao, p_encounter: encontro.id, p_encounter_version: encontro.versao, p_name: encontro.nome });
      conferirComercio(r);
      return r.data as { items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; version: number; encounterVersion: number };
    },
    imagemDoDeposito: async (cid, id, imagem) => conferirComercio(await client.rpc("codex_storage_image", { p_campaign: cid, p_storage: id, p_image: await paraArquivo(client, cid, imagem) })),
    salvarDeposito: async (cid, id, noteId, d) => {
      const r = await client.rpc("codex_storage_save", { p_campaign: cid, p_storage: id, p_note: noteId, p_name: d.nome, p_kind: d.tipo, p_location: d.local });
      conferirComercio(r);
      return r.data as string;
    },
    conteudoDoDeposito: async (cid, d, items, prices) => conferirComercio(await client.rpc("codex_storage_content", { p_campaign: cid, p_storage: d.id, p_version: d.version, p_items: items, p_coins: d.coins, p_prices: prices })),
    excluirDeposito: async (cid, id) => conferirComercio(await client.rpc("codex_storage_remove", { p_campaign: cid, p_storage: id })),
    guardador: async (cid, id) => { const r = await client.rpc("codex_holder", { p_campaign: cid, p_id: id }); conferirComercio(r); return r.data as Pick<InventarioDeNpc, "items" | "coins">; },
    movimentacao: async () => { const r = await client.rpc("codex_movement_capability"); return !r.error && r.data === true; },
    transferenciaTotal: async () => { const r = await client.rpc("codex_transfer_all_capability"); return !r.error && r.data === true; },
    transferirTudo: async (cid, l, operacao) => { await protegerProprios(cid, l.de, l.linhas.map(x => x.item)); conferirComercio(await client.rpc("codex_transfer_all", { p_campaign: cid, p_from: l.de, p_to: l.para, p_lines: l.linhas.map(x => ({ item: x.item, quantity: x.quantidade })), p_coins: l.moedas && Object.values(l.moedas).some(v => (v ?? 0) > 0) ? l.moedas : null, p_operation: operacao })); },
    negociarEmLote: async (cid, l, operacao) => { await protegerProprios(cid, l.de, l.linhas.map(x => x.item)); conferirComercio(await client.rpc("codex_trade_batch", { p_campaign: cid, p_from: l.de, p_to: l.para, p_lines: l.linhas.map(x => ({ item: x.item, quantity: x.quantidade, price: x.preco })), p_pay: l.pagar, p_operation: operacao })); },
    distribuirLote: async (cid, p) => {
      const r = await client.rpc("codex_loot_deliver_batch", { p_campaign: cid, p_encounter: p.encontroId, p_entries: p.entradas.map(e => ({ line: e.linhaId, target: e.destino, quantity: e.quantidade, mask: e.mask, operation: e.operacao })), p_encounter_version: p.versao });
      const recusa = RECUSAS_LOOT.find(([c]) => ((r.error as { message?: string } | null)?.message ?? "").includes(c))?.[1];
      if (recusa) throw Error(recusa);
      gravacao0027(r);
      return conferir(r) as { encounterVersion: number };
    },
    distribuirRecipientes: async () => {
      const r = await client.rpc("codex_encounter_distribution_capability");
      return !r.error && r.data === true;
    },
    inventarioDeLocalEmEncontros: async () => {
      const r = await client.rpc("codex_encounter_location_inventory_capability");
      return !r.error && r.data === true;
    },
    distribuirOrigens: async (cid, p) => {
      for (const e of p.entradas) if (e.origemPersistente?.item) await protegerProprios(cid, e.origemPersistente.id, [e.origemPersistente.item]);
      const r = await client.rpc("codex_encounter_distribute", {
        p_campaign: cid, p_encounter: p.encontroId, p_version: p.versao, p_batch: p.operacao,
        p_entries: p.entradas.map(e => ({
          line: e.linhaId, target: e.destino, quantity: e.quantidade, mask: e.mask, operation: e.operacao,
          ...(e.origemPersistente ? { storage: e.origemPersistente.id, item: e.origemPersistente.item, coin: e.origemPersistente.moeda, name: e.origemPersistente.nome } : {}),
        })),
      });
      const recusa = RECUSAS_LOOT.find(([codigo]) => (r.error?.message ?? "").includes(codigo))?.[1];
      if (recusa) throw Error(recusa);
      conferirComercio(r);
      return r.data as { encounterVersion: number };
    },
    coletarLoteDoDeposito: async (cid, id, entradas, encontro) => {
      await protegerProprios(cid, id, entradas.flatMap(e => (e.item ? [e.item] : [])));
      const r = await client.rpc("codex_storage_loot_collect_batch", { p_campaign: cid, p_storage: id, p_entries: entradas.map(e => ({ item: e.item ?? null, coin: e.moeda ?? null, quantity: e.quantidade, operation: e.operacao, name: e.nome })), p_encounter: encontro.id, p_encounter_version: encontro.versao });
      conferirComercio(r);
      return r.data as { items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; version: number; encounterVersion: number };
    },
    negociar: async (cid, n, operacao) => { await protegerProprios(cid, n.de, [n.item]); conferirComercio(await client.rpc("codex_trade", { p_campaign: cid, p_from: n.de, p_to: n.para, p_item: n.item, p_quantity: n.quantidade, p_price: n.preco, p_operation: operacao })); },
    inventarioNpc: async () => { const r = await client.rpc("codex_npc_inventory_capability"); return !r.error && r.data === true; },
    lerInventarioNpc: async (cid, noteId) => {
      const r = await client.from("codex_npc_inventory").select("items, coins, version").eq("campaign_id", cid).eq("note_id", noteId).maybeSingle();
      if (r.error) throw Error(ERRO_CODEX);
      return (r.data ?? { items: [], coins: {}, version: 0 }) as InventarioDeNpc;
    },
    salvarInventarioNpc: async (cid, noteId, version, items, coins) => conferir(await client.rpc("codex_npc_inventory_save", { p_campaign: cid, p_note: noteId, p_version: version, p_items: items, p_coins: coins })) as InventarioDeNpc,
    retirarDoNpc: async (cid, noteId, alvo, quantidade, operacao, personagem) => {
      const r = await client.rpc("codex_npc_inventory_take", { p_campaign: cid, p_note: noteId, p_item: alvo.item ?? null, p_coin: alvo.moeda ?? null, p_quantity: quantidade, p_operation: operacao, p_character: personagem });
      const recusa = recusaDoInventario(r.error); if (recusa) throw Error(recusa);
      return conferir(r) as InventarioDeNpc;
    },
    coletarDoNpc: async (cid, noteId, alvo, quantidade, operacao, encontro) => {
      const r = await client.rpc("codex_npc_loot_collect", { p_campaign: cid, p_note: noteId, p_item: alvo.item ?? null, p_coin: alvo.moeda ?? null, p_quantity: quantidade, p_operation: operacao, p_encounter: encontro.id, p_encounter_version: encontro.versao, p_name: encontro.nome });
      const recusa = recusaDoInventario(r.error); if (recusa) throw Error(recusa);
      return conferir(r) as InventarioDeNpc & { encounterVersion: number };
    },
    itens: async () => { const r = await client.rpc("codex_items_capability"); return !r.error && r.data === true; },
    itensAbertos: async () => { const r = await client.rpc("codex_open_items_capability"); return !r.error && r.data === true; },
    salvarDescoberta: async (cid, id, version, data, extra) => {
      const r = await client.rpc("codex_discovery_save", { p_campaign: cid, p_entry: id, p_version: version, p_data: data, p_extra: extra });
      gravacao0027(r);
      return conferir(r) as string;
    },
    moverObjeto: async (cid, entry, destino, mask, operation) => gravacao0027(await client.rpc("codex_object_give", { p_campaign: cid, p_entry: entry, p_target: destino, p_mask: mask, p_operation: operation })),
    marcarObjeto: async (cid, entry, holder, instance) => gravacao0027(await client.rpc("codex_object_attach", { p_campaign: cid, p_entry: entry, p_holder: holder, p_instance: instance })),
    objetos: async (cid) => conferir(await client.rpc("codex_objects_for", { p_campaign: cid })) as ObjetoDeDescoberta[],
    // sem a 0029 a função não existe: nulo mantém o comportamento anterior
    documentos: async (cid) => { const r = await client.rpc("codex_documents", { p_campaign: cid }); return r.error ? null : (r.data as Documento[]); },
    liberarDocumento: async (cid, entry, liberado) => semErro(await client.rpc("codex_document_release", { p_campaign: cid, p_entry: entry, p_released: liberado })),
    pegarDocumento: async (cid, entry, character, operation) => {
      const r = await client.rpc("codex_document_take", { p_campaign: cid, p_entry: entry, p_character: character, p_operation: operation });
      const m = (r.error as { message?: string } | null)?.message ?? "";
      if (m.includes("documento_com_outro_dono")) throw Error("Outro personagem está com este documento. Peça a transferência a quem o tem.");
      if (m.includes("documento_nao_liberado")) throw Error("Este documento não está liberado.");
      if (m.includes("objeto_inexistente")) throw Error("Este documento ainda não tem exemplar. Peça ao mestre.");
      semErro(r);
    },
    imagensPadrao: async (cid) => conferir(await client.rpc("codex_discovery_images", { p_campaign: cid })) as Record<string, string>,
    moverImagensAntigas: async (cid) => { const n = await moverImagensAntigas(client, cid); if (n) await comImagem(cid, async () => { limparImagens(); limparLeituras(); }); return n; },
    bancoDeGalerias: async () => { const r = await client.rpc("codex_gallery_capability"); return !r.error && r.data === true; },
    galeria: async (cid) => conferir(await client.rpc("codex_gallery_list", { p_campaign: cid })) as unknown as ImagemDaGaleria[],
    adicionarAGaleria: async (cid, tipo, nome, imagem, padrao) => comImagem(cid, async () => semErro(await client.rpc("codex_gallery_add", { p_campaign: cid, p_tipo: tipo, p_name: nome, p_image: await paraArquivo(client, cid, imagem), p_default: padrao }))),
    renomearNaGaleria: async (cid, id, nome) => comImagem(cid, async () => semErro(await client.rpc("codex_gallery_rename", { p_campaign: cid, p_id: id, p_name: nome }))),
    padraoDaGaleria: async (cid, tipo, id) => comImagem(cid, async () => semErro(await client.rpc("codex_gallery_default", { p_campaign: cid, p_tipo: tipo, p_id: id }))),
    removerDaGaleria: async (cid, id) => comImagem(cid, async () => semErro(await client.rpc("codex_gallery_remove", { p_campaign: cid, p_id: id }))),
    bancoDeGaleriasDeItens: async () => { const r = await client.rpc("codex_item_gallery_capability"); return !r.error && r.data === true; },
    adicionarImagemDeItem: async (cid, itemId, nome, imagem, padrao) => comImagem(cid, async () => conferir(await client.rpc("codex_item_gallery_add", { p_campaign: cid, p_item: itemId, p_name: nome, p_image: await paraArquivo(client, cid, imagem), p_default: padrao })) as string),
    padraoDeItem: async (cid, itemId, id) => comImagem(cid, async () => semErro(await client.rpc("codex_item_gallery_default", { p_campaign: cid, p_item: itemId, p_id: id }))),
    imagensDeItens: async (cid, itens, ids) => conferir(await client.rpc("codex_item_images", { p_campaign: cid, p_items: itens, p_ids: ids })) as unknown as ImagemDeItem[],
    definirImagemPadrao: async (cid, tipo, imagem) => comImagem(cid, async () => semErro(await client.rpc("codex_discovery_image_set", { p_campaign: cid, p_tipo: tipo, p_image: await paraArquivo(client, cid, imagem) }))),
    distribuirLoot: async (cid, p) => {
      const r = await client.rpc("codex_loot_deliver", { p_campaign: cid, p_encounter: p.encontroId, p_line: p.linhaId, p_target: p.destino, p_quantity: p.quantidade, p_mask: p.mask, p_operation: p.operacao, p_encounter_version: p.versao });
      const recusa = RECUSAS_LOOT.find(([c]) => ((r.error as { message?: string } | null)?.message ?? "").includes(c))?.[1];
      if (recusa) throw Error(recusa);
      gravacao0027(r);
      return conferir(r) as { encounterVersion: number };
    },
    alterarAparencia: async (cid, token, nome, descricao) => semErro(await client.rpc("codex_mask_update", { p_campaign: cid, p_token: token, p_nome: nome, p_descricao: descricao })),
    itensConhecidos: async (cid) => conferir(await client.rpc("codex_known_items", { p_campaign: cid })) as string[],
    definirItemConhecido: async (cid, definitionId, conhecido) => semErro(await client.rpc("codex_item_knowledge_set", { p_campaign: cid, p_definition_id: definitionId, p_known: conhecido })),
    compendio: async () => { const r = await client.rpc("codex_compendium_capability"); return !r.error && r.data === true; },
    conhecimentoDeCriaturas: async () => { const r = await client.rpc("codex_encyclopedia_capability"); return !r.error && r.data === true; },
    definirObjeto: async (cid, id, version, definitionId) => semErro(await client.rpc("codex_discovery_object", { p_campaign: cid, p_entry: id, p_version: version, p_definition_id: definitionId })),
    vinculosDeDiario: async (cid) => conferir(await client.rpc("codex_diary_links_for", { p_campaign: cid })) as VinculoDeDiario[],
    vincularDiario: async (cid, entryId, diaryId, ligado) => semErro(await client.rpc("codex_diary_link", { p_campaign: cid, p_entry: entryId, p_diary: diaryId, p_linked: ligado })),
    identidade: async () => { const r = await client.rpc("codex_identity_capability"); return !r.error && r.data === true; },
    lugares: async (cid, personagem) => conferir(await client.rpc("codex_character_places", { p_campaign: cid, p_character: personagem })) as LugarDoPersonagem[],
    definirLugar: async (cid, personagem, kind, local) => {
      const r = await client.rpc("codex_character_place_set", { p_campaign: cid, p_character: personagem, p_kind: kind, p_location: local });
      const recusa = recusaDoBanco(r.error); if (recusa) throw Error(recusa);
      semErro(r);
    },
    links: async (cid, id) => conferir(await client.rpc("codex_links_for", { p_campaign: cid, p_entry: id })) as CodexLink[],
    link: async (cid, source, target, r) => {
      const criado = await client.rpc("codex_link", { p_campaign: cid, p_source: source, p_target: target, p_kind: r.kind, p_relation: r.label, p_inverse: r.inverse, p_revealed: !!r.revealed });
      const recusa = recusaDoBanco(criado.error); if (recusa) throw Error(recusa);
      const id = conferir(criado) as string;
      if (r.role?.trim()) semErro(await client.rpc("codex_link_role", { p_campaign: cid, p_link: id, p_role: r.role }));
      return id;
    },
    unlink: async (cid, id) => semErro(await client.rpc("codex_unlink", { p_campaign: cid, p_link: id })),
    feed: async (cid) => conferir(await client.rpc("codex_notification_feed", { p_campaign: cid })) as NotificationFeed,
    list: async (cid) =>
      conferir(await client.rpc("codex_list", { p_campaign: cid })) as Conhecimento[],
    listStamp: async (cid) => {
      if (semCarimbo) return null;
      const r = await client.rpc("codex_list_stamp", { p_campaign: cid });
      if (r.error) { if ((r.error as { code?: string }).code === "PGRST202") semCarimbo = true; return null; }
      return typeof r.data === "string" ? r.data : null;
    },
    assinarMudancas: (cid, aoMudar) => {
      try {
        const canal = client.channel(tema(cid)).on("broadcast", { event: "mudou" }, (m: { payload?: { imagens?: boolean } }) => { if (m?.payload?.imagens) limparImagens(); limparLeituras(); aoMudar(); }).subscribe();
        canais.set(cid, canal);
        return () => { canais.delete(cid); void client.removeChannel(canal); };
      } catch { return () => {}; }
    },
    save: async (cid, id, version, data) => {
      await exigirBanco();
      const novo = conferir(await client.rpc("codex_save", { p_campaign: cid, p_entry: id, p_version: version, p_data: data })) as string;
      avisar(cid);
      return novo;
    },
    reveal: async (cid, id, version, data) => {
      await exigirBanco();
      const dados = { p_campaign: cid, p_entry: id, p_version: version, p_revealed: data.revealed, p_links: data.links ?? {}, p_sheet: data.sheet ?? null };
      if (data.level && (await client.rpc("codex_compendium_capability")).data === true) {
        const nova = (await client.rpc("codex_encyclopedia_capability")).data === true;
        semErro(await client.rpc("codex_knowledge_set", { ...dados, p_level: nova || !data.category ? data.level : nivelAntigo(data.level, data.category) }));
      }
      else semErro(await client.rpc("codex_reveal", { ...dados, p_visible: data.visible }));
      avisar(cid);
    },
    preview: async (cid, id) => conferir(await client.rpc("codex_preview", { p_campaign: cid, p_entry: id })) as Previa,
    remove: async (cid, id, version) => {
      const r = await client.rpc("codex_remove", {
        p_campaign: cid,
        p_entry: id,
        p_version: version,
      });
      if ((r.error as { message?: string } | null)?.message?.includes("npc_com_ficha")) throw Error("Este NPC tem uma ficha própria. Remova a ficha antes de remover a página.");
      if (r.error) throw Error(ERRO_CODEX);
      avisar(cid);
    },
    upload: async (cid, id, file) => {
      validarImagemConhecimento(file);
      const path = `${cid}/${id}/${crypto.randomUUID()}`;
      const { grande, miniatura } = await reduzirParaEnvio(file);
      const balde = client.storage.from("codex-assets");
      const r = await balde.upload(path, grande, { contentType: grande.type || file.type, upsert: false, cacheControl: "31536000" });
      if (r.error)
        throw Error(
          "Não foi possível enviar a imagem. A imagem anterior foi preservada.",
        );
      // a miniatura é um extra: se falhar, os cartões usam a imagem grande
      if (miniatura) await balde.upload(caminhoDaMiniatura(path), miniatura, { contentType: "image/webp", upsert: false, cacheControl: "31536000" }).catch(() => undefined);
      return path;
    },
    image: async (path) =>
      conferir(await client.storage.from("codex-assets").download(path)),
    holders: async (cid, id) =>
      conferir(
        await client.rpc("codex_holders", { p_campaign: cid, p_entry: id }),
      ) as { id: string; title: string }[],
    seenAll: (cid,through,signal) => marcarLote(client,cid,through,signal),
    seen: async (id) => {
      const r = await client
        .from("codex_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id);
      if (r.error) throw Error(ERRO_CODEX);
    },
  };
}
const Ctx = createContext<CodexApi | undefined>(undefined);
export function CodexProvider({
  api,
  children,
}: {
  api: CodexApi;
  children: ReactNode;
}) {
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
/** Uma api por cliente: as dezenas de telas que usam o Compêndio compartilham a mesma leitura (ver LojaDoConhecimento). */
const apisPorCliente = new WeakMap<SupabaseClient, CodexApi>();
function apiDoCliente(client: SupabaseClient): CodexApi {
  let api = apisPorCliente.get(client);
  if (!api) { api = createCodexApi(client); apisPorCliente.set(client, api); }
  return api;
}
const previas = new WeakMap<CodexApi, CodexApi>();
function previaDe(api: CodexApi): CodexApi {
  let p = previas.get(api);
  if (!p) { p = apiDePrevia(api); previas.set(api, p); }
  return p;
}
export function useCodexApi() {
  const injected = useContext(Ctx),
    { client, status } = useAuth();
  const { ativa } = useModoJogador();
  const real = useMemo(() => injected ?? (client && status === "authenticated" ? apiDoCliente(client) : null), [injected, client, status]);
  return useMemo(() => real && ativa ? previaDe(real) : real, [real, ativa]);
}
const VAZIO: Conhecimento[] = [];
export const EVENTO_CODEX = "compendio:conhecimento";
export function avisarConhecimento() {
  window.dispatchEvent(new Event(EVENTO_CODEX));
}
/** Leitura do Compêndio compartilhada por TODAS as telas abertas (dezenas de componentes usam `useConhecimento`): um só relógio,
 *  um só conjunto de eventos e uma só requisição por vez. Com a 0072, cada verificação pergunta só o carimbo (dezenas de bytes) e a
 *  lista inteira (dezenas de KB por pessoa) só vem quando algo mudou; sem a 0072, vale a releitura de antes. */
type EstadoConhecimento = { items: Conhecimento[]; error?: string; pronto: boolean; geracao: number };
const RELEITURA_MINIMA = 600_000;   // mesmo sem mudança no carimbo, a lista completa é relida a cada 10 min (rede de segurança)
class LojaDoConhecimento {
  estado: EstadoConhecimento = { items: VAZIO, pronto: false, geracao: 0 };
  /** Uma releitura pedida por gravação está pendente: quem abrir agora espera por ela (ex.: a janela do registro recém-criado). */
  forcando = false;
  private ouvintes = new Set<() => void>();
  private carimbo: string | null = null;
  private lidaEm = 0;
  private emVoo: Promise<void> | null = null;
  private pedirDeNovo = false;
  private desligar: (() => void) | null = null;
  constructor(private api: CodexApi, private cid: string) {}
  assinar = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte);
    if (this.ouvintes.size === 1) this.ligar();
    return () => { this.ouvintes.delete(ouvinte); if (!this.ouvintes.size) { this.desligar?.(); this.desligar = null; } };
  };
  ler = () => this.estado;
  private ligar() {
    const verificar = () => { if (document.visibilityState !== "hidden") void this.atualizar(false); };
    const forcar = () => { if (document.visibilityState !== "hidden") void this.atualizar(true); };
    window.addEventListener(EVENTO_CODEX, forcar);
    const semRetorno = aoRetomar(verificar, 5_000);
    const timer = window.setInterval(verificar, 60000);   // o tempo real avisa; isto é só a reserva
    this.desligar = () => {
      window.clearInterval(timer);
      window.removeEventListener(EVENTO_CODEX, forcar);
      semRetorno();
    };
    void this.atualizar(!this.estado.pronto);
  }
  /** `forcar` = uma gravação daqui ou o aviso de outro aparelho: relê sem perguntar o carimbo. */
  atualizar(forcar: boolean): Promise<void> {
    if (forcar) this.forcando = true;
    if (this.emVoo) { if (forcar) this.pedirDeNovo = true; return this.emVoo; }
    this.emVoo = (async () => {
      try {
        let carimbo: string | null = null;
        // o carimbo vem antes da lista (também na leitura forçada): a próxima verificação já tem com o que comparar
        if (this.api.listStamp) {
          carimbo = await this.api.listStamp(this.cid).catch(() => null);
          if (!forcar && carimbo !== null && carimbo === this.carimbo && this.estado.pronto && !this.estado.error && Date.now() - this.lidaEm < RELEITURA_MINIMA) return;
        }
        const eraForcada = forcar;
        try {
          const items = await this.api.list(this.cid);
          lembrarCategorias(items);
          this.carimbo = carimbo; this.lidaEm = Date.now();
          if (eraForcada && !this.pedirDeNovo) this.forcando = false;
          this.publicar({ items, pronto: true, geracao: this.estado.geracao + 1 });
        } catch {
          // uma falha de rede na releitura mantém o que já estava na tela
          this.carimbo = null;
          if (eraForcada && !this.pedirDeNovo) this.forcando = false;
          this.publicar(this.estado.pronto ? { ...this.estado, geracao: this.estado.geracao + 1 } : { items: VAZIO, pronto: true, error: ERRO_CODEX, geracao: this.estado.geracao + 1 });
        }
      } finally {
        this.emVoo = null;
        if (this.pedirDeNovo) { this.pedirDeNovo = false; void this.atualizar(true); }
      }
    })();
    return this.emVoo;
  }
  private publicar(e: EstadoConhecimento) { this.estado = e; for (const o of this.ouvintes) o(); }
}
const lojas = new WeakMap<CodexApi, Map<string, LojaDoConhecimento>>();
function lojaDoConhecimento(api: CodexApi, chave: string, cid: string): LojaDoConhecimento {
  let porApi = lojas.get(api);
  if (!porApi) { porApi = new Map(); lojas.set(api, porApi); }
  let loja = porApi.get(chave);
  if (!loja) { loja = new LojaDoConhecimento(api, cid); porApi.set(chave, loja); }
  return loja;
}
const semLoja = () => () => {};
const estadoVazio: EstadoConhecimento = { items: VAZIO, pronto: false, geracao: 0 };
export function useConhecimento() {
  const api = useCodexApi(),
    { active } = useCampaigns(),
    { user } = useAuth();
  const scope = `${user?.id}:${active?.campaign.id}:${active?.role}`;
  const loja = api && active ? lojaDoConhecimento(api, scope, active.campaign.id) : null;
  const atual = useSyncExternalStore(loja?.assinar ?? semLoja, loja?.ler ?? (() => estadoVazio));
  // aberto durante uma releitura pedida por gravação: como antes, espera a lista nova (não decide com a lista anterior)
  const [montagem] = useState(() => ({ loja, geracao: loja?.forcando ? loja.estado.geracao : -1 }));
  const esperando = montagem.loja === loja && montagem.geracao >= 0 && atual.geracao <= montagem.geracao;
  return {
    api,
    items: atual.items,
    loading: !!api && (!atual.pronto || esperando),
    error: atual.error ?? (!api ? ERRO_CODEX : undefined),
    refresh: avisarConhecimento,
  };
}
export const itemConhecido = (items: readonly Conhecimento[], id: string) =>
  items.some(
    (x) =>
      x.systemId === "dnd5e-2014" &&
      x.category === "item" &&
      x.definitionId === id &&
      x.visible,
  );

/** O banco aceita cargos, hierarquia e naturalidade/residência (0024)? Falso até confirmar. */
export function useBancoDeIdentidade(): boolean {
  const api = useCodexApi();
  const [estado, setEstado] = useState<{ api: CodexApi; ok: boolean }>();
  useEffect(() => {
    let vivo = true;
    if (api?.identidade) void api.identidade().then(ok => { if (vivo) setEstado({ api, ok }); }, () => {});
    return () => { vivo = false; };
  }, [api]);
  return !!estado && estado.api === api && estado.ok;
}

/** O banco aceita Rumor, nome conhecido, nível guardado e os recursos novos das Descobertas (0026)? Falso até confirmar. */
export function useBancoDoCompendio(): boolean {
  const api = useCodexApi();
  const [estado, setEstado] = useState<{ api: CodexApi; ok: boolean }>();
  useEffect(() => {
    let vivo = true;
    if (api?.compendio) void api.compendio().then(ok => { if (vivo) setEstado({ api, ok }); }, () => {});
    return () => { vivo = false; };
  }, [api]);
  return !!estado && estado.api === api && estado.ok;
}
