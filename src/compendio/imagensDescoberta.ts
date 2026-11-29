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
import { slugDoTipo } from './tiposDescoberta';

const POR_SLUG: Record<string, string> = { artefato, carta, 'diario-encontrado': diario, documento, 'item-magico': itemMagico, livro, mapa, 'objeto-relevante': objeto, pista, rumor, segredo };
export const imagemDoTipo = (tipo?: string): string | null => (tipo && POR_SLUG[slugDoTipo(tipo)]) || null;
export const imagemDeObjetoDeDescoberta = (id: string): string | null => POR_SLUG[/^custom-desc-([a-z-]+?)-[0-9a-f]{8}-/.exec(id)?.[1] ?? ''] ?? null;
