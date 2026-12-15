// Núcleo do conector "Assistente da campanha" (MCP por HTTP, sem estado).
// Independe de plataforma: a função Edge do Supabase (Deno) e os testes (Node) só fornecem `chamar`,
// que executa `assistant_call(chave, ação, argumentos)` no banco. Validação e ficha usam o MESMO código do app.
import { z } from 'zod';
import { monstroSchema, type Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import { itemSchema, type SrdItem } from '../catalogue/item-schema';
import { secoesDoItem, secoesDoMonstro } from '../compendio/ficha';
import { marcacaoParaBlocos } from '../compendio/textoRico';

export type Chamar = (acao: string, args: Record<string, unknown>) => Promise<unknown>;
type Json = Record<string, unknown>;
export const VERSAO_PROTOCOLO = '2025-06-18';

const novoId = () => 'custom-' + crypto.randomUUID();
const monstroEmBranco = (id: string): Monstro => ({
  id, en: 'Custom', nome: '', traduzido: true, tipo: 'humanoid', tamanho: 'medium', nd: 0, xp: 0, tendencia: '', tendenciaEn: '', ca: 10, pv: 1, dadosVida: '1d8',
  deslocamento: { walk: 30 }, atributos: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, percepcaoPassiva: 10, sentidos: {}, idiomas: '',
  defesas: { resistencias: [], imunidades: [], vulnerabilidades: [], condicoes: [], resistenciasTexto: '', imunidadesTexto: '', vulnerabilidadesTexto: '', condicoesTexto: '' },
  ambientes: [], tracos: [], acoes: [], origem: 'srd-2014',
});
const itemEmBranco = (id: string): SrdItem => ({ id, en: 'Custom', nome: '', categoria: 'equipamento', raridade: 'mundano' });
/** Textos de ação/traço: só nome (`n`) e texto (`t`) são obrigatórios para quem escreve. */
const textos = (xs: unknown) => Array.isArray(xs) ? xs.map((x: Json) => ({ en: x?.n, tr: true, ...x })) : xs;

const CAMPOS_PAGINA = ['nickname', 'race', 'age', 'occupation', 'birthplace', 'residence', 'type', 'region', 'inhabitants', 'memberCount', 'history', 'context',
  'personality', 'relationships', 'objectives', 'origin', 'purpose', 'classLevel', 'leadership', 'headquarters', 'appearance', 'habitat', 'behavior', 'diet',
  'capabilities', 'weaknesses', 'defenses', 'strategies', 'rumor', 'knownName'] as const;

const ferramentas = [
  { name: 'ver_campanha', title: 'Ver a campanha',
    description: 'Nome da campanha e tudo o que já existe nela: páginas do Compêndio (NPCs, locais, organizações, monstros, itens) e criações próprias de monstros e itens. Use antes de criar algo, para não duplicar.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'formato_da_ficha', title: 'Formato de monstro ou item',
    description: 'Esquema JSON completo da ficha de monstro (tipo "monster") ou de item (tipo "item") usada pelo app. Consulte antes de criar uma ficha pela primeira vez.',
    inputSchema: { type: 'object', properties: { tipo: { enum: ['monster', 'item'] } }, required: ['tipo'], additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'ler_criacao', title: 'Ler monstro ou item da campanha',
    description: 'Ficha completa de um monstro ou item criado na campanha, com a versão necessária para editá-lo.',
    inputSchema: { type: 'object', properties: { tipo: { enum: ['monster', 'item'] }, definitionId: { type: 'string' } }, required: ['tipo', 'definitionId'], additionalProperties: false },
    annotations: { readOnlyHint: true } },
  { name: 'salvar_monstro', title: 'Criar ou editar monstro',
    description: 'Cria (sem definitionId) ou edita (com definitionId e versao) um monstro próprio da campanha. `ficha` segue o formato de formato_da_ficha("monster"); campos omitidos usam o padrão (humanoide médio, atributos 10). Em `tracos` e `acoes`, cada item precisa só de n (nome) e t (texto). Textos em português. Com registrar=true, cria também a página no Bestiário (só o mestre vê até revelar).',
    inputSchema: { type: 'object', properties: { ficha: { type: 'object' }, definitionId: { type: 'string' }, versao: { type: 'integer' }, registrar: { type: 'boolean' } }, required: ['ficha'], additionalProperties: false } },
  { name: 'salvar_item', title: 'Criar ou editar item',
    description: 'Cria (sem definitionId) ou edita (com definitionId e versao) um item próprio da campanha. `ficha` segue formato_da_ficha("item"); `descricao` é o texto do item. Com registrar=true, cria também a página do item no Compêndio (só o mestre vê até revelar).',
    inputSchema: { type: 'object', properties: { ficha: { type: 'object' }, descricao: { type: 'string' }, definitionId: { type: 'string' }, versao: { type: 'integer' }, registrar: { type: 'boolean' } }, required: ['ficha'], additionalProperties: false } },
  { name: 'ler_pagina', title: 'Ler página do Compêndio',
    description: 'Título, texto, campos e segredo de uma página do Compêndio (por id), com a versão necessária para editá-la.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'salvar_pagina', title: 'Criar ou editar NPC, local ou organização',
    description: 'Cria (sem id) ou edita (com id e versao) uma página do Compêndio: categoria npc, location ou organization. `texto` aceita parágrafos separados por linha em branco e "## " para subtítulo. `campos` aceita: ' + CAMPOS_PAGINA.join(', ') + '. `segredo` só o mestre vê. Páginas novas nascem ocultas para os jogadores.',
    inputSchema: { type: 'object', properties: { categoria: { enum: ['npc', 'location', 'organization'] }, titulo: { type: 'string' }, texto: { type: 'string' },
      campos: { type: 'object', additionalProperties: { type: 'string' } }, segredo: { type: 'string' }, id: { type: 'string' }, versao: { type: 'integer' } }, required: ['categoria', 'titulo'], additionalProperties: false } },
] as const;

const problemas = (e: z.ZodError) => [...new Set(e.issues.map(x => `${x.path.join('.') || '(raiz)'}: ${x.message}`))].slice(0, 12).join('; ');

async function salvarCriacao(chamar: Chamar, tipo: 'monster' | 'item', a: Json) {
  const id = typeof a.definitionId === 'string' ? a.definitionId : novoId();
  const bruta = (a.ficha ?? {}) as Json;
  if (tipo === 'monster') {
    const r = monstroSchema.safeParse({ ...monstroEmBranco(id), ...bruta, tracos: textos(bruta.tracos ?? []), acoes: textos(bruta.acoes ?? []), id });
    if (!r.success) throw Error('Ficha de monstro inválida: ' + problemas(r.error));
    const salvo = await chamar('salvar_criacao', { tipo, definitionId: id, versao: a.versao ?? 0, dados: { definition: r.data }, ficha: secoesDoMonstro(r.data) }) as Json;
    return { ...salvo, nome: r.data.nome, pagina: a.registrar ? await registrar(chamar, tipo, id, r.data.nome, secoesDoMonstro(r.data)) : undefined };
  }
  const r = itemSchema.safeParse({ ...itemEmBranco(id), ...bruta, id });
  if (!r.success) throw Error('Ficha de item inválida: ' + problemas(r.error));
  const descricao = typeof a.descricao === 'string' && a.descricao.trim() ? a.descricao.trim() : undefined;
  const ficha = secoesDoItem(r.data, descricao);
  const salvo = await chamar('salvar_criacao', { tipo, definitionId: id, versao: a.versao ?? 0, dados: { definition: r.data, descricao }, ficha }) as Json;
  return { ...salvo, nome: r.data.nome, pagina: a.registrar ? await registrar(chamar, tipo, id, r.data.nome, ficha) : undefined };
}

async function registrar(chamar: Chamar, tipo: 'monster' | 'item', definitionId: string, nome: string, sheet: unknown) {
  const lista = await chamar('listar', {}) as { paginas: { id: string; categoria: string; definitionId: string | null }[] };
  const existente = lista.paginas.find(p => p.categoria === tipo && p.definitionId === definitionId);
  if (existente) return { id: existente.id };
  return chamar('salvar_pagina', { dados: { category: tipo, systemId: 'dnd5e-2014', definitionId, title: nome.slice(0, 120), description: [], fields: {}, sheet, registered: true } });
}

async function salvarPagina(chamar: Chamar, a: Json) {
  const campos = (a.campos ?? {}) as Json;
  const fora = Object.keys(campos).filter(k => !(CAMPOS_PAGINA as readonly string[]).includes(k) || typeof campos[k] !== 'string');
  if (fora.length) throw Error('Campos não aceitos: ' + fora.join(', ') + '. Aceitos: ' + CAMPOS_PAGINA.join(', ') + '.');
  const titulo = String(a.titulo ?? '').trim();
  if (!titulo || titulo.length > 120) throw Error('O título precisa ter de 1 a 120 caracteres.');
  const atual = a.id ? await chamar('ler_pagina', { id: a.id }) as Json | null : null;
  if (a.id && !atual) throw Error('Página não encontrada nesta campanha.');
  const dados: Json = { category: a.categoria, title: titulo,
    description: typeof a.texto === 'string' ? marcacaoParaBlocos(a.texto) : atual?.descricao ?? [],
    fields: { ...(atual?.campos as Json ?? {}), ...campos } };
  const segredo = a.segredo ?? atual?.segredo;
  if (typeof segredo === 'string' && segredo) dados.secret = segredo;
  return chamar('salvar_pagina', { id: a.id ?? null, versao: a.versao ?? 0, dados });
}

async function executar(chamar: Chamar, nome: string, a: Json): Promise<unknown> {
  switch (nome) {
    case 'ver_campanha': return { campanha: await chamar('campanha', {}), ...(await chamar('listar', {}) as Json) };
    case 'formato_da_ficha': return z.toJSONSchema(a.tipo === 'item' ? itemSchema : monstroSchema, { unrepresentable: 'any' });
    case 'ler_criacao': return (await chamar('ler_criacao', a)) ?? 'Não encontrado nesta campanha.';
    case 'salvar_monstro': return salvarCriacao(chamar, 'monster', a);
    case 'salvar_item': return salvarCriacao(chamar, 'item', a);
    case 'ler_pagina': return (await chamar('ler_pagina', a)) ?? 'Não encontrada nesta campanha.';
    case 'salvar_pagina': return salvarPagina(chamar, a);
    default: throw Error('Ferramenta desconhecida: ' + nome);
  }
}

/** Mensagens do banco traduzidas para quem está usando o conector. */
export function mensagemDoBanco(texto: string) {
  const m: Record<string, string> = {
    chave_invalida: 'Chave do assistente inválida ou revogada. Gere outra no app (Gerenciar campanha → Assistente).',
    chave_sem_mestre: 'O dono desta chave não é mais mestre da campanha.',
    conflito_de_versao: 'Alguém alterou isto depois da última leitura. Leia de novo e use a versão atual.',
    so_criacoes_proprias: 'Só monstros e itens criados na campanha (custom-…) podem ser alterados por aqui.',
    campos_invalidos: 'Algum campo da página não é aceito.', dados_invalidos: 'Dados grandes demais ou mal formados.',
  };
  const chave = Object.keys(m).find(k => texto.includes(k));
  return chave ? m[chave] : texto;
}

/** Atende UMA mensagem JSON-RPC do MCP. Devolve `null` para notificações (sem resposta). */
export async function atender(chamar: Chamar, msg: Json): Promise<Json | null> {
  const id = msg.id ?? null, metodo = msg.method as string, p = (msg.params ?? {}) as Json;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  if (msg.id === undefined) return null;
  switch (metodo) {
    case 'initialize': return ok({ protocolVersion: typeof p.protocolVersion === 'string' ? p.protocolVersion : VERSAO_PROTOCOLO,
      capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'compendio-5e-assistente', title: 'Compêndio 5e — campanha', version: '1.0.0' },
      instructions: 'Ferramentas para o mestre preparar a campanha no Compêndio 5e (D&D 5e 2014, em português). Tudo o que é criado nasce oculto para os jogadores. Nada é excluído por aqui.' });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: ferramentas });
    case 'tools/call': {
      try {
        const r = await executar(chamar, String(p.name), (p.arguments ?? {}) as Json);
        return ok({ content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r, null, 1) }] });
      } catch (e) {
        return ok({ isError: true, content: [{ type: 'text', text: mensagemDoBanco(e instanceof Error ? e.message : String(e)) }] });
      }
    }
    default: return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Método não suportado: ' + metodo } };
  }
}

/** Atende um POST do transporte HTTP do MCP (uma mensagem ou um lote). */
export async function atenderHttp(chamar: Chamar, corpo: unknown): Promise<{ status: number; corpo?: unknown }> {
  if (Array.isArray(corpo)) {
    const rs = (await Promise.all(corpo.map(m => atender(chamar, m as Json)))).filter(Boolean);
    return rs.length ? { status: 200, corpo: rs } : { status: 202 };
  }
  if (!corpo || typeof corpo !== 'object') return { status: 400, corpo: { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } } };
  const r = await atender(chamar, corpo as Json);
  return r ? { status: 200, corpo: r } : { status: 202 };
}

/** `chamar` que fala com o PostgREST do projeto usando a chave pública. */
export function chamarPorRest(url: string, chavePublica: string, chaveDoAssistente: string, f: typeof fetch = fetch): Chamar {
  return async (acao, args) => {
    const r = await f(url.replace(/\/$/, '') + '/rest/v1/rpc/assistant_call', { method: 'POST',
      headers: { apikey: chavePublica, Authorization: 'Bearer ' + chavePublica, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: chaveDoAssistente, p_action: acao, p_args: args }) });
    const texto = await r.text();
    if (!r.ok) { let m = texto; try { m = JSON.parse(texto).message ?? texto; } catch { /* texto puro */ } throw Error(m); }
    return texto ? JSON.parse(texto) : null;
  };
}
