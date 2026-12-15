// Inventário do grupo (0074): o recipiente da campanha que todos os membros veem. O jogador lê pelo `codex_grupo`, nunca pela tabela.
import type { ItemDeNpc } from "../npc/InventarioNpc";
import type { Carteira } from "../moedas/moedas";

export type PersonagemDoGrupo = { id: string; nome: string; items: ItemDeNpc[]; coins: Carteira };
export type InventarioDoGrupo = { id: string; name: string; items: ItemDeNpc[]; coins: Carteira; version: number; image?: string | null;
  /** Montarias e veículos: NPCs (instâncias do Bestiário), só id e nome. */ mounts: { id: string; title: string }[];
  /** Personagens que quem lê pode mover: os próprios (o mestre, todos). */ personagens: PersonagemDoGrupo[] };
export type LinhaDoGrupo = { item: string; quantidade: number };
export type ApiDoGrupo = {
  disponivel(): Promise<boolean>;
  ler(cid: string): Promise<InventarioDoGrupo>;
  /** pegar: do grupo para o personagem; senão, do personagem para o grupo. Uma transação; repetir a operação não move de novo. */
  mover(cid: string, personagem: string, pegar: boolean, linhas: LinhaDoGrupo[], moedas: Carteira | null, operacao: string): Promise<void>;
  /** Consome unidades de um item e/ou gasta moedas do grupo. */
  consumir(cid: string, alvo: { item?: string; quantidade?: number; moedas?: Carteira }, operacao: string): Promise<void>;
  /** Só o mestre: define as montarias e veículos (NPCs da campanha). */
  montarias(cid: string, ids: string[]): Promise<void>;
};
