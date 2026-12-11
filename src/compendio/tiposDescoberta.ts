/** Tipos de Descoberta. O tipo decide se ela é um objeto (tem posse e quantidade, que vêm dos inventários) ou informação. */
import { srdItemPadrao } from '../catalogue/srd-2014-items';

export const TIPOS_FISICOS = ['Carta', 'Mapa', 'Livro', 'Bilhete', 'Diário encontrado', 'Documento', 'Item mágico', 'Artefato', 'Objeto relevante'] as const;
export const TIPOS_INFORMATIVOS = ['Pista', 'Rumor', 'Segredo'] as const;
export const TIPOS_DESCOBERTA: readonly string[] = [...TIPOS_FISICOS, ...TIPOS_INFORMATIVOS];
export const TIPO_PADRAO = 'Documento';
/** Os tipos de Documento. O valor gravado dos registros antigos não muda; muda só o nome mostrado. */
export const TIPOS_DOCUMENTO: readonly string[] = ['Carta', 'Livro', 'Mapa', 'Bilhete', 'Diário encontrado', 'Documento'];
/** Inclui os antigos registros informativos, que são lidos como "Documento". Objetos mágicos e relevantes ficam de fora. */
export const ehDocumento = (tipo?: string) => !!tipo && (TIPOS_DOCUMENTO.includes(tipo) || (TIPOS_INFORMATIVOS as readonly string[]).includes(tipo));
export const rotuloDoTipo = (tipo: string) => tipo === 'Diário encontrado' ? 'Diário' : (TIPOS_INFORMATIVOS as readonly string[]).includes(tipo) ? 'Documento' : tipo;
export const ehRegistroDeDocumento = (e: Descoberta) => e.category === 'discovery' && ehDocumento(tipoDaDescoberta(e) ?? 'Pista');
/** Valores gravados antes desta versão. O registro não é regravado: só é lido com o nome atual. */
const ANTIGOS: Record<string, string> = { Item: 'Objeto relevante', 'Informação': 'Pista', Outra: 'Pista' };

export const normalizarTipo = (tipo?: string) => tipo ? ANTIGOS[tipo] ?? tipo : undefined;
/** Só estes têm identificação; cartas, mapas, livros, documentos e objetos comuns não. */
export const ehObjetoMagico = (tipo?: string) => tipo === 'Item mágico' || tipo === 'Artefato';
export const ehFisico = (tipo?: string) => !!tipo && (TIPOS_FISICOS as readonly string[]).includes(tipo);

type Descoberta = { category: string; fields?: Record<string, string>; definitionId?: string; revealed?: string[] };
/** O mestre (que recebe a lista do que está liberado) sempre tem um tipo. Para o jogador, sem o tipo liberado não há tipo. */
export function tipoDaDescoberta(e: Descoberta): string | undefined {
  const gravado = normalizarTipo(e.fields?.type);
  if (gravado) return gravado;
  if (!e.revealed) return undefined;
  if (e.category !== 'item') return 'Pista';
  const item = e.definitionId ? srdItemPadrao(e.definitionId) : undefined;
  if (item?.raridade === 'artifact') return 'Artefato';
  return item && ['magico', 'pocao', 'pergaminho'].includes(item.categoria) ? 'Item mágico' : 'Objeto relevante';
}

export const FILTROS_DESCOBERTA = ['Todas', 'Carta', 'Mapa', 'Livro', 'Bilhete', 'Diário', 'Documento', 'Itens'] as const;
/** Grupo do filtro: o tipo do documento; objetos e itens registrados ficam em "Itens". */
export const grupoDaDescoberta = (tipo?: string) => !tipo ? undefined : ehDocumento(tipo) ? rotuloDoTipo(tipo) : 'Itens';

export const slugDoTipo = (tipo: string) => tipo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replaceAll(' ', '-');
/** O identificador do objeto criado para uma Descoberta carrega o tipo: o inventário mostra a mesma imagem padrão. */
export const idDeObjeto = (tipo: string) => `custom-desc-${slugDoTipo(tipo)}-${crypto.randomUUID()}`;

export type Papel = 'author' | 'recipient' | 'creator';
/** Cartas e documentos são tratados como documentos: só quem escreveu, para quem, ou quem criou. Informações não têm campo próprio. */
export const ROTULO_DO_PAPEL: Record<Papel, string> = { author: 'Remetente', recipient: 'Destinatário', creator: 'Criado por' };
export function papeisDoTipo(tipo?: string): Papel[] {
  if (tipo === 'Carta' || tipo === 'Bilhete') return ['author', 'recipient'];
  if (tipo && ESCRITOS.includes(tipo)) return ['author'];
  return ehDocumento(tipo) ? [] : ehFisico(tipo) ? ['creator'] : [];
}
/** Documentos escritos por alguém, sem remetente nem destinatário. */
const ESCRITOS = ['Livro', 'Diário encontrado', 'Documento'];
/** Só carta e bilhete têm remetente; nos demais textos o autor é quem escreveu. */
export const rotuloDoPapel = (papel: Papel, tipo?: string) => papel === 'author' && tipo !== 'Carta' && tipo !== 'Bilhete' ? 'Escrito por' : ROTULO_DO_PAPEL[papel];
export const ehPapel = (kind: string): kind is Papel => kind === 'author' || kind === 'recipient' || kind === 'creator';

