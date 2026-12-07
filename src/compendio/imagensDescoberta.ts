/** Imagens padrão por tipo de Descoberta: desenhos próprios do projeto, empacotados com o app. */
import artefato from '../catalogue/data/descobertas/artefato.webp';
import itemMagico from '../catalogue/data/descobertas/item-magico.webp';
import objeto from '../catalogue/data/descobertas/objeto-relevante.webp';
import pista from '../catalogue/data/descobertas/pista.webp';
import rumor from '../catalogue/data/descobertas/rumor.webp';
import segredo from '../catalogue/data/descobertas/segredo.webp';
import { slugDoTipo, TIPOS_DESCOBERTA } from './tiposDescoberta';

// documentos não têm ilustração padrão: o ícone do tipo (imagem enviada pela campanha continua valendo)
const icone = (desenho: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 48 48" fill="none" stroke="#9fb0c8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="-12" y="-12" width="48" height="48" fill="#27344a" stroke="none"/>${desenho}</svg>`)}`;
const carta = icone('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/>');
const bilhete = icone('<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v6h6"/>');
const mapa = icone('<path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>');
const livro = icone('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>');
const diario = icone('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M2 6h4M2 10h4M2 14h4M2 18h4M16 2v20"/>');
const documento = icone('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>');
const POR_SLUG: Record<string, string> = { artefato, bilhete, carta, 'diario-encontrado': diario, documento, 'item-magico': itemMagico, livro, mapa, 'objeto-relevante': objeto, pista, rumor, segredo };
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
