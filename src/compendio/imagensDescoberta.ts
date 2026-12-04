/** Imagens padrão por tipo de Descoberta: desenhos próprios do projeto (scripts/gerar-imagens-descobertas.mjs), empacotados com o app. */
import artefato from '../catalogue/data/descobertas/artefato.webp';
import carta from '../catalogue/data/descobertas/carta.webp';
import diario from '../catalogue/data/descobertas/diario-encontrado.webp';
import documento from '../catalogue/data/descobertas/documento.webp';
import itemMagico from '../catalogue/data/descobertas/item-magico.webp';
import livro from '../catalogue/data/descobertas/livro.webp';
import mapa from '../catalogue/data/descobertas/mapa.webp';
import objeto from '../catalogue/data/descobertas/objeto-relevante.webp';
import pista from '../catalogue/data/descobertas/pista.webp';
import rumor from '../catalogue/data/descobertas/rumor.webp';
import segredo from '../catalogue/data/descobertas/segredo.webp';
import { slugDoTipo, TIPOS_DESCOBERTA } from './tiposDescoberta';

const POR_SLUG: Record<string, string> = { artefato, bilhete: carta, carta, 'diario-encontrado': diario, documento, 'item-magico': itemMagico, livro, mapa, 'objeto-relevante': objeto, pista, rumor, segredo };
export const imagemDoTipo = (tipo?: string): string | null => (tipo && POR_SLUG[slugDoTipo(tipo)]) || null;
/** Marca de uma imagem desativada pela campanha ou pela própria Descoberta; diferente de "usa a original". */
export const SEM_IMAGEM = 'nenhuma';
let daCampanha: Record<string, string> = {};
/** Padrões da campanha ativa (carregados do servidor): valem também onde o item é mostrado pelo identificador. */
export const definirPadroesDaCampanha = (m: Record<string, string>) => { daCampanha = m; };
/** `escolhidas`: padrões da campanha. Desativada devolve nulo. */
export function imagemPadrao(tipo: string | undefined, escolhidas: Record<string, string> = daCampanha): string | null {
  if (!tipo || tipo === SEM_IMAGEM) return null;
  const propria = escolhidas[tipo];
  return propria === SEM_IMAGEM ? null : propria ?? imagemDoTipo(tipo);
}
export function imagemDeObjetoDeDescoberta(id: string): string | null {
  const slug = /^custom-desc-([a-z-]+?)-[0-9a-f]{8}-/.exec(id)?.[1];
  const tipo = slug ? TIPOS_DESCOBERTA.find(t => slugDoTipo(t) === slug) : undefined;
  return imagemPadrao(tipo);
}
