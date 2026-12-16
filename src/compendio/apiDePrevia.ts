/** Adaptador somente de leitura. O servidor decide nomes, campos, imagens e vínculos.
 * Não simula um usuário nem modifica JWT, papéis persistidos ou RLS. */
import type { CodexApi, CodexLink, Conhecimento } from './conhecimento';
export function apiDePrevia(api: CodexApi): CodexApi {
 const negar = async (): Promise<never> => { throw Error('A prévia do jogador é somente leitura. Volte à visão de mestre para editar.'); };
 return {
   // a prévia lê as mesmas tabelas: o carimbo do mestre também diz quando ela mudou
   ...(api.listStamp ? { listStamp: (cid: string) => api.listStamp!(cid) } : {}),
   list: async cid => {
     const candidates = (await api.list(cid)).filter(e => e.visible);
     const publicas: Conhecimento[] = [];
     // Não dispara uma requisição por registro simultaneamente em campanhas grandes.
     for (let i = 0; i < candidates.length; i += 6) {
       const batch = await Promise.all(candidates.slice(i, i + 6).map(e => api.preview(cid, e.id)));
       for (const p of batch) if (p.entry) publicas.push(p.entry);
     }
     return publicas;
   },
   links: async (cid,id) => (await api.preview(cid,id).catch((e: unknown) => { if ((e as { code?: string })?.code === '42501' || /sem_permissao/.test(String((e as Error)?.message ?? e))) return { links: [] as CodexLink[] }; throw e; })).links,
   preview: (cid,id) => api.preview(cid,id),
   image: path => api.image(path),
   // Notificações/posses/definições do mestre não equivalem às de um jogador.
   feed: async () => ({ items: [], unread: 0, discoveries: 0 }), holders: async () => [],
   // o catálogo do jogador vale na prévia; a ligação com inventários não é simulada
   itens: api.itens, itensConhecidos: api.itensConhecidos, imagensPadrao: api.imagensPadrao, objetos: async () => [],
   distribuirLoot: negar,
   definitions: async () => [], bancoDeNpcs: async () => false, vidas: async () => [],
   save: negar, remove: negar, reveal: negar, upload: negar, link: negar, unlink: negar,
   seen: negar, seenAll: negar,
   // fixados são do próprio usuário; os grupos aparecem como o jogador os veria: só os liberados e só os NPCs que ele conhece
   fixadosListar: api.fixadosListar, fixadosGravar: api.fixadosGravar,
   locaisDoInicio: api.locaisDoInicio, locaisDoInicioGravar: negar, companheirosDoGrupo: api.companheirosDoGrupo,
   gruposDeNpcs: api.gruposDeNpcs && (async cid => {
     const grupos = await api.gruposDeNpcs!(cid); if (!grupos) return null;
     const conhecidos = new Set((await api.list(cid)).filter(e => e.visible && e.category === 'npc').map(e => e.id));
     return grupos.filter(g => g.visibility === 'jogadores').map(g => ({ ...g, members: g.members.filter(id => conhecidos.has(id)) })).filter(g => g.members.length);
   }),
   salvarGrupoDeNpcs: negar, excluirGrupoDeNpcs: negar, ordenarGruposDeNpcs: negar, integrantesDoGrupo: negar,
 };
}
