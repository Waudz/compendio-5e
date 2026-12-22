import { MOEDAS } from '../moedas/moedas';
import {alimentoDoServico, mesclarModelo} from '../npc/modelosComerciais';
import { nomeDeExibicao } from "../rules/nome-exibicao";
import { ehDocumento } from "../compendio/tiposDescoberta";
/** Somente demonstração isolada; a autorização de produção é SQL (0017), não este adaptador. */
import type { ApiLinha } from "../linhaRemota";
import type { Encontro } from "../combate";
import { juntarPertences, pertencesDaFicha } from "../npc/pertences";
import type { InventarioDeNpc } from "../npc/InventarioNpc";
import type { Deposito } from "../npc/Comercio";
import { TIPOS_DESCOBERTA } from "../compendio/tiposDescoberta";
import type { CodexApi, CodexLink, Conhecimento, GrupoDeNpcs, ImagemDaGaleria } from "../compendio/conhecimento";
import type { LinhaDefinicao } from "../compendio/definicoes";
import type { Secao } from "../compendio/ficha";
import type { LinhaVida } from "../npc/estado";
import type { FichaDeNpcEmMemoria } from "../fichasMemoria";

type Salvo = Conhecimento & { revealed: string[]; announced: string[] };
type Link = { id: string; source: string; target: string; kind: string; label: string; inverse: string; revealed: boolean; role?: string; byOwner?: boolean };
type Aviso = { id: number; entry_id: string; is_new: boolean; created_at: string; read_at: string | null };
const NEUTRO: Record<string, string> = { npc: "Pessoa desconhecida", location: "Local desconhecido", organization: "Organização desconhecida", monster: "Criatura desconhecida" };

export function codexDemo(master: boolean, campaign: string, fichasNpc?: FichaDeNpcEmMemoria, encontros?: ApiLinha<Encontro[]>): CodexApi {
  const key = "demo:codex:v2";
  const parse = <T,>(k: string): T[] => { try { return JSON.parse(localStorage.getItem(k) ?? "[]"); } catch { return []; } };
  const store = <T,>(k: string, v: T[]) => localStorage.setItem(k, JSON.stringify(v));
  const read = () => parse<Salvo>(key), links = () => parse<Link>(key + ":links"), notices = () => parse<Aviso>(key + ":notices");
  const scope = (cid: string) => { if (cid !== campaign) throw Error("Outra campanha."); };
  const check = () => { if (!master) throw Error("Somente o mestre."); };
  const publicTitle = (e: Salvo) => e.revealed.includes("name") ? nomeDeExibicao(e.title, e.revealed.includes("nickname") ? e.fields?.nickname : "", e.category === "npc" ? e.fields?.nameDisplay : undefined) : (e.category === "npc" && e.fields?.publicName?.trim()) || (e.revealed.includes("knownName") && e.fields?.knownName) || (e.revealed.includes("nickname") && e.fields?.nickname) || NEUTRO[e.category] || "Descoberta sem nome";
  const identified = (e: Salvo) => !!e.definitionId && e.revealed.includes("name") && (e.revealed.includes("sheet") || (!!e.sheet?.length && e.sheet.every((s) => e.revealed.includes("sheet:" + s.k))));
  const publicCategory = (e: Salvo) => (e.category === "item" && !identified(e) ? "discovery" : e.category);
  const linksOf = (id: string, asPlayer: boolean): CodexLink[] => {
    const all = read();
    return links().filter((l) => (l.source === id || l.target === id) && (!asPlayer || l.revealed)).flatMap((l) => {
      const other = all.find((x) => x.id === (l.source === id ? l.target : l.source));
      if (!other || (asPlayer && !other.visible)) return [];
      return [{ id: l.id, targetId: other.id, kind: l.kind, title: asPlayer ? publicTitle(other) : other.title, category: asPlayer ? publicCategory(other) : other.category, relation: l.source === id ? l.label : l.inverse, outgoing: l.source === id, ...(l.role ? { role: l.role } : {}), ...(asPlayer ? {} : { revealed: l.revealed }) }];
    });
  };
  /** Mesma regra de citações da 0020: destino fechado chega só como texto; nome verdadeiro oculto vira o título público. */
  const sanear = <T,>(valor: T): T => {
    if (valor === undefined) return valor;
    return JSON.parse(JSON.stringify(valor), (_k, v: unknown) => typeof v !== "string" ? v : v.replace(/@\[([^\]\n]{1,120})\]\(([0-9a-fA-F-]{36})\)/g,(_m: string, texto: string, id: string) => {
      const alvo = read().find((x) => x.id === id);
      const nomeOculto = !!alvo && !alvo.revealed.includes("name") && texto.trim().toLowerCase() === alvo.title.trim().toLowerCase();
      const exibido = nomeOculto ? publicTitle(alvo) : texto;
      return alvo?.visible ? `@[${exibido}](${id})` : exibido;
    })) as T;
  };
  const project = (e: Salvo): Conhecimento => {
    const has = (k: string) => e.revealed.includes(k);
    const fields = Object.fromEntries(Object.entries(e.fields ?? {}).filter(([k]) => has(k)));
    const sheet = (e.sheet ?? []).filter((s) => e.category === "monster" ? /^(con|hab)-/.test(s.k) && has("sheet:" + s.k) : has("sheet") || has("sheet:" + s.k));
    const related = linksOf(e.id, true).map((l) => l.title);
    // Chaves ocultas ficam ausentes da resposta, como na projeção do servidor.
    return JSON.parse(JSON.stringify({
      id: e.id, systemId: e.systemId, version: e.version, visible: true, category: publicCategory(e), title: publicTitle(e),
      description: has("description") ? sanear(e.description) : undefined,
      fields: Object.keys(fields).length ? sanear(fields) : undefined,
      sheet: sheet.length ? sheet : undefined,
      coverType: has("image") || has("type") ? e.coverType : undefined,
      imagePath: has("image") ? e.imagePath : undefined, framing: has("image") ? e.framing : undefined,
      imageDefinitionId: has("image") && has("name") ? e.definitionId : undefined,
      definitionId: e.category !== "monster" && identified(e) ? e.definitionId : undefined,
      relatedTerms: related.length ? related : undefined,
      vitalStatus: e.category === "npc" && has("vitalStatus") ? vitalDe(e.id) : undefined,
    })) as Conhecimento;
  };
  const vidas = () => parse<LinhaVida>(key + ":vida");
  const vitalDe = (id: string) => vidas().find(v => v.noteId === id)?.estado ?? "vivo";
  const asMaster = (e: Salvo): Conhecimento => { const { announced, ...rest } = e; void announced; return { ...rest, imageDefinitionId: e.definitionId, ...(e.category === "npc" ? { vitalStatus: vitalDe(e.id) } : {}) }; };
  const announce = (id: string) => {
    const all = read(), e = all.find((x) => x.id === id);
    if (!e?.visible) return;
    const p = project(e);
    const keys = ["exists", ...e.revealed.filter((k) => k === "name" || (k === "description" && !!p.description?.length) || !!p.fields?.[k]), ...(p.sheet ?? []).map((s) => "sheet:" + s.k), ...linksOf(id, true).map((l) => "link:" + l.id)];
    if (keys.every((k) => e.announced.includes(k))) return;
    const ns = notices();
    store(key + ":notices", [...ns, { id: Math.max(0, ...ns.map((n) => n.id)) + 1, entry_id: id, is_new: !e.announced.includes("exists"), created_at: new Date().toISOString(), read_at: null }]);
    e.announced = [...new Set([...e.announced, ...keys])];
    store(key, all);
  };
  const sync = (definitionId: string, sheet: Secao[], oldName: string | undefined, newName: string) => {
    const all = read(), mine = all.filter((e) => e.definitionId === definitionId);
    store(key, all.map((e) => (mine.some((m) => m.id === e.id) ? { ...e, sheet, title: e.title === oldName ? newName : e.title, version: e.version + 1 } : e)));
    for (const e of mine) announce(e.id);
  };
  const find = (id: string, version?: number) => {
    const e = read().find((x) => x.id === id);
    if (!e || (version !== undefined && e.version !== version)) throw Error("Conflito de versão.");
    return e;
  };
  type Guardado = InventarioDeNpc & { noteId: string; operacoes: string[] };
  const invs = () => parse<Guardado>(key + ":npcinv");
  const lerInv = (noteId: string) => { const g = invs().find((x) => x.noteId === noteId); return g ? { items: g.items, coins: g.coins, version: g.version, operacoes: g.operacoes } : { items: [], coins: {}, version: 0, operacoes: [] as string[] }; };
  const gravarInv = (noteId: string, v: InventarioDeNpc, operacoes: string[]) => { store(key + ":npcinv", [...invs().filter((x) => x.noteId !== noteId), { noteId, ...v, operacoes }]); return { items: v.items, coins: v.coins, version: v.version, operacoes }; };
  const depositosDemo = () => parse<Deposito>(key + ":depositos");
  type Alvo = { item?: string; moeda?: string };
  const conferirSaldo = (atual: InventarioDeNpc, alvo: Alvo, quantidade: number) => {
    const tem = alvo.item ? atual.items.find((x) => x.id === alvo.item)?.quantity ?? 0 : (atual.coins as Record<string, number>)[alvo.moeda!] ?? 0;
    if (tem < quantidade) throw Error("O NPC não tem mais essa quantidade. A lista foi atualizada.");
    return tem;
  };
  const retirar = (noteId: string, alvo: Alvo, quantidade: number, operacao: string) => {
    const atual = lerInv(noteId);
    if (atual.operacoes.includes(operacao)) return atual;
    const tem = conferirSaldo(atual, alvo, quantidade);
    const items = alvo.item ? atual.items.flatMap((x) => (x.id !== alvo.item ? [x] : x.quantity === quantidade ? [] : [{ ...x, quantity: x.quantity - quantidade }])) : atual.items;
    const coins = alvo.item ? atual.coins : { ...atual.coins, [alvo.moeda!]: tem - quantidade };
    return gravarInv(noteId, { items, coins, version: atual.version + 1 }, [...atual.operacoes, operacao]);
  };
  const api:CodexApi = {
    edicaoAtomica: async()=>true,
    identidade: async()=>true,
    compendio: async()=>true,
    conhecimentoDeCriaturas: async()=>true,
    itens: async()=>true,
    documentos: async (cid) => { scope(cid); const guardados = invs(); return read().filter((e) => e.category === "discovery" && ehDocumento(e.fields?.type) && (master || e.visible)).map((e) => {
      const holders = guardados.filter((g) => g.items.some((i) => !!e.objectInstance && i.objectId === e.objectInstance)).map((g) => g.noteId);
      return { entryId: e.id, objectId: e.objectInstance, definitionId: e.objectDefinitionId, title: e.title, type: e.fields!.type!, content: e.description, released: e.visible, holders: master ? holders : [],
        owner: holders.length ? read().find((x) => x.id === holders[0])?.title ?? "outro personagem" : undefined, coverType: e.coverType, coverItem: e.coverItem, people: { author: e.fields?.author, recipient: e.fields?.recipient } };
    }); },
    liberarDocumento: async (cid, id, liberado) => { check(); scope(cid); const old = find(id); store(key, read().map((x) => (x.id === id ? { ...old, visible: liberado, registered: old.registered || liberado, revealed: liberado ? ["author", "context", "creator", "description", "image", "name", "origin", "purpose", "recipient", "type"] : [], version: old.version + 1 } : x))); announce(id); },
    // só os inventários de NPC: a demonstração não move itens entre fichas de jogador
    moverObjeto: async (cid, id, destino) => { check(); scope(cid); const e = find(id); if (!e.objectDefinitionId) throw Error("Sem exemplar."); const marca = e.objectInstance ?? crypto.randomUUID();
      store(key, read().map((x) => (x.id === id ? { ...x, objectInstance: marca } : x)));
      for (const g of invs()) if (g.items.some((i) => i.objectId === marca)) gravarInv(g.noteId, { items: g.items.filter((i) => i.objectId !== marca), coins: g.coins, version: g.version + 1 }, g.operacoes);
      const alvo = lerInv(destino); gravarInv(destino, { items: [...alvo.items, { id: crypto.randomUUID(), itemId: e.objectDefinitionId, quantity: 1, equipped: false, objectId: marca }], coins: alvo.coins, version: alvo.version + 1 }, alvo.operacoes); },
    salvarDescoberta: async (cid, id, version, data, extra) => {
      check(); scope(cid);
      const nid = await api.save(cid, id, version, data);
      if (extra.object && !read().find((x) => x.id === nid)?.objectDefinitionId) {
        await api.saveDefinition!(cid, { kind: "item", definitionId: extra.object.definitionId, baseId: extra.object.baseId, version: 0, data: { definition: extra.object.definition } }, extra.object.sheet);
        store(key, read().map((x) => (x.id === nid ? { ...x, objectDefinitionId: extra.object!.definitionId, objectInstance: crypto.randomUUID() } : x)));
      }
      for (const campo of ["coverType", "coverItem", "coverPath"] as const) if (campo in extra) store(key, read().map((x) => (x.id === nid ? { ...x, [campo]: extra[campo] ?? undefined } : x)));
      for (const [papel, alvo] of Object.entries(extra.people ?? {})) {
        store(key + ":links", links().filter((l) => !(l.source === nid && l.kind === papel && l.target !== alvo)));
        if (alvo && !links().some((l) => l.source === nid && l.kind === papel)) await api.link(cid, nid, alvo, { kind: papel, label: papel === "author" ? "Escrito por" : papel === "recipient" ? "Endereçado a" : "Criado por", inverse: papel === "author" ? "Escreveu" : papel === "recipient" ? "Destinatário de" : "Criou" });
      }
      return nid;
    },
    objetos: async (cid) => { scope(cid); return read().filter((e) => e.objectDefinitionId && (master || e.visible)).map((e) => ({ objectId: e.objectInstance, definitionId: e.objectDefinitionId, entryId: e.id, title: master ? e.title : publicTitle(e), type: master || e.revealed.includes("type") ? e.fields?.type : undefined, coverType: e.coverType, coverItem: master ? e.coverItem : undefined })); },
    imagensPadrao: async (cid) => { scope(cid); return Object.fromEntries(parse<[string, string]>(key + ":imagens")); },
    definirImagemPadrao: async (cid, tipo, imagem) => { check(); scope(cid); const atuais = parse<[string, string]>(key + ":imagens").filter(([t]) => tipo !== null && t !== tipo); store(key + ":imagens", imagem ? [...atuais, ...(tipo ? [tipo] : TIPOS_DESCOBERTA).map((t) => [t, imagem] as [string, string])] : atuais); },
    // galeria de imagens por tipo (0034)
    bancoDeGalerias: async () => true,
    adicionarAGaleria: async (cid, tipo, nome, imagem, padrao) => {
      check(); scope(cid);
      const id = crypto.randomUUID(), todas = parse<ImagemDaGaleria>(key + ":galeria");
      store(key + ":galeria", [...todas.map((g) => (padrao && g.tipo === tipo ? { ...g, isDefault: false } : g)), { id, tipo, name: nome, image: imagem, isDefault: padrao }]);
      if (padrao) store(key + ":imagens", [...parse<[string, string]>(key + ":imagens").filter(([t]) => t !== tipo), [tipo, imagem]]);
    },
    padraoDaGaleria: async (cid, tipo, id) => {
      check(); scope(cid);
      const todas = parse<ImagemDaGaleria>(key + ":galeria").map((g) => (g.tipo === tipo ? { ...g, isDefault: g.id === id } : g)), nova = todas.find((g) => g.id === id);
      store(key + ":galeria", todas);
      store(key + ":imagens", [...parse<[string, string]>(key + ":imagens").filter(([t]) => t !== tipo), ...(nova ? [[tipo, nova.image]] : [])]);
    },
    // galeria de imagens por item (0035) guardada no navegador; o jogador só lê a imagem que pede, nunca a lista
    bancoDeGaleriasDeItens: async () => true,
    galeria: async (cid) => { check(); scope(cid); return parse<ImagemDaGaleria>(key + ":galeria"); },
    adicionarImagemDeItem: async (cid, itemId, nome, imagem, padrao) => {
      check(); scope(cid);
      const id = crypto.randomUUID(), todas = parse<ImagemDaGaleria>(key + ":galeria");
      store(key + ":galeria", [...todas.map((g) => (padrao && g.itemId === itemId ? { ...g, isDefault: false } : g)), { id, tipo: "Item", itemId, name: nome, image: imagem, isDefault: padrao }]);
      return id;
    },
    padraoDeItem: async (cid, itemId, id) => { check(); scope(cid); store(key + ":galeria", parse<ImagemDaGaleria>(key + ":galeria").map((g) => (g.itemId === itemId ? { ...g, isDefault: g.id === id } : g))); },
    renomearNaGaleria: async (cid, id, nome) => { check(); scope(cid); store(key + ":galeria", parse<ImagemDaGaleria>(key + ":galeria").map((g) => (g.id === id ? { ...g, name: nome } : g))); },
    removerDaGaleria: async (cid, id) => { check(); scope(cid); store(key + ":galeria", parse<ImagemDaGaleria>(key + ":galeria").filter((g) => g.id !== id)); },
    imagensDeItens: async (cid, itens, ids) => { scope(cid); return parse<ImagemDaGaleria>(key + ":galeria").filter((g) => ids.includes(g.id) || (g.isDefault && g.itemId && itens.includes(g.itemId))).map((g) => ({ id: g.id, ...(g.isDefault && g.itemId && itens.includes(g.itemId) ? { itemId: g.itemId } : {}), image: g.image })); },
    // sem fichas de jogador na demonstração: só a linha do encontro é marcada (a movimentação real é do servidor)
    distribuirLoot: async (cid, p) => {
      check(); scope(cid);
      if (!encontros) throw Error("Este encontro não está salvo na campanha. Nada foi movido.");
      const linha = await encontros.carregar(cid);
      if (!linha.ok) throw Error(linha.mensagem);
      const salvo = await encontros.salvar(cid, linha.data.valor.map((e) => (e.id !== p.encontroId || !e.atual ? e : { ...e, atual: { ...e.atual, loot: e.atual.loot?.map((l) => (l.id === p.linhaId ? { ...l, encontrado: true, coletada: Math.max(l.coletada, l.distribuida + p.quantidade), distribuida: l.distribuida + p.quantidade, entregue: (l.entregue ?? 0) + p.quantidade } : l)) } })), p.versao);
      if (!salvo.ok) throw Error(salvo.mensagem);
      return { encounterVersion: salvo.data.versao };
    },
    itensConhecidos: async (cid) => { scope(cid); return parse<string>(key + ":conhecidos"); },
    definirItemConhecido: async (cid, id, conhecido) => { check(); scope(cid); const outros = parse<string>(key + ":conhecidos").filter((x) => x !== id); store(key + ":conhecidos", conhecido ? [...outros, id] : outros); },
    definirObjeto: async (cid, id, version, definitionId) => { check(); scope(cid); const old = find(id, version); store(key, read().map((x) => (x.id === id ? { ...old, objectDefinitionId: definitionId ?? undefined, version: version + 1 } : x))); },
    vincularDiario: async (cid, entryId, diaryId, ligado) => {
      check(); scope(cid); find(entryId);
      const outros = parse<{ entryId: string; diaryId: string }>(key + ":diario").filter((v) => v.entryId !== entryId || v.diaryId !== diaryId);
      store(key + ":diario", ligado ? [...outros, { entryId, diaryId }] : outros);
    },
    // a demonstração não conhece a visibilidade dos registros do Diário: a regra completa é do servidor
    vinculosDeDiario: async (cid) => { scope(cid); return parse<{ entryId: string; diaryId: string }>(key + ":diario").flatMap((v) => { const e = read().find((x) => x.id === v.entryId); return e && (master || e.visible) ? [{ ...v, entryTitle: master ? e.title : publicTitle(e), diaryTitle: "Registro do Diário" }] : []; }); },
    // depósitos (0033) da demonstração: uma lista só; o NPC e o local leem as mesmas linhas. Sem fichas de jogador, o comprador é um NPC.
    bancoDeComercio: async () => true,
    depositos: async (cid, noteId, locationId) => { scope(cid); check(); return depositosDemo().filter((d) => (locationId ? d.locationId === locationId : d.noteId === noteId)); },
    inventarioDosLocais: async () => master,
    locaisDoInicio: async (cid) => { scope(cid); try { return JSON.parse(localStorage.getItem(key + ":inicio") ?? "[]"); } catch { return []; } },
    locaisDoInicioGravar: async (cid, ids) => { scope(cid); localStorage.setItem(key + ":inicio", JSON.stringify(ids)); },
    fixadosListar: async (cid) => { scope(cid); try { return JSON.parse(localStorage.getItem(key + ":pins") ?? "{}"); } catch { return {}; } },
    fixadosGravar: async (cid, secao, ids) => { scope(cid); const atual = JSON.parse(localStorage.getItem(key + ":pins") ?? "{}"); localStorage.setItem(key + ":pins", JSON.stringify({ ...atual, [secao]: ids })); },
    gruposDeNpcs: async (cid) => { scope(cid); const todos = read(); return parse<GrupoDeNpcs>(key + ":grupos").flatMap((g) => {
      if (master) return [g];
      const membros = g.members.filter((id) => todos.some((e) => e.id === id && e.visible && e.category === "npc"));
      return g.visibility === "jogadores" && membros.length ? [{ ...g, members: membros }] : [];
    }); },
    salvarGrupoDeNpcs: async (cid, id, nome, visibilidade) => { scope(cid); check(); const lista = parse<GrupoDeNpcs>(key + ":grupos"), n = nome.trim();
      if (!n || n.length > 60) throw Error("nome_invalido");
      if (lista.some((g) => g.id !== id && g.name.trim().toLowerCase() === n.toLowerCase())) throw Error("nome_repetido");
      if (id) { const g = lista.find((x) => x.id === id); if (!g) throw Error("grupo_inexistente"); g.name = n; g.visibility = visibilidade; store(key + ":grupos", lista); return id; }
      const novo = { id: crypto.randomUUID(), name: n, visibility: visibilidade, members: [] as string[] }; store(key + ":grupos", [...lista, novo]); return novo.id; },
    excluirGrupoDeNpcs: async (cid, id) => { scope(cid); check(); store(key + ":grupos", parse<GrupoDeNpcs>(key + ":grupos").filter((g) => g.id !== id)); },
    ordenarGruposDeNpcs: async (cid, ids) => { scope(cid); check(); const lista = parse<GrupoDeNpcs>(key + ":grupos"); store(key + ":grupos", [...ids.flatMap((i) => lista.find((g) => g.id === i) ?? []), ...lista.filter((g) => !ids.includes(g.id))]); },
    integrantesDoGrupo: async (cid, id, npcs) => { scope(cid); check(); const lista = parse<GrupoDeNpcs>(key + ":grupos"), g = lista.find((x) => x.id === id); if (!g) throw Error("grupo_inexistente");
      g.members = [...new Set(npcs)]; store(key + ":grupos", lista); },
    todosOsDepositos: async (cid) => { scope(cid); check(); return depositosDemo(); },
    armazenamentos: async () => true,
    vincularDeposito: async (cid, id, noteId, locationId) => {
      check(); scope(cid);
      if (!depositosDemo().some((x) => x.id === id)) throw Error("Este armazenamento não existe mais.");
      store(key + ":depositos", depositosDemo().map((x) => (x.id === id ? { ...x, noteId, locationId, version: x.version + 1 } : x)));
    },
    coletarDoDeposito: async (cid, id, alvo, quantidade, operacao, encontro) => {
      check(); scope(cid);
      if (!encontros) throw Error("Este encontro não está salvo na campanha. Nada foi retirado.");
      const linha = await encontros.carregar(cid);
      if (!linha.ok) throw Error(linha.mensagem);
      const d = depositosDemo().find((x) => x.id === id);
      if (!d) throw Error("Este armazenamento não existe mais.");
      if (linha.data.valor.some((e) => (e.recompensas ?? []).some((r) => r.id === operacao))) return { items: d.items, coins: d.coins, version: d.version, encounterVersion: linha.data.versao };
      if (linha.data.versao !== encontro.versao) throw Error("Os encontros mudaram em outra sessão. Nada foi retirado; recarregue e colete de novo.");
      if (!linha.data.valor.some((e) => e.id === encontro.id)) throw Error("Este encontro não está salvo na campanha. Nada foi retirado.");
      const item = d.items.find((i) => i.id === alvo.item), coins = { ...d.coins } as Record<string, number>;
      let items = d.items;
      if (alvo.item) {
        if (!item || item.quantity < quantidade) throw Error("O item mudou. Nada foi alterado.");
        items = d.items.flatMap((i) => (i.id !== item.id ? [i] : i.quantity > quantidade ? [{ ...i, quantity: i.quantity - quantidade }] : []));
      } else {
        if (!alvo.moeda || (coins[alvo.moeda] ?? 0) < quantidade) throw Error("Moedas insuficientes. Nada foi alterado.");
        coins[alvo.moeda] -= quantidade;
      }
      const moeda: "cp" | "sp" | "gp" | undefined = alvo.moeda === "cp" || alvo.moeda === "sp" || alvo.moeda === "gp" ? alvo.moeda : undefined;
      const premio = { id: operacao, nome: (item?.customName || encontro.nome || alvo.moeda || "item").slice(0, 80), quantidade, ...(item ? { itemId: item.itemId } : {}), ...(moeda ? { moeda } : {}), descricao: `Coletado de ${d.name}`.slice(0, 300) };
      const salvo = await encontros.salvar(cid, linha.data.valor.map((e) => (e.id === encontro.id ? { ...e, recompensas: [...(e.recompensas ?? []), premio] } : e)), linha.data.versao);
      if (!salvo.ok) throw Error(`${salvo.mensagem} Nada foi retirado do recipiente.`);
      store(key + ":depositos", depositosDemo().map((x) => (x.id === id ? { ...x, items, coins, prices: Object.fromEntries(Object.entries(x.prices).filter(([k]) => items.some((i) => i.id === k))), version: x.version + 1 } : x)));
      return { items, coins, version: d.version + 1, encounterVersion: salvo.data.versao };
    },
    imagemDoDeposito: async (cid, id, imagem) => { check(); scope(cid); store(key + ":depositos", depositosDemo().map((x) => (x.id === id ? { ...x, image: imagem } : x))); },
    salvarDeposito: async (cid, id, noteId, d) => {
      check(); scope(cid);
      const todos = depositosDemo(), atual = todos.find((x) => x.id === id);
      const novoDep = { ...atual, id: id ?? crypto.randomUUID(), noteId, name: d.nome, kind: d.tipo, locationId: d.local, items: atual?.items ?? [], coins: atual?.coins ?? {}, prices: atual?.prices ?? {}, image: atual?.image ?? null, version: (atual?.version ?? 0) + 1 };
      store(key + ":depositos", [...todos.filter((x) => x.id !== id), novoDep]);
      return novoDep.id;
    },
    conteudoDoDeposito: async (cid, d, items, prices) => {
      check(); scope(cid);
      const atual = depositosDemo().find((x) => x.id === d.id);
      if (!atual || atual.version !== d.version) throw Error("Outra sessão alterou este comércio ou recipiente. Nada foi alterado.");
      store(key + ":depositos", depositosDemo().map((x) => (x.id === d.id ? { ...x, items, prices, coins: d.coins, version: x.version + 1 } : x)));
    },
    excluirDeposito: async (cid, id) => { check(); scope(cid); store(key + ":depositos", depositosDemo().filter((x) => x.id !== id)); },
    // Procura na demonstração: mesma resposta do servidor (0104) sobre os inventários locais.
    procuraDeItens: async () => true,
    procurarItem: async (cid, itemId) => {
      check(); scope(cid);
      const soma = (itens: { itemId?: string; quantity: number }[]) => itens.filter((i) => i.itemId === itemId).reduce((n, i) => n + i.quantity, 0);
      const titulo = (id: string | null | undefined) => (id ? read().find((x) => x.id === id)?.title ?? null : null);
      const deps = depositosDemo().filter((d) => d.items.some((i) => i.itemId === itemId)).map((d) => ({ tipo: d.kind === "estoque" ? "comercio" : "recipiente", id: d.id, nome: d.name, dono: titulo(d.noteId), local: titulo(d.locationId), localId: d.locationId ?? null, quantidade: soma(d.items), ilimitado: d.items.some((i) => i.itemId === itemId && (d.unlimited ?? []).includes(i.id)),
        preco: (d.prices as Record<string, unknown> | undefined)?.[d.items.find((i) => i.itemId === itemId)?.id ?? ""] ?? null }));
      const pessoas = invs().filter((g) => soma(g.items) > 0).map((g) => ({ tipo: "personagem", id: g.noteId, nome: titulo(g.noteId) ?? "Personagem", quantidade: soma(g.items) }));
      return [...deps, ...pessoas];
    },
    // Fabricação na demonstração: mesma regra do servidor (0103) sobre os inventários locais; só para exercitar a interface.
    fabricacao: async () => true,
    fabricar: async (cid, personagem, ingredientes, produto, operacao) => {
      check(); scope(cid);
      const atual = lerInv(personagem); if (atual.operacoes.includes(operacao)) return;
      let itens = atual.items.map((i) => ({ ...i }));
      for (const ing of ingredientes) {
        let falta = ing.quantidade;
        for (const i of itens) { if (!falta) break; if (i.itemId !== ing.itemId || i.equipped) continue; const tira = Math.min(i.quantity, falta); i.quantity -= tira; falta -= tira; }
        if (falta) throw Error("O personagem não tem todos os ingredientes (itens equipados não contam). Nada foi gasto.");
      }
      itens = [...itens.filter((i) => i.quantity > 0), { id: crypto.randomUUID(), itemId: produto.itemId, quantity: produto.quantidade, equipped: false }];
      gravarInv(personagem, { items: itens, coins: atual.coins, version: atual.version + 1 }, [...atual.operacoes, operacao]);
    },
    guardador: async (cid, id) => { check(); scope(cid); const d = depositosDemo().find((x) => x.id === id); return d ? { items: d.items, coins: d.coins } : { items: lerInv(id).items, coins: lerInv(id).coins }; },
    negociar: async (cid, n) => {
      check(); scope(cid);
      const ler = (id: string) => { const d = depositosDemo().find((x) => x.id === id); return d ? { items: d.items, coins: d.coins as Record<string, number>, prices: d.prices, dep: true } : { ...lerInv(id), coins: lerInv(id).coins as Record<string, number>, prices: {}, dep: false }; };
      const de = ler(n.de), para = ler(n.para), item = de.items.find((i) => i.id === n.item);
      const ilimitado=depositosDemo().find(d=>d.id===n.de)?.unlimited?.includes(n.item);
      if(ilimitado&&(!n.preco||n.preco.v<=0))throw Error('Mercadoria ilimitada exige pagamento.');
      if (!item || (!ilimitado&&item.quantity < n.quantidade)) throw Error("O item mudou. Nada foi alterado.");
      const moedasDe = { ...de.coins }, moedasPara = { ...para.coins };
      if (n.preco) { const total = n.preco.v * n.quantidade; if ((moedasPara[n.preco.u] ?? 0) < total) throw Error("Moedas insuficientes. Nada foi alterado."); moedasPara[n.preco.u] -= total; moedasDe[n.preco.u] = (moedasDe[n.preco.u] ?? 0) + total; }
      const restante = ilimitado?de.items:de.items.flatMap((i) => (i.id !== item.id ? [i] : i.quantity > n.quantidade ? [{ ...i, quantity: i.quantity - n.quantidade }] : []));
      const igual = !item.objectId && para.items.find((i) => !i.objectId && i.itemId === item.itemId && i.baseItemId === item.baseItemId && i.customName === item.customName && i.imageId === item.imageId && JSON.stringify([(i as { proprio?: unknown }).proprio, i.description]) === JSON.stringify([(item as { proprio?: unknown }).proprio, item.description]));
      const recebido = igual ? para.items.map((i) => (i === igual ? { ...i, quantity: i.quantity + n.quantidade } : i)) : [...para.items, { ...item, id: crypto.randomUUID(), quantity: n.quantidade, equipped: false }];
      const gravar = (id: string, e: ReturnType<typeof ler>, items: typeof restante, coins: Record<string, number>) => {
        if (e.dep) store(key + ":depositos", depositosDemo().map((x) => (x.id === id ? { ...x, items, coins, prices: Object.fromEntries(Object.entries(x.prices).filter(([k]) => items.some((i) => i.id === k))), version: x.version + 1 } : x)));
        else { const a = lerInv(id); gravarInv(id, { items, coins, version: a.version + 1 }, a.operacoes); }
      };
      gravar(n.de, de, restante, moedasDe); gravar(n.para, para, recebido, moedasPara);
    },
    movimentacao: async () => true,
    negociarEmLote: async (cid, l) => {
      check(); scope(cid);
      // tudo ou nada: confere o lote inteiro antes de mover a primeira linha
      const ler = (id: string) => { const d = depositosDemo().find((x) => x.id === id); return d ? { items: d.items, coins: d.coins as Record<string, number> } : { items: lerInv(id).items, coins: lerInv(id).coins as Record<string, number> }; };
      const de = ler(l.de), para = ler(l.para), gasto: Record<string, number> = {};
      if (new Set(l.linhas.map((x) => x.item)).size !== l.linhas.length || !l.linhas.length) throw Error("Operação inválida. Nada foi alterado.");
      for (const x of l.linhas) {
        const item = de.items.find((i) => i.id === x.item);
        if (!item || (!depositosDemo().find(d=>d.id===l.de)?.unlimited?.includes(x.item)&&item.quantity < x.quantidade)) throw Error("Não há essa quantidade. Nada foi alterado.");
        if (l.pagar && x.preco) gasto[x.preco.u] = (gasto[x.preco.u] ?? 0) + x.preco.v * x.quantidade;
      }
      for (const [u, v] of Object.entries(gasto)) if ((para.coins[u] ?? 0) < v) throw Error("Quem recebe não tem moedas suficientes. Nada foi alterado.");
      for (const x of l.linhas) await api.negociar!(cid, { de: l.de, para: l.para, item: x.item, quantidade: x.quantidade, preco: l.pagar && x.preco && x.preco.v > 0 ? x.preco : null }, crypto.randomUUID());
    },
    distribuirLote: async (cid, p) => {
      check(); scope(cid);
      if (!encontros) throw Error("Este encontro não está salvo na campanha. Nada foi movido.");
      const linha = await encontros.carregar(cid);
      if (!linha.ok) throw Error(linha.mensagem);
      // tudo ou nada: o total pedido de cada linha precisa caber no que resta
      const pedido: Record<string, number> = {};
      for (const e of p.entradas) pedido[e.linhaId] = (pedido[e.linhaId] ?? 0) + e.quantidade;
      const loot = linha.data.valor.find((e) => e.id === p.encontroId)?.atual?.loot ?? [];
      for (const [id, q] of Object.entries(pedido)) { const l = loot.find((x) => x.id === id); if (!l || q > l.quantidade - l.distribuida) throw Error("Não há mais essa quantidade neste loot. Nada foi movido."); }
      let versao = p.versao, ultima = { encounterVersion: linha.data.versao };
      for (const e of p.entradas) { ultima = await api.distribuirLoot!(cid, { encontroId: p.encontroId, linhaId: e.linhaId, destino: e.destino, quantidade: e.quantidade, mask: e.mask, operacao: e.operacao, versao }); versao = ultima.encounterVersion; }
      return ultima;
    },
    coletarLoteDoDeposito: async (cid, id, entradas, encontro) => {
      check(); scope(cid);
      const d = depositosDemo().find((x) => x.id === id);
      if (!d) throw Error("Este armazenamento não existe mais.");
      for (const e of entradas) {
        const tem = e.item ? d.items.find((i) => i.id === e.item)?.quantity ?? 0 : (d.coins as Record<string, number>)[e.moeda ?? ""] ?? 0;
        if (tem < e.quantidade) throw Error("Não há essa quantidade. Nada foi alterado.");
      }
      let versao = encontro.versao, ultima = await api.coletarDoDeposito!(cid, id, entradas[0].item ? { item: entradas[0].item } : { moeda: entradas[0].moeda }, entradas[0].quantidade, entradas[0].operacao, { ...encontro, versao, nome: entradas[0].nome });
      for (const e of entradas.slice(1)) { versao = ultima.encounterVersion; ultima = await api.coletarDoDeposito!(cid, id, e.item ? { item: e.item } : { moeda: e.moeda }, e.quantidade, e.operacao, { ...encontro, versao, nome: e.nome }); }
      return ultima;
    },
    // distribuição por origens (0043) simulada: tira do recipiente persistente e marca a linha; a entrega a fichas é do servidor real
    distribuirRecipientes: async () => true,
    inventarioDeLocalEmEncontros: async () => true,
    distribuirOrigens: async (cid, p) => {
      check(); scope(cid);
      if (!encontros) throw Error("Este encontro não está salvo na campanha. Nada foi movido.");
      const linha = await encontros.carregar(cid);
      if (!linha.ok) throw Error(linha.mensagem);
      if (linha.data.versao !== p.versao) throw Error("Os encontros mudaram em outra sessão. Nada foi movido; recarregue e distribua de novo.");
      const enc = linha.data.valor.find((e) => e.id === p.encontroId);
      if (!enc?.atual) throw Error("Este encontro ainda não tem estado atual. Nada foi movido.");
      let loot = [...(enc.atual.loot ?? [])];
      const dep = new Map(depositosDemo().map((d) => [d.id, { ...d, items: [...d.items], coins: { ...d.coins } as Record<string, number> }]));
      for (const e of p.entradas) {
        const o = e.origemPersistente;
        if (o) {
          const d = dep.get(o.id); if (!d) throw Error("Este armazenamento não existe mais.");
          if (o.item) { const i = d.items.find((x) => x.id === o.item); if (!i || i.quantity < e.quantidade) throw Error("O item mudou. Nada foi movido."); d.items = d.items.flatMap((x) => (x.id !== i.id ? [x] : x.quantity > e.quantidade ? [{ ...x, quantity: x.quantity - e.quantidade }] : [])); }
          else { if ((d.coins[o.moeda!] ?? 0) < e.quantidade) throw Error("Moedas insuficientes. Nada foi movido."); d.coins[o.moeda!] -= e.quantidade; }
          loot = [...loot, { id: `s:${o.id}|${e.operacao}`, lootId: e.operacao, origem: { tipo: "recompensa", armazenamentoId: o.id, nome: d.name }, nome: o.nome, quantidade: e.quantidade, coletada: e.quantidade, distribuida: e.quantidade, entregue: e.quantidade, encontrado: true, ...(o.moeda ? { moeda: o.moeda } : {}) } as never];
        } else {
          const l = loot.find((x) => x.id === e.linhaId); if (!l || e.quantidade > l.quantidade - l.distribuida) throw Error("Não há mais essa quantidade neste loot. Nada foi movido.");
          loot = loot.map((x) => (x.id === l.id ? { ...x, encontrado: true, coletada: Math.max(x.coletada, x.distribuida + e.quantidade), distribuida: x.distribuida + e.quantidade, entregue: (x.entregue ?? 0) + e.quantidade } : x));
        }
      }
      const salvo = await encontros.salvar(cid, linha.data.valor.map((x) => (x.id === p.encontroId ? { ...x, atual: { ...x.atual!, loot } } : x)), p.versao);
      if (!salvo.ok) throw Error(salvo.mensagem);
      store(key + ":depositos", depositosDemo().map((d) => { const n = dep.get(d.id)!; return { ...n, version: d.version + 1, prices: Object.fromEntries(Object.entries(d.prices).filter(([k]) => n.items.some((i) => i.id === k))) }; }));
      return { encounterVersion: salvo.data.versao };
    },
    inventarioNpc: async()=>true,
    lerInventarioNpc: async (cid, noteId) => { check(); scope(cid); return lerInv(noteId); },
    salvarInventarioNpc: async (cid, noteId, version, items, coins) => {
      check(); scope(cid);
      const atual = lerInv(noteId);
      if (atual.version !== version) throw Error("Outra sessão alterou este registro. Recarregue antes de salvar.");
      return gravarInv(noteId, { items, coins, version: version + 1 }, atual.operacoes);
    },
    retirarDoNpc: async (cid, noteId, alvo, quantidade, operacao, personagem) => {
      check(); scope(cid);
      if (!personagem) throw Error("Operação inválida.");
      return retirar(noteId, alvo, quantidade, operacao);
    },
    coletarDoNpc: async (cid, noteId, alvo, quantidade, operacao, encontro) => {
      check(); scope(cid);
      if (!encontros) throw Error("Este encontro não está salvo na campanha. Nada foi retirado.");
      const linha = await encontros.carregar(cid);
      if (!linha.ok) throw Error(linha.mensagem);
      if (lerInv(noteId).operacoes.includes(operacao)) return { ...lerInv(noteId), encounterVersion: linha.data.versao };
      if (linha.data.versao !== encontro.versao) throw Error("Os encontros mudaram em outra sessão. Nada foi retirado; recarregue e colete de novo.");
      if (!linha.data.valor.some((e) => e.id === encontro.id)) throw Error("Este encontro não está salvo na campanha. Nada foi retirado.");
      const antes = lerInv(noteId), item = antes.items.find((i) => i.id === alvo.item);
      conferirSaldo(antes, alvo, quantidade);
      const moeda: "cp" | "sp" | "gp" | undefined = alvo.moeda === "cp" || alvo.moeda === "sp" || alvo.moeda === "gp" ? alvo.moeda : undefined;
      const premio = { id: operacao, nome: (item?.customName || encontro.nome || alvo.moeda || "item").slice(0, 80), quantidade, ...(item ? { itemId: item.itemId } : {}), ...(item?.objectId ? { descobertaId: read().find((x) => x.objectInstance === item.objectId)?.id } : {}), ...(moeda ? { moeda } : {}), descricao: `Coletado de ${(() => { const e = read().find((x) => x.id === noteId); return e ? publicTitle(e) : "um NPC"; })()}`.slice(0, 300) };
      // primeiro o encontro: se ele não gravar, nada sai do NPC
      const salvo = await encontros.salvar(cid, linha.data.valor.map((e) => (e.id === encontro.id ? { ...e, recompensas: [...(e.recompensas ?? []), premio] } : e)), linha.data.versao);
      if (!salvo.ok) throw Error(`${salvo.mensagem} Nada foi retirado do NPC.`);
      return { ...retirar(noteId, alvo, quantidade, operacao), encounterVersion: salvo.data.versao };
    },
    lugares: async (cid, personagem) => { scope(cid); return links().filter((l) => l.source === personagem && (l.kind === "originates" || l.kind === "resident") && (master || l.byOwner || l.revealed))
      .map((l) => { const alvo = read().find((x) => x.id === l.target); return { kind: l.kind as "originates" | "resident", locationId: l.target, title: alvo && (master ? alvo.title : alvo.visible ? publicTitle(alvo) : undefined) }; }); },
    definirLugar: async (cid, personagem, kind, local) => {
      scope(cid);
      if (local) { const alvo = read().find((x) => x.id === local && x.category === "location"); if (!alvo || (!master && !alvo.visible)) throw Error("Este local não está disponível para você."); }
      const restantes = links().filter((l) => !(l.source === personagem && l.kind === kind && (master || l.byOwner) && l.target !== local));
      if (local && !restantes.some((l) => l.source === personagem && l.kind === kind && l.target === local))
        restantes.push({ id: crypto.randomUUID(), source: personagem, target: local, kind, label: kind === "resident" ? "Reside em" : "Nasceu em", inverse: kind === "resident" ? "Habitante" : "Natural do local", revealed: false, byOwner: !master });
      store(key + ":links", restantes);
    },
    salvarEdicao: async(cid,id,version,data,changes)=>{
      check();scope(cid);
      const keys=[key,key+':links',key+':notices'];const before=keys.map(k=>localStorage.getItem(k));
      try {
        const nid=await api.save(cid,id,version,data);
        for(const lid of changes.remover)await api.unlink(cid,lid);
        for(const c of changes.cargos??[])store(key + ":links", links().map((l) => l.id === c.id ? { ...l, role: c.role.trim() || undefined } : l));
        const refs=new Map<string,string>();
        for(const ref of changes.referencias??[]){const existing=read().find(e=>e.category==='item'&&e.definitionId===ref.data.definitionId);refs.set(ref.token,existing?.id??await api.save(cid,null,0,{...ref.data,registered:false}));}
        for(const op of changes.adicionar)await api.link(cid,refs.get(op.source??'')??op.source??nid,refs.get(op.target??'')??op.target??nid,op.relation);
        if(changes.estado){
          const e=read().find(x=>x.id===nid)!;
          if((e.vitalStatus??'vivo')!==changes.estado.anterior)throw Error('conflito_de_versao');
          await api.gravarVida?.(cid,nid,{estado:changes.estado.valor},crypto.randomUUID());
        }
        return nid;
      }catch(e){keys.forEach((k,i)=>{if(before[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,before[i]!);});throw e;}
    },
    links: async (cid, id) => { scope(cid); if (!master && !read().some((x) => x.id === id && x.visible)) throw Error("Sem acesso."); return linksOf(id, !master); },
    link: async (cid, source, target, r) => {
      check(); scope(cid);
      const ls = links(), pair = [source, target].sort().join();
      if (source === target || ls.some((l) => [l.source, l.target].sort().join() === pair && l.kind === r.kind && (r.kind !== "custom" || l.label === r.label))) throw Error("Vínculo já existe.");
      const id = crypto.randomUUID();
      store(key + ":links", [...ls, { id, source, target, kind: r.kind, label: r.label, inverse: r.inverse, revealed: !!r.revealed, ...(r.role?.trim() ? { role: r.role.trim() } : {}) }]);
      if (r.revealed) announce(source);
      return id;
    },
    unlink: async (cid, id) => { check(); scope(cid); store(key + ":links", links().filter((l) => l.id !== id)); },
    feed: async (cid) => {
      scope(cid);
      const all = master ? [] : notices().flatMap((n) => { const e = read().find((x) => x.id === n.entry_id && x.visible); return e ? [{ ...n, title: publicTitle(e), category: publicCategory(e) }] : []; });
      return { items: all.slice(-50).reverse(), unread: all.filter((x) => !x.read_at).length, discoveries: all.filter((x) => !x.read_at && ["item", "discovery"].includes(x.category)).length };
    },
    list: async (cid) => { scope(cid); return read().filter((x) => master || x.visible).map((x) => (master ? asMaster(x) : project(x))); },
    save: async (cid, id, version, data) => {
      check(); scope(cid);
      const xs = read(), old = id ? find(id, version) : undefined;
      if (!id && data.definitionId && xs.some((x) => x.category === data.category && x.definitionId === data.definitionId)) throw Error("Já existe um registro para essa definição.");
      const eid = id ?? crypto.randomUUID();
      store(key, [...xs.filter((x) => x.id !== eid), { ...old, ...data, sheet: old?.category === "monster" && data.sheet ? [...data.sheet, ...(old.sheet ?? []).filter((o) => /^(con|hab)-/.test(o.k) && !data.sheet!.some((n) => n.k === o.k))] : data.sheet ?? old?.sheet, id: eid, version: version + 1, visible: old?.visible ?? false, revealed: old?.revealed ?? [], announced: old?.announced ?? [], registered: !!(old?.registered || (data.registered ?? true)) }]);
      announce(eid);
      return eid;
    },
    reveal: async (cid, id, version, data) => {
      check(); scope(cid);
      const old = find(id, version);
      if (data.links) store(key + ":links", links().map((l) => (l.id in data.links! ? { ...l, revealed: data.links![l.id] } : l)));
      const nivel = !data.level ? old.knowledgeLevel : data.level === "desconhecido" || data.level === "descoberta" ? undefined : data.level;
      store(key, read().map((x) => (x.id === id ? { ...old, knowledgeLevel: nivel, visible: data.visible, revealed: [...data.revealed], sheet: data.sheet ?? old.sheet, registered: old.registered || data.visible, version: version + 1 } : x)));
      announce(id);
    },
    preview: async (cid, id) => { check(); scope(cid); const e = find(id); return e.visible ? { entry: project(e), links: linksOf(id, true) } : { entry: null, links: [] }; },
    remove: async (cid, id, version) => { check(); scope(cid); find(id, version); store(key, read().filter((x) => x.id !== id)); },
    upload: async(cid,id,file)=>{check();scope(cid);const path=`${cid}/${id}/${crypto.randomUUID()}.webp`;const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);});store(key+':uploads',[...parse<[string,string]>(key+':uploads'),[path,data]]);return path;},
    image: async(path)=>{const data=parse<[string,string]>(key+':uploads').find(x=>x[0]===path)?.[1];if(!data)throw Error('Imagem indisponível.');return (await fetch(data)).blob();},
    holders: async () => [],
    definitions: async (cid) => {
      scope(cid);
      const all = parse<LinhaDefinicao>(key + ":definitions");
      return master ? all : all.filter((d) => d.kind === "item" && read().some((e) => e.visible && e.definitionId === d.definitionId && e.category === d.kind && identified(e)));
    },
    bancoDeNpcs: async () => true,
    itensAbertos: async () => true,
    vidas: async (cid) => { scope(cid); return master ? vidas() : []; },
    gravarVida: async (cid, noteId, patch, _operacao, version) => {
      check(); scope(cid);
      const antes = vidas().find(v => v.noteId === noteId);
      if ((patch.pv !== undefined || patch.temp !== undefined || patch.condicoes !== undefined) && version !== (antes?.version ?? 0)) throw Error("Outra sessão alterou este registro. Recarregue antes de salvar.");
      const nova: LinhaVida = { noteId, estado: "vivo", pv: null, temp: 0, condicoes: [], ...antes, ...patch, version: (antes?.version ?? 0) + 1 };
      store(key + ":vida", [...vidas().filter(v => v.noteId !== noteId), nova]);
      return nova;
    },
    // as mesmas regras da 0022: uma ficha por NPC e confirmação para perder a atual (a cópia de 30 dias é só do servidor)
    definirFichaNpc: async (cid, id, version, nova, pedido) => {
      check(); scope(cid);
      const old = find(id, version), propria = "custom-npc-" + id;
      const removida = fichasNpc?.revisao(id) !== undefined ? "personagem" : old.combatDefinitionId === propria ? "criatura" : null;
      if (removida && !pedido.confirmar) throw Error("Confirme a remoção da ficha atual.");
      if (removida === "personagem" && pedido.revisao !== fichasNpc!.revisao(id)) throw Error("A ficha mudou em outra sessão. Recarregue antes de substituir ou remover; nada foi alterado.");
      if (nova?.tipo === "personagem" && !fichasNpc) throw Error("A demonstração sem fichas não cria ficha de personagem.");
      const defs = parse<LinhaDefinicao>(key + ":definitions").filter(d => d.definitionId !== propria);
      store(key + ":definitions", nova?.tipo === "criatura" ? [...defs, { kind: "monster" as const, definitionId: propria, baseId: nova.base, version: 1, data: { definition: nova.definicao } }] : defs);
      // itens e moedas ficam num lugar só: saem com a ficha de personagem para o NPC, ou entram na nova ficha de personagem
      const anterior = fichasNpc?.ler?.(id), guardado = lerInv(id);
      let destino = nova?.tipo === "personagem" ? nova.draft : null;
      if (destino) {
        const juntos = juntarPertences(pertencesDaFicha(destino), anterior ? pertencesDaFicha(anterior) : guardado);
        destino = { ...destino, inventory: juntos.items.map(i => ({ ...i, equipped: !!i.equipped, origin: i.origin === "starting" ? "starting" as const : "acquired" as const })), currency: { cp: 0, sp: 0, gp: 0, ...juntos.coins } };
      }
      fichasNpc?.definir(cid, id, destino);
      if (destino && !anterior) gravarInv(id, { items: [], coins: {}, version: guardado.version + 1 }, guardado.operacoes);
      else if (!destino && anterior) gravarInv(id, { ...juntarPertences(guardado, pertencesDaFicha(anterior)), version: guardado.version + 1 }, guardado.operacoes);
      store(key + ":vida", vidas().map(v => v.noteId === id ? { ...v, pv: null, temp: 0, condicoes: [], version: v.version + 1 } : v));
      store(key, read().map(x => x.id === id ? { ...old, characterSheet: nova?.tipo === "personagem" || undefined, combatDefinitionId: nova?.tipo === "criatura" ? propria : undefined, version: version + 1 } : x));
      return { revision: nova?.tipo === "personagem" ? 1 : undefined };
    },
    setCombatSheet: async (cid, id, version, definitionId) => {
      check(); scope(cid);
      const old = find(id, version);
      store(key, read().map((x) => (x.id === id ? { ...old, combatDefinitionId: definitionId ?? undefined, version: version + 1 } : x)));
    },
    saveDefinition: async (cid, d, sheet, baseName) => {
      check(); scope(cid);
      const all = parse<LinhaDefinicao>(key + ":definitions"), same = (x: LinhaDefinicao) => x.kind === d.kind && x.definitionId === d.definitionId, old = all.find(same);
      if ((old?.version ?? 0) !== d.version) throw Error("Conflito de versão.");
      store(key + ":definitions", [...all.filter((x) => !same(x)), { ...d, version: d.version + 1 }]);
      sync(d.definitionId, sheet, (old?.data.definition as { nome?: string } | undefined)?.nome ?? baseName, (d.data.definition as { nome: string }).nome);
      return d.version + 1;
    },
    removeDefinition: async (cid, kind, id, version, sheet, originalName) => {
      check(); scope(cid);
      const all = parse<LinhaDefinicao>(key + ":definitions"), old = all.find((x) => x.kind === kind && x.definitionId === id);
      if (!old || old.version !== version) throw Error("Conflito de versão.");
      if (id.startsWith("custom-")) { if (read().some((e) => e.definitionId === id)) throw Error("Há uma página da campanha ligada a esta criação."); }
      else sync(id, sheet!, (old.data.definition as { nome: string }).nome, originalName!);
      store(key + ":definitions", all.filter((x) => x !== old));
    },
    seenAll: async (cid,through,signal) => { signal.throwIfAborted();scope(cid);if(!master){const visible=new Set(read().filter(e=>e.visible).map(e=>e.id));store(key+":notices",notices().map(n=>n.id<=through&&!n.read_at&&visible.has(n.entry_id)?{...n,read_at:new Date().toISOString()}:n));} },
    seen: async (id) => { if (!master) store(key + ":notices", notices().map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))); },
  };

  const operacoes=()=>parse<string>(key+':commercial-operations');
  const conferir=(cid:string,d:Deposito)=>{check();scope(cid);const atual=depositosDemo().find(x=>x.id===d.id);if(!atual||atual.version!==d.version)throw Error('Outra sessão alterou este comércio.');return atual;};
  api.entregaComercial = {
    disponivel: async () => true,
    entregar: async (cid, origem, linhas, op, pagamentos = []) => {
      check(); scope(cid);
      if (operacoes().includes(op)) return;
      const d = depositosDemo().find(x => x.id === origem.storage);
      if (!d) throw Error("Estoque indisponível.");
      conferir(cid, { ...d, version: origem.version });
      let estoque = d.items.map(i => ({ ...i }));
      const alterados = new Map<string, ReturnType<typeof lerInv>>();
      const conta = (id: string) => {
        const atual = alterados.get(id) ?? structuredClone(lerInv(id));
        alterados.set(id, atual);
        return atual;
      };
      for (const l of linhas) {
        const destino = conta(l.destino);
        if (l.tipo === "servico" || l.tipo === "levar") {
          const servico = d.services?.find(s => s.id === l.item);
          if (!servico) throw Error("Serviço indisponível.");
          if (l.tipo === "servico") continue;
          const itemId = alimentoDoServico(servico)?.id;
          if (!itemId) throw Error("Serviço sem exemplar.");
          destino.items.push({ id: crypto.randomUUID(), itemId, quantity: l.quantidade, equipped: false, origin: "acquired" });
          continue;
        }
        const item = estoque.find(i => i.id === l.item), ilimitado = d.unlimited?.includes(l.item);
        if (!item || (!ilimitado && item.quantity < l.quantidade)) throw Error("Estoque insuficiente.");
        if (l.tipo !== "consumo") destino.items.push({ ...item, id: crypto.randomUUID(), quantity: l.quantidade, equipped: false });
        if (!ilimitado) {
          item.quantity -= l.quantidade;
          estoque = estoque.filter(i => i.quantity > 0);
        }
      }
      const caixa = d.noteId ? conta(d.noteId).coins : { ...d.coins };
      for (const p of pagamentos) {
        const moeda = MOEDAS.find(m => m.chave === p.moeda)?.chave;
        if (!moeda) throw Error("Moeda inválida.");
        const pagador = conta(p.pagador), saldo = pagador.coins[moeda] ?? 0;
        if (saldo < p.valor) throw Error("Moedas insuficientes na demonstração.");
        pagador.coins[moeda] = saldo - p.valor;
        caixa[moeda] = (caixa[moeda] ?? 0) + p.valor;
      }
      for (const [id, inv] of alterados) gravarInv(id, { ...inv, version: inv.version + 1 }, inv.operacoes);
      store(key+':depositos', depositosDemo().map(x => x.id === d.id ? { ...x, items: estoque, coins: d.noteId ? x.coins : caixa, version: x.version + 1 } : x));
      store(key+':commercial-operations', [...operacoes(), op]);
    },
  };
  // Comércio legado (por ofertas): só existe quando o navegador guarda um exemplo em `:ofertas`; serve para conferir os pontos de entrada antigos.
  type OfertaDemo = { id: string; nome: string; vinculos: string[]; linhas: { origem: string; exemplar: string; valor: number; moeda: 'gp' | 'sp' | 'cp' }[] };
  const ofertasDemo = () => { try { return JSON.parse(localStorage.getItem(key + ':ofertas') ?? '[]') as OfertaDemo[]; } catch { return []; } };
  const somenteLeitura = async (): Promise<never> => { throw Error('Oferta de demonstração: somente consulta.'); };
  if (typeof localStorage !== 'undefined' && ofertasDemo().length) api.comercioPorOfertas = {
    listar: async (cid, registro) => { check(); scope(cid); return ofertasDemo().filter(c => !registro || c.vinculos.includes(registro)).map(c => ({ id: c.id, nome: c.nome, vinculos: c.vinculos, financeiro: null, version: 1 })); },
    inventarios: async (cid, id) => { check(); scope(cid); const c = ofertasDemo().find(x => x.id === id); return depositosDemo().filter(d => d.items.some(i => c?.linhas.some(l => l.exemplar === i.id))).map(d => ({ id: d.id, nome: (d as { nome?: string; name?: string }).name ?? d.kind, itens: d.items.map(i => { const l = c?.linhas.find(x => x.exemplar === i.id); return { exemplar: i, oferta: l ? 'oferta-' + i.id : null, valor: l?.valor ?? null, moeda: l?.moeda ?? null }; }) })); },
    salvar: somenteLeitura, ofertar: somenteLeitura, vender: somenteLeitura,
  };
  api.servicosComerciais={
    disponivel:async()=>true,avancado:async()=>true,
    criar:async(cid,d)=>{check();scope(cid);const id=crypto.randomUUID();store(key+':depositos',[...depositosDemo(),{...d,id,kind:'estoque',coins:{},version:1}]);return id;},
    salvar:async(cid,d,services,unlimited)=>{const atual=conferir(cid,d);store(key+':depositos',depositosDemo().map(x=>x.id===d.id?{...atual,services,unlimited,version:x.version+1}:x));},
    importar:async(cid,d,m)=>{const atual=conferir(cid,d),mesclado=mesclarModelo(atual,m);store(key+':depositos',depositosDemo().map(x=>x.id===d.id?{...atual,...mesclado,version:x.version+1}:x));},
    excluir:async(cid,d)=>{conferir(cid,d);store(key+':depositos',depositosDemo().filter(x=>x.id!==d.id));},
    preparar:async()=>{throw Error('Este comércio de ofertas não tem extensão no ambiente de demonstração.');},
    ilimitado:async()=>{throw Error('Oferta de demonstração indisponível.');},
    excluirComercio:async()=>{throw Error('Oferta de demonstração indisponível.');},
    cobrar:async(cid,d,servico,preco,linhas,op)=>{
      check();scope(cid);if(operacoes().includes(op))return;const atual=conferir(cid,d);
      if(!atual.services?.some(s=>s.id===servico))throw Error('Serviço indisponível.');
      const destinatario=atual.noteId??d.id;if(linhas.some(l=>l.character===destinatario)||new Set(linhas.map(l=>l.character)).size!==linhas.length)throw Error('Destinatários inválidos.');
      const valores=linhas.map(l=>({l,inv:lerInv(l.character),valor:l.quantity*preco.v}));
      if(valores.some(v=>(v.inv.coins[preco.u]??0)<v.valor))throw Error('Moedas insuficientes.');
      for(const {l,inv,valor} of valores)gravarInv(l.character,{...inv,version:inv.version+1,coins:{...inv.coins,[preco.u]:(inv.coins[preco.u]??0)-valor}},inv.operacoes);
      const total=valores.reduce((s,v)=>s+v.valor,0);
      if(atual.noteId){const inv=lerInv(atual.noteId);gravarInv(atual.noteId,{...inv,version:inv.version+1,coins:{...inv.coins,[preco.u]:(inv.coins[preco.u]??0)+total}},inv.operacoes);}
      store(key+':depositos',depositosDemo().map(x=>x.id===d.id?{...x,coins:atual.noteId?x.coins:{...x.coins,[preco.u]:(x.coins[preco.u]??0)+total},version:x.version+1}:x));store(key+':commercial-operations',[...operacoes(),op]);
    },
  };
  return api;
}
