import { avisarConhecimento, type Conhecimento, type CodexApi } from './conhecimento';

/** Pessoa (NPC) conhecida ou oculta: um só gesto. Ao mostrar pela primeira vez, só o nome vem liberado; o resto se liga pelos olhos na edição. */
export async function definirAparece(api: CodexApi, campanha: string, entry: Conhecimento, visivel: boolean) {
  const reveladas = entry.revealed ?? [];
  await api.reveal(campanha, entry.id, entry.version, { visible: visivel, revealed: visivel && !reveladas.includes('name') ? [...reveladas, 'name'] : reveladas, category: entry.category });
  avisarConhecimento();
}
