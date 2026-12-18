import { avisarConhecimento, type Conhecimento, type CodexApi } from './conhecimento';
import { presetDe } from './niveis';

/** Criatura conhecida ou oculta, num gesto só. O que aparece de cada informação se decide na edição (aba Estatísticas ou Sobre).
 *  Ao mostrar pela primeira vez, vale o nível Relatado: o nome verdadeiro continua oculto. */
export async function definirApareceCriatura(api: CodexApi, campanha: string, entry: Conhecimento, visivel: boolean) {
  const reveladas = entry.revealed ?? [];
  await api.reveal(campanha, entry.id, entry.version, { visible: visivel, revealed: visivel && reveladas.length === 0 ? presetDe('relatado', entry) : reveladas, category: entry.category });
  avisarConhecimento();
}

/** Pessoa (NPC) conhecida ou oculta: um só gesto. Ao mostrar pela primeira vez, só o nome vem liberado; o resto se liga pelos olhos na edição. */
export async function definirAparece(api: CodexApi, campanha: string, entry: Conhecimento, visivel: boolean) {
  const reveladas = entry.revealed ?? [];
  await api.reveal(campanha, entry.id, entry.version, { visible: visivel, revealed: visivel && !reveladas.includes('name') ? [...reveladas, 'name'] : reveladas, category: entry.category });
  avisarConhecimento();
}
